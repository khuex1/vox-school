create function school.require_anonymous_report() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  new.anonymous := true;
  return new;
end;
$$;
revoke execute on function school.require_anonymous_report() from public, anon, authenticated;
create trigger anonymous_new_reports
before insert on school.reports
for each row execute function school.require_anonymous_report();
