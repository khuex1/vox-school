-- Run on staging with the SQL editor. Synthetic identities exist only in this transaction.
begin;
do $$
declare ids uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()]; n int; ref text;
begin
 for n in 1..4 loop
 insert into auth.users(id) values(ids[n]);
 insert into school.profiles(id,name,kind) values(ids[n],'QA '||n,case when n=1 then 'student' else 'staff' end);
 end loop;
 insert into school.admin_roles values(ids[2],'reviewer'),(ids[3],'reviewer'),(ids[4],'administrator');
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 set local role authenticated;
 select public.submit_report(jsonb_build_object('category','School facilities','description','Synthetic check','anonymous',true,'recipient',ids[2],'request',gen_random_uuid())) #>> '{}' into ref;
 if public.case_detail(ref)->>'status' is distinct from 'Submitted' then raise exception 'Owner check failed'; end if;
 perform set_config('request.jwt.claim.sub',ids[2]::text,true);
 if public.case_detail(ref)->>'reporter' is not null then raise exception 'Identity leaked'; end if;
 perform public.review_case(jsonb_build_object('ref',ref,'action','internal','body','Synthetic staff-only note'));
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 if public.case_detail(ref)::text like '%staff-only%' then raise exception 'Internal note leaked'; end if;
 perform set_config('request.jwt.claim.sub',ids[4]::text,true);
 if (public.workspace()->>'admin')::boolean is not true then raise exception 'Admin check failed'; end if;
 begin perform public.case_detail(ref); raise exception 'Admin read unassigned case'; exception when insufficient_privilege then null; end;
 reset role;
end $$;
rollback;
