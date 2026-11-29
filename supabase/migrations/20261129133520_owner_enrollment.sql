create table school.project_owner (
  singleton boolean primary key default true check (singleton),
  person uuid not null unique references school.profiles
);
create table school.enrollment_requests (
  person uuid primary key references auth.users,
  name school.short_text not null,
  requested text not null check (requested in ('student','staff')),
  decision text check (decision in ('student','staff','reviewer','administrator','declined')),
  created timestamptz not null default now()
);
alter table school.project_owner enable row level security;
alter table school.enrollment_requests enable row level security;
revoke all on school.project_owner, school.enrollment_requests from public, anon, authenticated;

create function school.enrollment(action text, data jsonb) returns jsonb
language plpgsql security definer set search_path=school,pg_temp as $$
declare caller uuid := auth.uid(); owner_access boolean; target uuid; choice text; req enrollment_requests;
begin
  perform need(caller is not null and exists(select from auth.users where id=caller and email_confirmed_at is not null));
  select exists(select from project_owner o join profiles p on p.id=o.person where o.person=caller and p.active) into owner_access;
  case action
  when 'status' then
    return jsonb_build_object('owner',owner_access,'active',exists(select from profiles where id=caller and active),
      'request',(select jsonb_build_object('decision',decision) from enrollment_requests where person=caller));
  when 'request' then
    perform need(not exists(select from profiles where id=caller));
    insert into enrollment_requests(person,name,requested) values(caller,trim(data->>'name'),data->>'requested')
      on conflict(person) do nothing;
    return 'true';
  when 'list' then
    perform need(owner_access);
    return to_jsonb(array(select jsonb_build_object('id',r.person,'name',r.name,'email',u.email,'requested',r.requested,'decision',r.decision)
      from enrollment_requests r join auth.users u on u.id=r.person order by r.created desc));
  when 'decide' then
    perform need(owner_access);
    target := (data->>'id')::uuid;
    choice := data->>'role';
    perform need(target<>caller and choice in ('student','staff','reviewer','administrator','declined'));
    select * into req from enrollment_requests where person=target for update;
    perform need(found);
    if choice='declined' then
      update profiles set active=false where id=target;
    else
      insert into profiles(id,name,kind,active) values(target,req.name,case when choice='student' then 'student' else 'staff' end,true)
        on conflict(id) do update set kind=excluded.kind, active=true;
    end if;
    delete from admin_roles where person=target;
    if choice in ('reviewer','administrator') then insert into admin_roles(person,role) values(target,choice); end if;
    update enrollment_requests set decision=choice where person=target;
    perform audit('membership decision',target,jsonb_build_object('role',choice));
    return 'true';
  else raise exception 'Unknown enrollment operation';
  end case;
end $$;
revoke all on function school.enrollment(text,jsonb) from public,anon,authenticated;
grant execute on function school.enrollment(text,jsonb) to authenticated;
create function public.enrollment(action text,data jsonb) returns jsonb
language sql security invoker set search_path=pg_catalog as $$ select school.enrollment(action,data) $$;
revoke all on function public.enrollment(text,jsonb) from public,anon,authenticated;
grant execute on function public.enrollment(text,jsonb) to authenticated;
