-- Lip Combo template (Tap & Go): the live database. Final rules only, taken from director.sql to director4.sql. Tested by LIVE=1 lip_combo.cjs.
-- Run BEFORE deploying studio-make. Safe to run again. No balance or price changes.
-- Closed until: update credit_settings set lip_combo_on=true where id=1;   (false closes it again at once)
alter table public.credit_settings add column if not exists lip_combo_on boolean not null default false;
create table if not exists public.director_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null,
  manifest jsonb not null,
  max_credits integer not null check(max_credits > 0),
  status text not null default 'planned' check(status in ('planned','paid','done','failed','canceled','stopped')),
  expires_at timestamptz not null default now()+interval '15 minutes',
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  charged integer,
  updated_at timestamptz not null default now(),
  checks jsonb not null default '{}'::jsonb,
  approvals jsonb not null default '{}'::jsonb,
  join_state text,
  hold_id uuid not null default gen_random_uuid()
);
alter table public.director_runs enable row level security;
revoke all on public.director_runs from public,anon,authenticated;
grant select,insert,update on public.director_runs to service_role;
create unique index if not exists director_one_paid on public.director_runs(user_id) where status='paid';
create unique index if not exists director_hold_unique on public.director_runs(hold_id);
create index if not exists director_user_recent on public.director_runs(user_id,created_at desc);
alter table public.make_jobs add column if not exists director_run_id uuid;

create or replace function public.director_reserved_id(p_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from director_runs r where r.id=p_id or r.hold_id=p_id or exists(
    select 1 from jsonb_array_elements(r.manifest->'jobs') j
    where j->>'id'=p_id::text or j->>'old'=p_id::text or j->>'again'=p_id::text));
$$;

create or replace function public.credits_hold(p_user uuid, p_job uuid, p_amount int, p_what text)
returns int language plpgsql security definer set search_path = public as $$
declare b int;
begin
  if p_amount < 1 then return -1; end if;
  if director_reserved_id(p_job) and not exists(select 1 from director_runs where hold_id=p_job and user_id=p_user and max_credits=p_amount and p_what='Director video and pictures') then return -1; end if;
  if exists (select 1 from credit_ledger where job_id = p_job and kind = 'hold') then
    select balance into b from credit_wallets where user_id = p_user; return coalesce(b, 0);
  end if;
  update credit_wallets set balance = balance - p_amount, updated_at = now()
    where user_id = p_user and balance >= p_amount returning balance into b;
  if b is null then return -1; end if;
  insert into credit_ledger (user_id, kind, credits, balance_after, job_id, what) values (p_user, 'hold', -p_amount, b, p_job, p_what);
  return b;
end $$;

create or replace function public.director_settle_hold(p_user uuid,p_hold uuid,p_total int,p_kie numeric,p_release boolean,p_note text default null)
returns int language plpgsql security definer set search_path=public as $$
declare h int; final record;
begin
  select -credits into h from credit_ledger where job_id=p_hold and user_id=p_user and kind='hold';
  if h is null then raise exception 'Director hold not found'; end if;
  if p_release then perform credits_release(p_hold,p_note);
  else perform credits_settle(p_hold,p_total,p_kie); end if;
  select kind,credits into final from credit_ledger where job_id=p_hold and user_id=p_user and kind in ('settle','release');
  if not found or (p_release and final.kind<>'release') or (not p_release and final.kind<>'settle') then
    raise exception 'Director hold has a conflicting settlement';
  end if;
  if not p_release and h-final.credits<>least(greatest(p_total,0),h) then raise exception 'Director settlement differs from approved charge'; end if;
  return h-final.credits;
end $$;

create or replace function public.director_part_charge(p_part jsonb,p_used numeric)
returns integer language sql immutable set search_path=public as $$
  select case when p_used is null or p_used<=0 then 0 else
    least((p_part->>'cap')::int,greatest(1,ceil(p_used*0.5*(p_part->>'markup')::numeric-0.000000001)::int)) end;
