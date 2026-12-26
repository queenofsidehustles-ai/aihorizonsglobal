-- Extra protection for the existing wallet. A job must have one final outcome,
-- even if an older request is racing a new check during the release.
-- TEST FIRST, with the release admission pause. Do not run on live without Monica's approval.
-- Does not rewrite the shared wallet RPCs, existing ledger entries, or Story Room.
begin;
set local lock_timeout = '5s';
do $$
begin
  if exists (
    select job_id from public.credit_ledger
    where job_id is not null and kind in ('settle','release')
    group by job_id having count(*) > 1
  ) then
    raise exception 'Existing competing final credit entries; review them before applying this safeguard';
  end if;
end $$;
-- The older unique index on (job_id, kind) permits a settle AND a release.
-- A competing transaction that loses this new constraint rolls back its wallet update too.
create unique index if not exists credit_ledger_final_once
  on public.credit_ledger(job_id)
  where job_id is not null and kind in ('settle','release');
commit;
