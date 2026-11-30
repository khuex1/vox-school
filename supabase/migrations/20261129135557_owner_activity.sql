create function school.owner_activity() returns jsonb language plpgsql stable security definer set search_path=school,pg_temp as $$
begin
 perform require_member();
 perform need(exists(select from project_owner where person=auth.uid()));
 return jsonb_build_object(
 'pending',(select count(*) from enrollment_requests where decision is null),
 'reviewers',array(select jsonb_build_object('id',p.id,'name',p.name,'assigned',(select count(*) from report_assignments a where a.reviewer=p.id),'updates',(select count(*) from report_updates u where u.actor=p.id)) from profiles p join admin_roles ar on ar.person=p.id and ar.role='reviewer' where p.active order by p.name),
 'events',array(select jsonb_build_object('id',u.id,'who',p.name,'kind',u.kind,'status',u.new_status,'created',u.created) from report_updates u join profiles p on p.id=u.actor where u.kind in ('internal','shared') or u.old_status is not null order by u.id desc limit 50));
end $$;
create function public.owner_activity() returns jsonb language sql security invoker set search_path=pg_catalog as $$select school.owner_activity()$$;
revoke all on function school.owner_activity(), public.owner_activity() from public,anon,authenticated;
grant execute on function school.owner_activity(), public.owner_activity() to authenticated;