$$;

create or replace function public.director_save_quote(p_user uuid,p_character uuid,p_manifest jsonb,p_max int)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  if (select count(*) from director_runs where user_id=p_user and created_at>now()-interval '24 hours')>=40 then return null; end if;
  insert into director_runs(user_id,character_id,manifest,max_credits) values(p_user,p_character,p_manifest,p_max) returning * into r;
  return to_jsonb(r);
end $$;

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
  if (select count(*) from director_runs where user_id=p_user and status<>'canceled' and approved_at>now()-interval '24 hours')>=20 then return jsonb_build_object('error','That is the most videos for one day. Try again tomorrow.'); end if;
  b:=credits_hold(p_user,r.hold_id,r.max_credits,'Director video and pictures');
  if b<0 then return jsonb_build_object('error','Not enough credits for this total.'); end if;
  if not exists(select 1 from credit_ledger where job_id=r.hold_id and user_id=p_user and kind='hold' and credits=-r.max_credits) then raise exception 'Director hold mismatch'; end if;
  update director_runs set status='paid',approved_at=now(),updated_at=now() where id=p_run;
  return jsonb_build_object('ok',true,'balance',b);
end $$;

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
  if r.status='paid' then perform director_settle_hold(p_user,r.hold_id,0,0,true,'Director canceled before any part started'); end if;
  update director_runs set status='canceled',charged=0,updated_at=now() where id=p_run;
  return jsonb_build_object('ok',true,'status','canceled');
end $$;

create or replace function public.director_gate(r public.director_runs)
returns text language plpgsql stable security definer set search_path=public as $$
declare j jsonb; st text;
begin
  if r.status<>'paid' then return null; end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    st:=null; select status into st from make_jobs where id=(j->>'id')::uuid and user_id=r.user_id and director_run_id=r.id;
    if st='done' then continue; end if;
    if st is not null then return null; end if;
    if j ? 'gate' and not (r.approvals ? (j->>'gate')) then return j->>'gate'; end if;
    return null;
  end loop;
  return null;
end $$;

create or replace function public.director_claim(p_user uuid,p_run uuid,p_job uuid,p_scene text,p_title text,p_source text)
returns boolean language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; c jsonb; prior_status text; expected uuid; m text; made boolean; combo boolean;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.status<>'paid' then return false; end if;
  combo:=coalesce(r.manifest->>'recipe','')='combo';
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    expected:=(j->>'id')::uuid; prior_status:=null;
    select status into prior_status from make_jobs where id=expected and user_id=p_user and director_run_id=p_run;
    if prior_status='done' then
      c:=r.checks->(expected::text);
      if not combo and j->>'mode'='scene' and (c is null or c->>'pending'='true' or ((c->>'match')='false' and (c->>'sure')='true' and coalesce(c->>'accepted','')<>'true')) then return false; end if;
      continue;
    end if;
    if prior_status is not null or expected<>p_job then return false; end if;
    if j ? 'gate' and not (r.approvals ? (j->>'gate')) then return false; end if;
    m:=j->>'mode';
    if m not in ('scene','ready') then return false; end if;
    insert into make_jobs(id,user_id,character_id,mode,title,scene,category,source_path,paid_with,by_dramatina,director_run_id)
      values(p_job,p_user,r.character_id,m,p_title,p_scene,'Director',p_source,'credits',true,p_run)
      on conflict(id) do nothing;
    made:=found;
    if made then update director_runs set updated_at=now() where id=p_run; end if;
    return made;
  end loop;
  return false;
end $$;

create or replace function public.director_can_retry(p_manifest jsonb,p_part jsonb)
returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(p_manifest->>'recipe','')='combo' and not (p_part ? 'again')
    and exists(select 1 from make_jobs where id=(p_part->>'id')::uuid and status='failed' and task_id is not null and credits=0);
$$;

