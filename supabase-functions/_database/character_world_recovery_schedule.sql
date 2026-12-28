-- Run only in an authorized Supabase project with pg_cron enabled. A failed
-- scheduler install is a release blocker, not a silent fallback to browser polling.
begin;
do $$
begin
 if not exists(select 1 from pg_extension where extname='pg_cron') then
  raise exception 'Enable pg_cron in this project before activating influencer features';
 end if;
 -- Named job is idempotent on reapply. No provider call or key is involved.
 perform cron.schedule('dc-world-credit-recovery','*/5 * * * *','select public.dc_world_reap_stalled()');
end $$;
commit;
