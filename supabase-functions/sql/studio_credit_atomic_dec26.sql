-- Release prerequisite for studio-make only. Review/run in the TEST project first;
-- this file does not run by itself. Do not run on production without the owner's approval.
-- Additive: keep the older RPCs and columns so an earlier function version still works.
begin;
-- The live database never had the Director's tables, but the functions below read this column.
-- Without it every failed picture or clip on live would keep her credits. Additive; the Director stays off.
alter table public.make_jobs add column if not exists director_run_id uuid;
alter table public.make_jobs add column if not exists studio_credit_guarded boolean not null default false;
alter table public.make_jobs add column if not exists studio_credit_returned_at timestamptz;
alter table public.make_jobs add column if not exists studio_credit_pack_job uuid;
alter table public.make_jobs add column if not exists studio_credit_agent_run uuid;
  
-- Record the job, any pack use and the credit hold in ONE database transaction.
-- A failed insert, lost connection or exception cannot leave an unrecorded new hold.
-- The caller starts the provider ONLY when this returns started:true.
create or replace function public.studio_credit_start(
  p_user uuid, p_job jsonb, p_need integer, p_what text,
  p_pack jsonb default null, p_max integer default null, p_run uuid default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  j public.make_jobs%rowtype; had public.make_jobs%rowtype;
  need integer := p_need; left_balance integer; part text; pack_price integer;
  pack_job uuid; pack_status text; pack_engine text; pack_redos integer;
  label text := p_what;
begin
  j := jsonb_populate_record(null::public.make_jobs,p_job);
  if p_user is null or j.id is null or j.user_id is distinct from p_user or
     j.mode is null or j.mode not in ('try_on','change','sheet','scene','move','outfit','ready') or
     p_need is null or p_need < 0 or (p_max is not null and p_max < 0) then
    return jsonb_build_object('ok',false,'reason','invalid');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('studio-job:'||j.id::text,0));
  select * into had from public.make_jobs where id=j.id;
  if found then
    if had.user_id is distinct from p_user or had.mode is distinct from j.mode or had.director_run_id is not null then
      return jsonb_build_object('ok',false,'reason','invalid');
    end if;
    return jsonb_build_object('ok',true,'started',false,'job_id',j.id);
  end if;
  -- Never reuse an old, released or unrecorded hold. Historical orphans need review.
  if exists(select 1 from public.credit_ledger where job_id=j.id and kind in ('hold','release','settle')) or
     exists(select 1 from public.dramatina_runs where id=j.id) then
    return jsonb_build_object('ok',false,'reason','verify');
  end if;

  -- This nested block rolls back the pack/hold/slot if a later step rejects the request.
  begin
    if p_run is not null then
      if j.mode not in ('outfit','ready') or p_pack is not null or p_need<>0 then
        return jsonb_build_object('ok',false,'reason','invalid');
      end if;
      if not public.dramatina_take(p_run,p_user,case when j.mode='ready' then 'video' else 'look' end,j.id) then
        return jsonb_build_object('ok',false,'reason','run_limit');
      end if;
    elsif p_pack is not null then
      if j.character_id is null or j.mode not in ('try_on','change','sheet') then
        return jsonb_build_object('ok',false,'reason','invalid');
      end if;
      pack_engine := p_pack->>'engine'; pack_price := (p_pack->>'price')::integer; pack_redos := (p_pack->>'redos')::integer;
      if pack_engine is null or pack_engine not in ('budget','gpt','pro') or
         pack_price is null or pack_price<1 or pack_redos is null or pack_redos<0 then
        return jsonb_build_object('ok',false,'reason','invalid');
      end if;
      perform pg_advisory_xact_lock(hashtextextended('studio-pack:'||p_user::text||':'||j.character_id::text,0));
      -- Do not lend included pictures from a pack whose first paid picture is still cooking.
      select mk.status into pack_status from public.credit_character_packs cp
        join public.make_jobs mk on mk.id=cp.paid_job and mk.user_id=cp.user_id
        where cp.user_id=p_user and cp.character_id=j.character_id;
      if pack_status in ('working','failed') then return jsonb_build_object('ok',false,'reason','pack_pending'); end if;
      part := public.credits_pack_use(p_user,j.character_id,case when j.mode='sheet' then 'sheet' else 'picture' end,pack_engine,j.id,pack_price,pack_redos);
      if part='pack' then need:=pack_price; j.credit_flat:=pack_price; label:=coalesce(p_pack->>'label',p_what);
      elsif part in ('redo','sheet') then need:=0; j.credit_flat:=null;
      elsif part<>'normal' or part is null then raise exception 'Unknown character pack result';
      end if;
      if part<>'normal' then
        j.credit_part:=part;
        select paid_job into pack_job from public.credit_character_packs where user_id=p_user and character_id=j.character_id;
      end if;
    end if;

    if p_max is not null and need>p_max then raise sqlstate 'DC001'; end if;
    if need>0 then
      left_balance:=public.credits_hold(p_user,j.id,need,label);
      if left_balance is null or left_balance<0 then raise sqlstate 'DC002'; end if;
    end if;

    insert into public.make_jobs(id,user_id,mode,character_id,shoot_id,title,scene,category,changes,source_path,
      paid_with,by_dramatina,credit_part,credit_flat,studio_credit_guarded,studio_credit_pack_job,studio_credit_agent_run)
    values(j.id,p_user,j.mode,j.character_id,j.shoot_id,j.title,j.scene,j.category,j.changes,j.source_path,
      'credits',coalesce(j.by_dramatina,false),j.credit_part,j.credit_flat,true,pack_job,p_run);
    return jsonb_build_object('ok',true,'started',true,'job_id',j.id,'held',need,'credit_part',j.credit_part);
  exception
    when sqlstate 'DC001' then return jsonb_build_object('ok',false,'reason','price_changed','need',need);
    when sqlstate 'DC002' then return jsonb_build_object('ok',false,'reason','nocredits','need',need);
  end;