create or replace function public.director_retry(p_user uuid,p_run uuid,p_job uuid,p_new uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; out_jobs jsonb:='[]'::jsonb; hit boolean:=false;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.status<>'paid' or exists(select 1 from make_jobs where id=p_new) then return false; end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    if (j->>'id')::uuid=p_job then
      if not director_can_retry(r.manifest,j) then return false; end if;
      j:=j||jsonb_build_object('id',p_new,'again',p_job); hit:=true;
    end if;
    out_jobs:=out_jobs||jsonb_build_array(j);
  end loop;
  if not hit then return false; end if;
  update director_runs set manifest=jsonb_set(manifest,'{jobs}',out_jobs),updated_at=now() where id=p_run;
  return true;
end $$;

create or replace function public.director_finish(p_user uuid,p_run uuid,p_abort boolean default false)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; st text; used numeric; total int:=0; kie numeric:=0; failed boolean:=false; incomplete boolean:=false;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found then return jsonb_build_object('error','Run not found.'); end if;
  if r.status<>'paid' then return jsonb_build_object('status',r.status,'charged',r.charged); end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    st:=null; used:=null;
    select status,credits into st,used from make_jobs where id=(j->>'id')::uuid and user_id=p_user and director_run_id=p_run;
    if st='working' then return jsonb_build_object('status','paid'); end if;
    if st='failed' then
      if not p_abort and director_can_retry(r.manifest,j) then return jsonb_build_object('status','paid'); end if;
      failed:=true;
    end if;
    if j ? 'old' then kie:=kie+coalesce((select credits from make_jobs where id=(j->>'old')::uuid and user_id=p_user),0); end if;
    if st is distinct from 'done' then incomplete:=true; continue; end if;
    kie:=kie+coalesce(used,0);
    total:=total+director_part_charge(j,used);
  end loop;
  if failed or (p_abort and incomplete) then
    perform director_settle_hold(p_user,r.hold_id,0,0,true,'Director video was not completed; total returned');
    update director_runs set status='failed',charged=0,updated_at=now() where id=p_run;
    return jsonb_build_object('status','failed','charged',0);
  end if;
  if incomplete then return jsonb_build_object('status','paid'); end if;
  total:=least(total,r.max_credits);
  total:=director_settle_hold(p_user,r.hold_id,total,kie,false);
  update director_runs set status='done',charged=total,updated_at=now(),join_state=case when r.manifest->>'recipe'='combo' then 'wait' else join_state end where id=p_run;
  return jsonb_build_object('status','done','charged',total);
end $$;

create or replace function public.director_stop(p_user uuid,p_run uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; st text; used numeric; total int:=0; kie numeric:=0;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.status<>'paid' or r.manifest->>'recipe' is distinct from 'combo'
    or (director_gate(r) is null and exists(select 1 from make_jobs where director_run_id=p_run and (mode='ready' or status='working' or status='failed'))) then
    return jsonb_build_object('error','There is nothing waiting for your approval.'); end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    if j ? 'old' then kie:=kie+coalesce((select credits from make_jobs where id=(j->>'old')::uuid and user_id=p_user),0); end if;
    st:=null; used:=null; select status,credits into st,used from make_jobs where id=(j->>'id')::uuid and user_id=p_user and director_run_id=p_run;
    if st is distinct from 'done' then
      -- A free correction that has not started does not make the original completed picture free.
      if j ? 'old' then
        select credits into used from make_jobs where id=(j->>'old')::uuid and user_id=p_user and director_run_id=p_run and status='done';
        if found then total:=total+director_part_charge(j,used); end if;
      end if;
      continue;
    end if;
    kie:=kie+coalesce(used,0);
    total:=total+director_part_charge(j,used);
  end loop;
  total:=least(total,r.max_credits);
  total:=director_settle_hold(p_user,r.hold_id,total,kie,false);
  update director_runs set status='stopped',charged=total,updated_at=now() where id=p_run;
  return jsonb_build_object('ok',true,'status','stopped','charged',total);
end $$;

create or replace function public.director_answer(p_user uuid,p_run uuid,p_gate text,p_use boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or p_gate is null or director_gate(r) is distinct from p_gate then return jsonb_build_object('error','There is nothing waiting for your approval.'); end if;
  if not p_use then return director_stop(p_user,p_run); end if;
  update director_runs set approvals=approvals||jsonb_build_object(p_gate,true),updated_at=now() where id=p_run;
  return jsonb_build_object('ok',true,'status','paid');
end $$;

create or replace function public.director_fix(p_user uuid,p_run uuid,p_job uuid,p_new uuid,p_fix text)
returns boolean language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; out_jobs jsonb:='[]'::jsonb; hit boolean:=false;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or director_gate(r) is null or coalesce(trim(p_fix),'')='' or exists(select 1 from make_jobs where id=p_new) then return false; end if;
  if (select count(*) from jsonb_array_elements(r.manifest->'jobs') x where x ? 'old')>=2 then return false; end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    if (j->>'id')::uuid=p_job then
      if j->>'mode'<>'scene' or j ? 'old' or not exists(select 1 from make_jobs where id=p_job and user_id=p_user and director_run_id=p_run and status='done') then return false; end if;
      j:=j||jsonb_build_object('id',p_new,'old',p_job,'fix',left(trim(p_fix),260)); hit:=true;
    end if;
    out_jobs:=out_jobs||jsonb_build_array(j);
  end loop;
  if not hit then return false; end if;
  update director_runs set manifest=jsonb_set(manifest,'{jobs}',out_jobs),updated_at=now() where id=p_run;
  return true;
end $$;

create or replace function public.director_sweep(p_user uuid)
returns int language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; back int:=0; s jsonb;
begin
  for r in select * from director_runs where user_id=p_user and status='paid' and updated_at<now()-interval '3 days' for update loop
    s:=director_finish(p_user,r.id,false);
    if s->>'status'='done' then back:=back+greatest(0,r.max_credits-coalesce((s->>'charged')::int,0)); continue; end if;
    if s->>'status'='failed' then back:=back+r.max_credits; continue; end if;
    if director_gate(r) is not null or (r.manifest->>'recipe'='combo' and not exists(select 1 from make_jobs where director_run_id=r.id and (mode='ready' or status='working' or status='failed'))) then s:=director_stop(p_user,r.id); back:=back+greatest(0,r.max_credits-coalesce((s->>'charged')::int,0)); continue; end if;
    if exists(select 1 from make_jobs where director_run_id=r.id and status='working' and task_id is not null) and r.updated_at>now()-interval '7 days' then continue; end if;
    update make_jobs set status='failed',error='This video was left unfinished, so its credits came back.',updated_at=now() where director_run_id=r.id and status='working';
    perform director_settle_hold(p_user,r.hold_id,0,0,true,'Director video was left unfinished; total returned');
    back:=back+r.max_credits;
    update director_runs set status='failed',charged=0,updated_at=now() where id=r.id;
  end loop;
  return back;
end $$;

create or replace function public.director_sweep_due()
returns int language plpgsql security definer set search_path=public as $$
declare u uuid; back int:=0;
begin
  for u in select distinct user_id from director_runs where status='paid' and updated_at<now()-interval '3 days' limit 100 loop
    begin back:=back+director_sweep(u); exception when others then raise warning 'Director sweep failed for member %',u; end;
  end loop;
  return back;
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'director\_%' loop
    execute 'revoke all on function '||f||' from public,anon,authenticated';
    execute 'grant execute on function '||f||' to service_role';
  end loop;
end $$;
-- A lip combo left unfinished for 3 days gives its unused credits back, even if she never opens the Studio again.
do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('lip-combo-sweep','*/15 * * * *','select public.director_sweep_due()');
  end if;
end $$;
