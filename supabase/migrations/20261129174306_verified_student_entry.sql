-- Enrollment RPC checks caller identity. Only a verified student request can
-- create a student profile. Conflicts must never reactivate a revoked account.
create function school.activate_verified_student() returns trigger
language plpgsql set search_path=school,pg_temp as $$
begin
 if new.requested='student' and new.decision is null
 and exists(select from auth.users where id=new.person and email_confirmed_at is not null) then
   insert into profiles(id,name,kind) values(new.person,new.name,'student')
   on conflict(id) do nothing;
   if found then new.decision:='student'; end if;
 end if;
 return new;
end $$;
revoke all on function school.activate_verified_student() from public,anon,authenticated;
create trigger activate_verified_student before insert on school.enrollment_requests
 for each row execute function school.activate_verified_student();
with activated as (
 insert into school.profiles(id,name,kind)
 select r.person,r.name,'student' from school.enrollment_requests r join auth.users u on u.id=r.person
 where r.requested='student' and r.decision is null and u.email_confirmed_at is not null
 on conflict(id) do nothing returning id
)
update school.enrollment_requests r set decision='student' from activated where r.person=activated.id;
