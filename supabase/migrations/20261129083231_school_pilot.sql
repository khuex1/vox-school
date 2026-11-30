create schema school;
revoke all on schema school from public, anon, authenticated;
create type school.status as enum ('Submitted','Under Review','Resolved','Closed');
create type school.category as enum ('Teacher-related concern','Student-related concern','Bullying or harassment concern','School facilities','Other');
create domain school.short_text as text check (length(trim(value)) between 1 and 160);
create domain school.long_text as text check (length(trim(value)) between 1 and 4000);
create table school.profiles(id uuid primary key references auth.users, name school.short_text not null, kind text not null check(kind in ('student','staff')), active boolean not null default true);
create table school.admin_roles(person uuid references school.profiles, role text check(role in ('administrator','reviewer')), primary key(person,role));
create table school.reports(id uuid primary key default gen_random_uuid(), reference text unique not null default ('VX-'||upper(replace(gen_random_uuid()::text,'-',''))), category school.category not null, involved school.short_text, description school.long_text not null, anonymous boolean not null, status school.status not null default 'Submitted', created timestamptz not null default now());
create table school.report_owners(report uuid primary key references school.reports, student uuid not null references school.profiles, request uuid not null, unique(student,request));
create table school.report_assignments(report uuid primary key references school.reports, reviewer uuid not null references school.profiles, original_recipient uuid not null references school.profiles, proposed uuid references school.profiles);
create table school.report_updates(id bigint generated always as identity primary key, report uuid not null references school.reports, actor uuid not null references school.profiles, kind text not null check(kind in ('status','internal','shared')), body school.long_text, old_status school.status, new_status school.status, created timestamptz not null default now());
create index on school.report_updates(report,id);
create table school.suggestions(id uuid primary key default gen_random_uuid(), author uuid not null references school.profiles, anonymous boolean not null, body school.long_text not null, state text not null default 'pending' check(state in ('pending','approved','declined')));
create table school.published_suggestions(id uuid primary key references school.suggestions, body school.long_text not null, attribution text, created timestamptz not null default now());
create table school.polls(id uuid primary key default gen_random_uuid(), question school.short_text not null, state text not null default 'draft' check(state in ('draft','open','closed')), closes timestamptz not null, created timestamptz not null default now());
create table school.poll_options(id uuid primary key default gen_random_uuid(), poll uuid not null references school.polls, label school.short_text not null, position int not null, unique(poll,id),unique(poll,label));
create table school.poll_votes(poll uuid, voter uuid references school.profiles, option_id uuid not null, primary key(poll,voter),foreign key(poll,option_id) references school.poll_options(poll,id));
create table school.announcements(id uuid primary key default gen_random_uuid(), title school.short_text not null, body school.long_text not null, published boolean not null default false, created timestamptz not null default now());
create table school.admin_audit(id bigint generated always as identity primary key, actor uuid not null references school.profiles, action text not null, target uuid not null, detail jsonb, created timestamptz not null default now());

-- All client table privileges are denied. Narrow RPCs below project individual fields.
do $$ declare t record; begin
 for t in select tablename from pg_tables where schemaname='school' loop
 execute format('alter table school.%I enable row level security',t.tablename);
 execute format('create policy deny_direct_access on school.%I as restrictive for all to anon, authenticated using (false) with check (false)',t.tablename);
 end loop;
end $$;
revoke all on all tables in schema school from public, anon, authenticated;

create function school.has_role(wanted text) returns boolean language sql stable set search_path=school,pg_temp as $$
 select exists(select 1 from profiles p join admin_roles r on p.id=r.person where p.id=auth.uid() and p.active and p.kind='staff' and r.role=wanted)
$$;
create function school.require_member() returns school.profiles language plpgsql stable set search_path=school,pg_temp as $$
declare m profiles; begin
 select * into m from profiles where id=auth.uid() and active;
 if m.id is null then raise exception 'An active school invitation is required.' using errcode='42501'; end if;
 return m;
