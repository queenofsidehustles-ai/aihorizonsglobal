-- Director, third part: the lip combo recipe (Dec 23 2026). TEST ONLY, run after director2.sql. Safe to run more than once.
-- She approves her lip look first, then all the pictures, before any video is paid for. Stopping there costs only the
-- pictures already made, which stay hers. No balances, prices or other kinds of Director videos change.
alter table public.director_runs add column if not exists approvals jsonb not null default '{}'::jsonb;
alter table public.director_runs add column if not exists join_state text;
alter table public.director_runs drop constraint if exists director_runs_status_check;
alter table public.director_runs add constraint director_runs_status_check check(status in ('planned','paid','done','failed','canceled','stopped'));

-- What this run is waiting for her to approve: 'look', 'pictures' or nothing.
create or replace function public.director_gate(r public.director_runs)
returns text language plpgsql stable security definer set search_path=public as $$
declare j jsonb; st text;
begin
  if r.status<>'paid' then return null; end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    st:=null; select status into st from make_jobs where id=(j->>'id')::uuid and user_id=r.user_id;
    if st='done' then continue; end if;
    if st is not null then return null; end if;
    if j ? 'gate' and not (r.approvals ? (j->>'gate')) then return j->>'gate'; end if;
    return null;
  end loop;
  return null;
end $$;

-- As before, plus: a part behind an approval can't start without it. The recipe's pictures are checked by her, not by the picture checker.
create or replace function public.director_claim(p_user uuid,p_run uuid,p_job uuid,p_scene text,p_title text,p_source text)
returns boolean language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; c jsonb; prior_status text; expected uuid; m text; made boolean; combo boolean;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or r.status<>'paid' then return false; end if;
  combo:=coalesce(r.manifest->>'recipe','')='combo';
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    expected:=(j->>'id')::uuid; prior_status:=null;
    select status into prior_status from make_jobs where id=expected and user_id=p_user;
    if prior_status='done' then
      c:=r.checks->(expected::text);
      if not combo and j->>'mode'='scene' and (c is null or ((c->>'match')='false' and (c->>'sure')='true' and coalesce(c->>'accepted','')<>'true')) then return false; end if;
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

-- Ends a run at an approval step: she pays for the pictures that were made and keeps them, the rest comes back.
create or replace function public.director_stop(p_user uuid,p_run uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; st text; used numeric; total int:=0; kie numeric:=0;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or director_gate(r) is null then return jsonb_build_object('error','There is nothing waiting for your approval.'); end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    if j ? 'old' then kie:=kie+coalesce((select credits from make_jobs where id=(j->>'old')::uuid and user_id=p_user),0); end if;
    st:=null; used:=null; select status,credits into st,used from make_jobs where id=(j->>'id')::uuid and user_id=p_user;
    if st is distinct from 'done' then continue; end if;
    kie:=kie+coalesce(used,0);
    total:=total+least((j->>'cap')::int,case when used is null or used<=0 then (j->>'cap')::int else greatest(1,ceil(used*0.5*(j->>'markup')::numeric-0.000000001)::int) end);
  end loop;
  total:=least(total,r.max_credits);
  perform credits_settle(p_run,total,kie);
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

-- "Fix this picture": free, one time per picture and two per video, only while the pictures wait for her approval.
create or replace function public.director_fix(p_user uuid,p_run uuid,p_job uuid,p_new uuid,p_fix text)
returns boolean language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; j jsonb; out_jobs jsonb:='[]'::jsonb; hit boolean:=false;
begin
  select * into r from director_runs where id=p_run and user_id=p_user for update;
  if not found or director_gate(r) is null or coalesce(trim(p_fix),'')='' or exists(select 1 from make_jobs where id=p_new) then return false; end if;
  if (select count(*) from jsonb_array_elements(r.manifest->'jobs') x where x ? 'old')>=2 then return false; end if;
  for j in select value from jsonb_array_elements(r.manifest->'jobs') loop
    if (j->>'id')::uuid=p_job then
      if j->>'mode'<>'scene' or j ? 'old' or not exists(select 1 from make_jobs where id=p_job and user_id=p_user and status='done') then return false; end if;
      j:=j||jsonb_build_object('id',p_new,'old',p_job,'fix',left(trim(p_fix),260)); hit:=true;
    end if;
    out_jobs:=out_jobs||jsonb_build_array(j);
  end loop;
  if not hit then return false; end if;
  update director_runs set manifest=jsonb_set(manifest,'{jobs}',out_jobs),updated_at=now() where id=p_run;
  return true;
end $$;

-- A recipe part the provider started, failed and didn't charge for may be tried once more, so one hiccup doesn't lose the whole video.
create or replace function public.director_can_retry(p_manifest jsonb,p_part jsonb)
returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(p_manifest->>'recipe','')='combo' and not (p_part ? 'again')
    and exists(select 1 from make_jobs where id=(p_part->>'id')::uuid and status='failed' and task_id is not null and coalesce(credits,0)=0);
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

-- As before, plus the one retry above, and a finished recipe waits for its clips to be joined.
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
    if st='failed' then
      if not p_abort and director_can_retry(r.manifest,j) then return jsonb_build_object('status','paid'); end if;
      failed:=true;
    end if;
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
  update director_runs set status='done',charged=total,updated_at=now(),join_state=case when r.manifest->>'recipe'='combo' then 'wait' else join_state end where id=p_run;
  return jsonb_build_object('status','done','charged',total);
end $$;

-- As before, plus: pictures left waiting for her approval for 3 days are charged like stopping there. Everything else comes back.
create or replace function public.director_sweep(p_user uuid)
returns int language plpgsql security definer set search_path=public as $$
declare r director_runs%rowtype; back int:=0; s jsonb;
begin
  for r in select * from director_runs where user_id=p_user and status='paid' and updated_at<now()-interval '3 days' for update loop
    if director_gate(r) is not null then s:=director_stop(p_user,r.id); back:=back+greatest(0,r.max_credits-coalesce((s->>'charged')::int,0)); continue; end if;
    if exists(select 1 from make_jobs where director_run_id=r.id and status='working' and task_id is not null) and r.updated_at>now()-interval '7 days' then continue; end if;
    update make_jobs set status='failed',error='This video was left unfinished, so its credits came back.',updated_at=now() where director_run_id=r.id and status='working';
    back:=back+credits_release(r.id,'Director video was left unfinished; total returned');
    update director_runs set status='failed',charged=0,updated_at=now() where id=r.id;
  end loop;
  return back;
end $$;

do $$ declare f text; begin
  foreach f in array array['director_gate(public.director_runs)','director_claim(uuid,uuid,uuid,text,text,text)','director_stop(uuid,uuid)','director_answer(uuid,uuid,text,boolean)','director_fix(uuid,uuid,uuid,uuid,text)','director_can_retry(jsonb,jsonb)','director_retry(uuid,uuid,uuid,uuid)','director_finish(uuid,uuid,boolean)','director_sweep(uuid)'] loop
    execute 'revoke all on function public.'||f||' from public,anon,authenticated';
    execute 'grant execute on function public.'||f||' to service_role';
  end loop;
end $$;
