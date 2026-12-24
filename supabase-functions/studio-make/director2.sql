-- Director, second part (Dec 23 2026). TEST ONLY, run after director.sql. Safe to run more than once.
-- Picture check with one free remake, a limit on price quotes, canceled plans no longer use the daily limit,
-- and credits that come back when a video is left unfinished. No balances or prices change.
alter table public.director_runs add column if not exists checks jsonb not null default '{}'::jsonb;

-- Save a price quote. One member's quotes are counted one at a time, so many requests at once can't pass the limit.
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
  if (select count(*) from director_runs where user_id=p_user and status<>'canceled' and approved_at>now()-interval '24 hours')>=20 then return jsonb_build_object('error','The test limit is twenty videos per day.'); end if;
  b:=credits_hold(p_user,p_run,r.max_credits,'Director video and pictures');
  if b<0 then return jsonb_build_object('error','Not enough credits for this total.'); end if;
  update director_runs set status='paid',approved_at=now(),updated_at=now() where id=p_run;
  return jsonb_build_object('ok',true,'balance',b);
end $$;

-- Same as before, plus: nothing new starts while a picture is waiting for her decision, and the run's clock moves on.
create or replace function public.director_claim(p_user uuid,p_run uuid,p_job uuid,p_scene text,p_title text,p_source text)
returns boolean language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; c jsonb; prior_status text; expected uuid; m text; made boolean;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.status<>'paid' then return false; end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    expected:=(j->>'id')::uuid;
    select status into prior_status from make_jobs where id=expected and user_id=p_user;
    if prior_status='done' then
      c:=r.checks->(expected::text);
      if j->>'mode'='scene' and (c is null or ((c->>'match')='false' and (c->>'sure')='true' and coalesce(c->>'accepted','')<>'true')) then return false; end if;
      continue;
    end if;
    if prior_status is not null or expected<>p_job then return false; end if;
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

-- The first answer for a picture wins, so two open pages can't disagree about it.
create or replace function public.director_check_save(p_user uuid,p_run uuid,p_job uuid,p_result jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.status<>'paid' or not exists(select 1 from jsonb_array_elements(r.manifest->'jobs') j where (j->>'id')::uuid=p_job and j->>'mode'='scene') then return null; end if;
  if r.checks ? p_job::text then return r.checks->(p_job::text); end if;
  update director_runs set checks=checks||jsonb_build_object(p_job::text,p_result-'accepted'),updated_at=now() where id=p_run;
  return p_result-'accepted';
end $$;

-- One free remake per picture, two per video, only for a picture that failed its check. The member's maximum never changes:
-- the studio pays for the picture that was replaced.
create or replace function public.director_remake(p_user uuid,p_run uuid,p_job uuid,p_new uuid,p_fix text)
returns boolean language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; c jsonb; out_jobs jsonb:='[]'::jsonb; hit boolean:=false;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.status<>'paid' or exists(select 1 from make_jobs where id=p_new) then return false; end if;
  c:=r.checks->(p_job::text);
  if c is null or (c->>'match')<>'false' or (c->>'sure')<>'true' or coalesce(c->>'accepted','')='true' then return false; end if;
  if (select count(*) from jsonb_array_elements(r.manifest->'jobs') x where x ? 'old')>=2 then return false; end if;
  if exists(select 1 from make_jobs where director_run_id=p_run and status='working') then return false; end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    if (j->>'id')::uuid=p_job then
      if j->>'mode'<>'scene' or j ? 'old' or not exists(select 1 from make_jobs where id=p_job and status='done') then return false; end if;
      j:=j||jsonb_build_object('id',p_new,'old',p_job,'fix',left(coalesce(p_fix,''),260)); hit:=true;
    elsif hit and exists(select 1 from make_jobs where id=(j->>'id')::uuid) then return false; -- a later part already used it
    end if;
    out_jobs:=out_jobs||jsonb_build_array(j);
  end loop;
  if not hit then return false; end if;
  update director_runs set manifest=jsonb_set(manifest,'{jobs}',out_jobs),updated_at=now() where id=p_run;
  return true;
end $$;

-- Her choice when a picture still looks wrong after its remake: use it anyway, or stop and get everything back.
create or replace function public.director_decide(p_user uuid,p_run uuid,p_job uuid,p_use boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; c jsonb;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found then return jsonb_build_object('error','Run not found.'); end if;
  c:=r.checks->(p_job::text);
  if r.status<>'paid' or c is null or (c->>'match')<>'false' or (c->>'sure')<>'true' or coalesce(c->>'accepted','')='true'
     or not exists(select 1 from jsonb_array_elements(r.manifest->'jobs') j where (j->>'id')::uuid=p_job) then
    return jsonb_build_object('error','There is no picture waiting for your decision.');
  end if;
  if p_use then
    update director_runs set checks=jsonb_set(checks,array[p_job::text],c||'{"accepted":true}'::jsonb),updated_at=now() where id=p_run;
    return jsonb_build_object('ok',true,'status','paid');
  end if;
  return jsonb_build_object('ok',true)||director_finish(p_user,p_run,true);
end $$;

-- As before, plus what the studio paid for a replaced picture, so the money report stays true. The member is never charged for it.
create or replace function public.director_finish(p_user uuid,p_run uuid,p_abort boolean default false)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; st text; used numeric; total int:=0; kie numeric:=0; failed boolean:=false; incomplete boolean:=false;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found then return jsonb_build_object('error','Run not found.'); end if;
  if r.status<>'paid' then return jsonb_build_object('status',r.status,'charged',r.charged); end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    st:=null; used:=null;
    select status,credits into st,used from make_jobs where id=(j->>'id')::uuid and user_id=p_user;
    if st='working' then return jsonb_build_object('status','paid'); end if;
    if st='failed' then failed:=true; end if;
    if j ? 'old' then kie:=kie+coalesce((select credits from make_jobs where id=(j->>'old')::uuid and user_id=p_user),0); end if;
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

-- A video left unfinished gives its credits back: after 3 days, or 7 when a part may still be waiting at the provider.
create or replace function public.director_sweep(p_user uuid)
returns int language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; back int:=0;
begin
  for r in select * from director_runs where user_id=p_user and status='paid' and updated_at<now()-interval '3 days' for update loop
    if exists(select 1 from make_jobs where director_run_id=r.id and status='working' and task_id is not null) and r.updated_at>now()-interval '7 days' then continue; end if;
    update make_jobs set status='failed',error='This video was left unfinished, so its credits came back.',updated_at=now() where director_run_id=r.id and status='working';
    back:=back+credits_release(r.id,'Director video was left unfinished; total returned');
    update director_runs set status='failed',charged=0,updated_at=now() where id=r.id;
  end loop;
  return back;
end $$;

do $$ declare f text; begin
  foreach f in array array['director_save_quote(uuid,uuid,jsonb,int)','director_approve(uuid,uuid,int)','director_claim(uuid,uuid,uuid,text,text,text)','director_check_save(uuid,uuid,uuid,jsonb)','director_remake(uuid,uuid,uuid,uuid,text)','director_decide(uuid,uuid,uuid,boolean)','director_finish(uuid,uuid,boolean)','director_sweep(uuid)'] loop
    execute 'revoke all on function public.'||f||' from public,anon,authenticated';
    execute 'grant execute on function public.'||f||' to service_role';
  end loop;
end $$;