end $$;
create function school.need(ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'This action is unavailable.' using errcode='42501'; end if; end $$;
create function school.reviewable(r uuid) returns boolean language sql stable set search_path=school,pg_temp as $$
 select has_role('reviewer') and exists(select from report_assignments where report=r and reviewer=auth.uid())
$$;
create function school.audit(a text,t uuid,d jsonb default null) returns void language sql set search_path=school,pg_temp as $$
 insert into admin_audit(actor,action,target,detail) values(auth.uid(),a,t,d)
$$;

create function school.workspace() returns jsonb language plpgsql stable security definer set search_path=school,pg_temp as $$
declare m profiles:=require_member(); adm boolean:=has_role('administrator'); begin
 return jsonb_build_object('name',m.name,'kind',m.kind,'admin',adm,'reviewer',has_role('reviewer'),
 'recipients',array(select jsonb_build_object('id',p.id,'name',p.name) from profiles p join admin_roles ar on ar.person=p.id where p.active and p.kind='staff' and ar.role='reviewer' order by p.name),
 'reports',array(select jsonb_build_object('ref',r.reference,'category',r.category,'status',r.status,'created',r.created) from reports r where exists(select from report_owners o where o.report=r.id and o.student=m.id) or reviewable(r.id) order by r.created desc),
 'ideas',array(select jsonb_build_object('body',s.body,'name',coalesce(s.attribution,'Anonymous'),'created',s.created) from published_suggestions s order by created desc),
 'news',array(select to_jsonb(a) from announcements a where a.published or adm order by created desc),
 'pending',array(select jsonb_build_object('id',id,'body',body) from suggestions where adm and state='pending'),
 'staff',array(select jsonb_build_object('id',p.id,'name',p.name,'reviewer',exists(select from admin_roles where person=p.id and role='reviewer')) from profiles p where adm and active and kind='staff'),
 'routing',array(select jsonb_build_object('ref',r.reference,'reviewer',a.reviewer,'id',r.id) from report_assignments a join reports r on r.id=a.report where adm order by r.created desc),
 'audit',array(select jsonb_build_object('action',a.action,'created',a.created,'actor',case when a.action='recipient selected' then 'Report owner' else p.name end,'target',a.target) from admin_audit a join profiles p on p.id=a.actor where adm order by a.id desc limit 50),
 'stats',array(select jsonb_build_object('month',to_char(month_start,'YYYY-MM'),'count',n) from (select date_trunc('month',created at time zone 'UTC') as month_start,count(*) n from reports where adm and created < date_trunc('month',now() at time zone 'UTC') at time zone 'UTC' group by 1 having count(*)>=5 order by 1) s),
 'polls',array(select jsonb_build_object('id',p.id,'question',p.question,'state',case when p.state='open' and p.closes<=now() then 'closed' else p.state end,'closes',p.closes,'voted',v.voted,'options',array(select jsonb_build_object('id',o.id,'label',o.label,'count',case when n.total>=5 and (v.voted or p.state='closed' or p.closes<=now()) then (select count(*) from poll_votes b where b.option_id=o.id) end) from poll_options o where o.poll=p.id order by position)) from polls p cross join lateral(select exists(select from poll_votes where poll=p.id and voter=m.id) voted) v cross join lateral(select count(*) total from poll_votes where poll=p.id) n where p.state<>'draft' or adm order by p.created desc));
end $$;

create function school.case_detail(ref text) returns jsonb language plpgsql stable security definer set search_path=school,pg_temp as $$
declare m profiles:=require_member(); r reports; reviewer_access boolean; begin
 select * into r from reports where reference=ref;
 reviewer_access:=reviewable(r.id);
 perform need(reviewer_access or exists(select from report_owners where report=r.id and student=m.id));
 return to_jsonb(r)-'id'||jsonb_build_object('proposed',(select proposed from report_assignments where report=r.id),'recipient',(select reviewer from report_assignments where report=r.id),'reporter',case when not r.anonymous then (select name from profiles p join report_owners o on o.student=p.id where o.report=r.id) end,'updates',array(select jsonb_build_object('kind',kind,'body',body,'status',new_status,'created',created) from report_updates where report=r.id and (reviewer_access or kind<>'internal') order by id));
end $$;

create function school.submit_report(data jsonb) returns jsonb language plpgsql security definer set search_path=school,pg_temp as $$
declare m profiles:=require_member(); dest uuid:=(data->>'recipient')::uuid; k uuid:=(data->>'request')::uuid; r reports; begin
 perform need(m.kind='student'); perform pg_advisory_xact_lock(hashtextextended(m.id::text||k::text,0));
 select x.* into r from reports x join report_owners o on o.report=x.id where o.student=m.id and o.request=k;
 if found then return to_jsonb(r.reference); end if;
 perform need((select count(*)>=2 and bool_or(p.id=dest) from profiles p join admin_roles a on a.person=p.id where p.active and p.kind='staff' and a.role='reviewer'));
 insert into reports(category,involved,description,anonymous) values((data->>'category')::category,nullif(trim(data->>'involved'),''),trim(data->>'description'),(data->>'anonymous')::boolean) returning * into r;
 insert into report_owners values(r.id,m.id,k); insert into report_assignments (report,reviewer,original_recipient) values(r.id,dest,dest);
 insert into report_updates(report,actor,kind,new_status) values(r.id,m.id,'status','Submitted');
 return to_jsonb(r.reference);
end $$;
create function school.review_case(data jsonb) returns jsonb language plpgsql security definer set search_path=school,pg_temp as $$
declare m profiles:=require_member(); r reports; next_state status; action text:=data->>'action'; begin
 select * into r from reports where reference=data->>'ref' for update;
 perform need(reviewable(r.id));
 if action='status' then
 next_state:=(data->>'status')::status;
 perform need((r.status='Submitted' and next_state in ('Under Review','Closed')) or (r.status='Under Review' and next_state in ('Resolved','Closed')) or (r.status in ('Resolved','Closed') and next_state='Under Review' and length(trim(data->>'body'))>0));
 update reports set status=next_state where id=r.id;
 insert into report_updates(report,actor,kind,old_status,new_status) values(r.id,m.id,'status',r.status,next_state);
 if nullif(trim(data->>'body'),'') is not null then insert into report_updates(report,actor,kind,body) values(r.id,m.id,'internal',data->>'body'); end if;
 else perform need(action in ('shared','internal') and nullif(trim(data->>'body'),'') is not null);
 insert into report_updates(report,actor,kind,body) values(r.id,m.id,action,data->>'body');
 end if; return 'true';
end $$;
create function school.community(action text,data jsonb) returns jsonb language plpgsql security definer set search_path=school,pg_temp as $$
declare m profiles:=require_member(); target uuid:=(data->>'id')::uuid; ballot polls; s suggestions; begin
 if action='suggest' then perform need(m.kind='student');
 insert into suggestions(author,anonymous,body) values(m.id,(data->>'anonymous')::boolean,data->>'body'); return 'true';
 elsif action='vote' then perform need(m.kind='student');
 select * into ballot from polls where id=target for share;
 perform need(ballot.state='open' and ballot.closes>clock_timestamp());
 insert into poll_votes values(target,m.id,(data->>'option')::uuid); return 'true';
 end if;
 perform need(has_role('administrator'));
 case action
 when 'moderate' then
 select * into s from suggestions where id=target for update;
 perform need(s.state='pending' and data->>'state' in ('approved','declined'));
 update suggestions set state=data->>'state' where id=target;
 if data->>'state'='approved' then
 insert into published_suggestions(id,body,attribution) values(target,data->>'body',case when not s.anonymous then (select name from profiles where id=s.author) end); end if;
 when 'announcement' then
 if target is null then insert into announcements(title,body,published) values(data->>'title',data->>'body',(data->>'published')::boolean) returning id into target;
 else update announcements set title=data->>'title',body=data->>'body',published=(data->>'published')::boolean where id=target; perform need(found); end if;
 when 'poll' then
 perform need(jsonb_typeof(data->'options')='array' and jsonb_array_length(data->'options') between 2 and 10 and data->>'state' in ('draft','open') and (data->>'closes')::timestamptz>now());
 if target is not null then select * into ballot from polls where id=target for update; perform need(p.state='draft'); end if;
 perform need(jsonb_typeof(data->'options')='array' and jsonb_array_length(data->'options') between 2 and 10 and data->>'state' in ('draft','open') and (data->>'closes')::timestamptz>now());
 if target is null then insert into polls(question,state,closes) values(data->>'question',data->>'state',(data->>'closes')::timestamptz) returning id into target;
 else update polls set question=data->>'question',state=data->>'state',closes=(data->>'closes')::timestamptz where id=target; delete from poll_options where poll=target; end if;
 insert into poll_options(poll,label,position) select target,trim(value),ordinality from jsonb_array_elements_text(data->'options') with ordinality;
 when 'route' then perform need((data->>'recipient')::uuid<>m.id and exists(select from profiles p join admin_roles ar on ar.person=p.id where p.id=(data->>'recipient')::uuid and ar.role='reviewer' and p.active and p.kind='staff')); update report_assignments set proposed=(data->>'recipient')::uuid where report=target; perform need(found);
 when 'close' then update polls set state='closed' where id=target and state='open'; perform need(found);
 when 'reviewer' then perform need(target<>m.id and exists(select from profiles where id=target and active and kind='staff'));
 if (data->>'enabled')::boolean then insert into admin_roles values(target,'reviewer') on conflict do nothing;
 else delete from admin_roles where person=target and role='reviewer'; end if;
 else raise exception 'Unknown operation';
 end case;
 insert into admin_audit(actor,action,target,detail) values(m.id,action,target,jsonb_build_object('state',data->>'state','enabled',data->>'enabled','published',data->>'published'));
 return to_jsonb(target);
end $$;
-- The owner explicitly selects a new recipient; staff cannot transfer a case to themselves.
create function school.transfer_case(data jsonb) returns jsonb language plpgsql security definer set search_path=school,pg_temp as $$
declare m profiles:=require_member(); rid uuid; dest uuid:=(data->>'recipient')::uuid; begin
 select r.id into rid from reports r join report_owners o on o.report=r.id where r.reference=data->>'ref' and o.student=m.id for update of r;
 perform need(rid is not null and exists(select from profiles p join admin_roles ar on ar.person=p.id where p.id=dest and p.active and p.kind='staff' and ar.role='reviewer'));
 update report_assignments set reviewer=dest,proposed=null where report=rid;
 insert into admin_audit(actor,action,target,detail) values(m.id,'recipient selected',rid,jsonb_build_object('recipient',dest)); return 'true';
end $$;
-- Expose only explicit wrappers. The client cannot query the private schema through PostgREST.
do $$ declare f record; begin
 for f in select p.proname,pg_get_function_arguments(p.oid) args, pg_get_function_identity_arguments(p.oid) ident,p.pronargs nargs from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='school' and p.prosecdef loop
 execute format('create function public.%I(%s) returns jsonb language sql security invoker set search_path=pg_catalog as %L',f.proname,f.args,format('select school.%I(%s)',f.proname,coalesce((select string_agg('$'||i,',' order by i) from generate_series(1,f.nargs) i),'')));
 execute format('revoke all on function public.%I(%s) from public,anon,authenticated',f.proname,f.ident);
 execute format('grant execute on function public.%I(%s) to authenticated',f.proname,f.ident);
 end loop;
end $$;
revoke all on all functions in schema school from public,anon,authenticated;
grant usage on schema school to authenticated;
grant execute on function school.workspace(), school.case_detail(text),school.submit_report(jsonb),school.review_case(jsonb),school.community(text,jsonb),school.transfer_case(jsonb) to authenticated;