end $$;

-- A failed ordinary Studio job returns its hold and any included part in the same
-- transaction as a durable returned marker. Retrying a check is harmless.
-- Legacy included failures have no reliable return marker: flag for manual review,
-- rather than silently granting a second free redo or sheet.
create or replace function public.studio_credit_return_failed(p_user uuid,p_job uuid,p_return_slot boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare j public.make_jobs%rowtype; h integer; back integer; legacy boolean:=false;
begin
  perform pg_advisory_xact_lock(hashtextextended('studio-job:'||p_job::text,0));
  select * into j from public.make_jobs where id=p_job and user_id=p_user for update;
  if not found or j.status<>'failed' or j.paid_with is distinct from 'credits' or j.director_run_id is not null then
    return jsonb_build_object('ok',false);
  end if;
  if j.studio_credit_returned_at is not null then
    return jsonb_build_object('ok',true,'legacy_pack_review',not j.studio_credit_guarded and coalesce(j.credit_part in ('redo','sheet'),false));
  end if;
  -- Same lock order as start (job, then character pack, then wallet).
  if j.character_id is not null and j.credit_part in ('pack','redo','sheet') then
    perform pg_advisory_xact_lock(hashtextextended('studio-pack:'||p_user::text||':'||j.character_id::text,0));
  end if;
  -- A successful settlement must not be silently converted into a refund.
  select -credits into h from public.credit_ledger where job_id=p_job and user_id=p_user and kind='hold';
  if h is not null then
    if exists(select 1 from public.credit_ledger where job_id=p_job and kind='settle') then return jsonb_build_object('ok',false); end if;
    perform public.credits_release(p_job,j.error);
    select credits into back from public.credit_ledger where job_id=p_job and user_id=p_user and kind='release';
    if back is distinct from h then raise exception 'Credit return not confirmed'; end if;
  end if;
  if j.character_id is not null and j.credit_part in ('pack','redo','sheet') then
    if j.credit_part='pack' then
      delete from public.credit_character_packs where user_id=p_user and character_id=j.character_id and paid_job=p_job;
    elsif j.studio_credit_guarded then
      -- Never add an old included part to a replacement pack.
      update public.credit_character_packs set
        redos_left=redos_left+case when j.credit_part='redo' then 1 else 0 end,
        sheet_left=sheet_left+case when j.credit_part='sheet' then 1 else 0 end
        where user_id=p_user and character_id=j.character_id and paid_job is not distinct from j.studio_credit_pack_job;
      if not found then raise exception 'Character pack changed; review return'; end if;
    else legacy:=true;
    end if;
  end if;
  if p_return_slot and j.task_id is null and j.studio_credit_agent_run is not null then
    perform public.dramatina_untake(j.studio_credit_agent_run,p_job);
  end if;
  update public.make_jobs set studio_credit_returned_at=now() where id=p_job and user_id=p_user;
  return jsonb_build_object('ok',true,'legacy_pack_review',legacy);
end $$;

-- One Dramatina package: a hold and paid state also belong in a single transaction.
create or replace function public.studio_agent_approve(p_user uuid,p_run uuid,p_price integer,p_product uuid,p_what text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.dramatina_runs%rowtype; b integer; old_hold integer;
begin
  select * into r from public.dramatina_runs where id=p_run and user_id=p_user for update;
  if not found then return jsonb_build_object('ok',false,'reason','invalid'); end if;
  if r.status='paid' then return jsonb_build_object('ok',true,'resumed',true,'product_id',r.product_id); end if;
  if r.status<>'planned' or p_price is null or p_price<1 or (r.price is not null and r.price<>p_price) then
    return jsonb_build_object('ok',false,'reason','price_changed');
  end if;
  select -credits into old_hold from public.credit_ledger where job_id=p_run and user_id=p_user and kind='hold';
  if (old_hold is not null and old_hold<>p_price) or exists(select 1 from public.credit_ledger where job_id=p_run and kind in ('settle','release')) then
    return jsonb_build_object('ok',false,'reason','verify');
  end if;
  b:=public.credits_hold(p_user,p_run,p_price,p_what);
  if b is null or b<0 then return jsonb_build_object('ok',false,'reason','nocredits'); end if;
  update public.dramatina_runs set status='paid',price=p_price,product_id=p_product,updated_at=now() where id=p_run and user_id=p_user;
  return jsonb_build_object('ok',true,'product_id',p_product,'balance',b);
end $$;

-- Finalize the package only after the ledger is confirmed. Lock the same run
-- row used by dramatina_take so a concurrent request cannot start another part.
create or replace function public.studio_agent_finish(p_user uuid,p_run uuid,p_abort boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.dramatina_runs%rowtype; got_video boolean; cooking boolean; used numeric;
  held integer; returned integer; final_kind text; b integer;
begin
  select * into r from public.dramatina_runs where id=p_run and user_id=p_user for update;
  if not found then return jsonb_build_object('ok',false,'reason','invalid'); end if;
  -- A lost approval reply can leave a still-planned run. An explicit recovery
  -- abort is safe only after locking it and proving there is no hold.
  if r.status='planned' and p_abort and not exists(select 1 from public.credit_ledger where job_id=p_run and kind='hold') then
    update public.dramatina_runs set status='failed',updated_at=now() where id=p_run and user_id=p_user;
    return jsonb_build_object('ok',true,'not_started',true,'charged',0,'released',false);
  end if;
  if r.status not in ('paid','done','failed') then return jsonb_build_object('ok',false,'reason','invalid'); end if;
  select -credits into held from public.credit_ledger where job_id=p_run and user_id=p_user and kind='hold';
  if held is null then return jsonb_build_object('ok',false,'reason','verify'); end if;
  if (select count(*) from public.credit_ledger where job_id=p_run and kind in ('settle','release'))>1 then
    return jsonb_build_object('ok',false,'reason','verify');
  end if;
  select kind,credits into final_kind,returned from public.credit_ledger where job_id=p_run and kind in ('settle','release');
  if final_kind is null then
    select coalesce(bool_or(mode='ready' and status='done'),false),coalesce(bool_or(status='working'),false),
      sum(credits) filter(where status='done')
      into got_video,cooking,used from public.make_jobs where user_id=p_user and id=any(r.look_jobs||r.video_jobs);
    if cooking then return jsonb_build_object('ok',false,'reason','working'); end if;
    -- A finished video is kept. A failed incomplete package returns everything.
    if r.status='failed' then p_abort:=true; elsif r.status='done' then p_abort:=false; end if;
    if p_abort and got_video then return jsonb_build_object('ok',false,'reason','finished'); end if;
    if not p_abort and not got_video then return jsonb_build_object('ok',false,'reason','unfinished'); end if;
    if p_abort then perform public.credits_release(p_run,'Dramatina could not finish it, so every credit came back');
    else perform public.credits_settle(p_run,coalesce(r.price,held),used); end if;
    select kind,credits into final_kind,returned from public.credit_ledger where job_id=p_run and kind in ('settle','release');
  end if;
  if final_kind is null or returned is null then raise exception 'Package credit settlement not confirmed'; end if;
  update public.dramatina_runs set status=case when final_kind='settle' then 'done' else 'failed' end,updated_at=now() where id=p_run and user_id=p_user;
  select balance into b from public.credit_wallets where user_id=p_user;
  return jsonb_build_object('ok',true,'charged',held-returned,'released',final_kind='release','balance',b);
end $$;

-- On wallet refresh, recover recorded but interrupted ordinary starts automatically.
-- No provider call and no blind refund of historical or package holds. Agent components are marked, not package payments.
create or replace function public.studio_credit_sweep(p_user uuid)
returns integer language plpgsql security definer set search_path=public as $$
declare jid uuid; n integer:=0; outcome jsonb;
begin
  for jid in select id from public.make_jobs where user_id=p_user and studio_credit_guarded
    and director_run_id is null and studio_credit_returned_at is null
    and ((status='working' and task_id is null and made_at is null and result_path is null and created_at<now()-interval '3 minutes')
      or status='failed') order by created_at limit 10
  loop
    begin
      perform pg_advisory_xact_lock(hashtextextended('studio-job:'||jid::text,0));
      update public.make_jobs set status='failed',error='The connection dropped while this was starting. Your credits for it came back, so you can make it again.',updated_at=now()
        where id=jid and user_id=p_user and status='working' and task_id is null and made_at is null and result_path is null and created_at<now()-interval '3 minutes';
      outcome:=public.studio_credit_return_failed(p_user,jid,false);
      if coalesce((outcome->>'ok')::boolean,false) then n:=n+1; end if;
    exception when others then
      -- This job remains visible for a subsequent check; never block the rest of the wallet.
      raise warning 'Studio credit sweep needs review for job %',jid;
    end;
  end loop;
  return n;
end $$;

-- Server only. Do not expose wallet-management RPCs to member sessions.
revoke all on function public.studio_credit_start(uuid,jsonb,integer,text,jsonb,integer,uuid) from public,anon,authenticated;
revoke all on function public.studio_credit_return_failed(uuid,uuid,boolean) from public,anon,authenticated;
revoke all on function public.studio_agent_approve(uuid,uuid,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.studio_credit_start(uuid,jsonb,integer,text,jsonb,integer,uuid) to service_role;
grant execute on function public.studio_credit_return_failed(uuid,uuid,boolean) to service_role;
grant execute on function public.studio_agent_approve(uuid,uuid,integer,uuid,text) to service_role;
revoke all on function public.studio_agent_finish(uuid,uuid,boolean),public.studio_credit_sweep(uuid) from public,anon,authenticated;
grant execute on function public.studio_agent_finish(uuid,uuid,boolean),public.studio_credit_sweep(uuid) to service_role;
commit;

-- Historical checks (read only, NOT applied or automated by this migration):
-- Review old failed included jobs (their pre-migration returns cannot be proved):
-- select id,user_id,character_id,credit_part from public.make_jobs
-- where status='failed' and paid_with='credits' and not studio_credit_guarded and credit_part in ('redo','sheet');
-- Review stale holds without a matching job or run, before any manual return:
-- select l.job_id,l.user_id,l.credits,l.what,l.created_at from public.credit_ledger l
-- where l.kind='hold' and l.created_at<now()-interval '1 hour'
-- and not exists(select 1 from public.credit_ledger f where f.job_id=l.job_id and f.kind in ('settle','release'))
-- and not exists(select 1 from public.make_jobs j where j.id=l.job_id)
-- and not exists(select 1 from public.story_jobs j where j.id=l.job_id)
-- and not exists(select 1 from public.director_runs j where j.id=l.job_id)
-- and not exists(select 1 from public.dramatina_runs j where j.id=l.job_id);
