-- Creative planning only; never debits the member wallet.
create table if not exists public.creative_plan_usage (
  day date not null,
  user_id uuid not null,
  attempts integer not null check (attempts > 0),
  primary key (day, user_id)
);
alter table public.creative_plan_usage enable row level security;
revoke all on public.creative_plan_usage from public, anon, authenticated;
grant select, insert, update on public.creative_plan_usage to service_role;

create or replace function public.reserve_creative_plan(p_user uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  month_start date := date_trunc('month', now() at time zone 'UTC')::date;
begin
  if p_user is null then return false; end if;
  -- All reservations serialize, including requests from different edge instances.
  perform pg_catalog.pg_advisory_xact_lock(753201334);
  if (select coalesce(sum(attempts),0) from public.creative_plan_usage where day=today and user_id=p_user) >= 6
     or (select coalesce(sum(attempts),0) from public.creative_plan_usage where day=today) >= 100
     or (select coalesce(sum(attempts),0) from public.creative_plan_usage where day>=month_start and day<=today) >= 1000
  then return false; end if;
  insert into public.creative_plan_usage(day,user_id,attempts) values(today,p_user,1)
  on conflict (day,user_id) do update set attempts=public.creative_plan_usage.attempts+1;
  return true;
end; $$;
revoke all on function public.reserve_creative_plan(uuid) from public, anon, authenticated;
grant execute on function public.reserve_creative_plan(uuid) to service_role;
