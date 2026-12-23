-- Director: test-only, run after make_jobs and dream_credits. No existing modes change.
create table if not exists public.director_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null,
  manifest jsonb not null,
  max_credits integer not null check(max_credits > 0),
  status text not null default 'planned' check(status in ('planned','paid','done','failed','canceled')),
  expires_at timestamptz not null default now()+interval '15 minutes',
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  charged integer,
  updated_at timestamptz not null default now()
);
alter table public.director_runs enable row level security;
revoke all on public.director_runs from public,anon,authenticated;
grant select,insert,update on public.director_runs to service_role;
create unique index if not exists director_one_paid on public.director_runs(user_id) where status='paid';
create index if not exists director_user_recent on public.director_runs(user_id,created_at desc);
alter table public.make_jobs add column if not exists director_run_id uuid;
-- All money and run state changes happen under the same transaction and row lock.
create or replace function public.director_approve(p_user uuid,p_run uuid,p_max int)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; b int;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.max_credits<>p_max then return jsonb_build_object('error','Quote not found or changed.'); end if;
  if r.status='paid' then return jsonb_build_object('ok',true,'resumed',true); end if;
  if r.status<>'planned' or r.expires_at<=now() then return jsonb_build_object('error','This quote expired. Get a new one.'); end if;
  if exists(select 1 from director_runs where user_id=p_user and status='paid') then return jsonb_build_object('error','Finish your existing Director video first.'); end if;
  if (select count(*) from director_runs where user_id=p_user and approved_at>now()-interval '24 hours')>=3 then return jsonb_build_object('error','The test limit is three videos per day.'); end if;
  b:=credits_hold(p_user,p_run,r.max_credits,'Director video and pictures');
  if b<0 then return jsonb_build_object('error','Not enough credits for this total.'); end if;
  update director_runs set status='paid',approved_at=now(),updated_at=now() where id=p_run;
  return jsonb_build_object('ok',true,'balance',b);
end $$;
-- One immutable job per missing picture and one video. Claiming inserts a job before
-- contacting the provider; concurrent requests cannot create another paid task.
create or replace function public.director_claim(p_user uuid,p_run uuid,p_job uuid,p_scene text,p_title text,p_source text)
returns boolean language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; prior_status text; expected uuid; m text;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.status<>'paid' then return false; end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    expected:=(j->>'id')::uuid;
    select status into prior_status from make_jobs where id=expected and user_id=p_user;
    if prior_status='done' then continue; end if;
    if prior_status is not null or expected<>p_job then return false; end if;
    m:=j->>'mode';
    if m not in ('scene','ready') then return false; end if;
    insert into make_jobs(id,user_id,character_id,mode,title,scene,category,source_path,paid_with,by_dramatina,director_run_id)
      values(p_job,p_user,r.character_id,m,p_title,p_scene,'Director',p_source,'credits',true,p_run)
      on conflict(id) do nothing;
    return found;
  end loop;
  return false;
end $$;
-- Failures return the package hold. Completed component jobs carry no separate hold.
-- Amounts are locked at approval; provider cost can never increase the member's cap.
create or replace function public.director_finish(p_user uuid,p_run uuid,p_abort boolean default false)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; st text; used numeric; total int:=0; kie numeric:=0; failed boolean:=false; incomplete boolean:=false;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found then return jsonb_build_object('error','Run not found.'); end if;
  if r.status<>'paid' then return jsonb_build_object('status',r.status,'charged',r.charged); end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    select status,credits into st,used from make_jobs where id=(j->>'id')::uuid and user_id=p_user;
    if st='working' then return jsonb_build_object('status','paid'); end if;
    if st='failed' then failed:=true; end if;
    if st is distinct from 'done' then incomplete:=true; continue; end if;
    kie:=kie+coalesce(used,0);
    total:=total+least((j->>'cap')::int,case when used is null or used<=0 then (j->>'cap')::int else greatest(1,ceil(used*0.5*(j->>'markup')::numeric-0.000000001)::int) end);
  end loop;
  if failed or (p_abort and incomplete) then
    perform credits_release(p_run,'Director video was not completed; total returned');
    update director_runs set status='failed',charged=0,updated_at=now() where id=p_run;
    return jsonb_build_object('status','failed','charged',0);
  end if;
  if incomplete then return jsonb_build_object('status','paid'); end if;
  total:=least(total,r.max_credits);
  perform credits_settle(p_run,total,kie);
  update director_runs set status='done',charged=total,updated_at=now() where id=p_run;
  return jsonb_build_object('status','done','charged',total);
end $$;
-- Cancel an approved run only when no paid component has begun.
create or replace function public.director_cancel(p_user uuid,p_run uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found then return jsonb_build_object('error','Run not found.'); end if;
  if r.status='canceled' then return jsonb_build_object('ok',true,'status','canceled'); end if;
  if r.status not in ('planned','paid') or exists(select 1 from make_jobs where director_run_id=p_run) then
    return jsonb_build_object('error','A part has already started. Resume the same video.');
  end if;
  if r.status='paid' then perform credits_release(p_run,'Director canceled before any part started'); end if;
  update director_runs set status='canceled',charged=0,updated_at=now() where id=p_run;
  return jsonb_build_object('ok',true,'status','canceled');
end $$;
revoke all on function public.director_cancel(uuid,uuid) from public,anon,authenticated;
grant execute on function public.director_cancel(uuid,uuid) to service_role;
revoke all on function public.director_approve(uuid,uuid,int) from public,anon,authenticated;
revoke all on function public.director_claim(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
revoke all on function public.director_finish(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.director_approve(uuid,uuid,int) to service_role;
grant execute on function public.director_claim(uuid,uuid,uuid,text,text,text) to service_role;
grant execute on function public.director_finish(uuid,uuid,boolean) to service_role;
