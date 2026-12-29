-- Story Room only. Apply after storyroom.sql, studiowrite.sql and _database/dream_credits.sql,
-- BEFORE deploying this version of dreamcast. No paid request is allowed without this guard.
begin;
create table if not exists public.story_writer_runs (
  series_id uuid not null references public.story_series(id) on delete cascade,
  episode int not null check (episode between 0 and 60), -- zero is the series itself
  user_id uuid not null references auth.users(id) on delete cascade,
  token uuid not null unique,
  paid_with_credits boolean not null,
  source_updated_at timestamptz not null,
  state text not null check (state in ('writing','ready','uncertain')),
  lease_until timestamptz,
  result jsonb,
  primary key (series_id, episode)
);
create table if not exists public.story_writer_pass_uses (
  signature text primary key,
  expires_at timestamptz not null
);
alter table public.story_writer_runs enable row level security;
alter table public.story_writer_pass_uses enable row level security;
revoke all on public.story_writer_runs, public.story_writer_pass_uses from public, anon, authenticated;
grant select, insert, update, delete on public.story_writer_runs, public.story_writer_pass_uses to service_role;

-- Deleting a series must also return any outstanding writer hold. Already settled/released holds are no-ops.
create or replace function public.story_writer_on_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.paid_with_credits and exists(select 1 from auth.users where id=old.user_id)
     and exists(select 1 from credit_wallets where user_id=old.user_id) then
    perform credits_release(old.token, 'Story writer did not save');
  end if;
  return old;
end $$;
drop trigger if exists story_writer_release_on_delete on public.story_writer_runs;
create trigger story_writer_release_on_delete before delete on public.story_writer_runs
for each row execute function public.story_writer_on_delete();

-- Serialize by the story's database row (not by a browser or an edge-worker instance).
-- A ready result is recovered with the original payment method and without a provider call.
create or replace function public.story_writer_claim(
  p_user uuid, p_series uuid, p_episode int, p_token uuid, p_pay boolean,
  p_hold int, p_pass text default null, p_exp timestamptz default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare s story_series%rowtype; r story_writer_runs%rowtype; has_run boolean; b int; taken text;
begin
  select * into s from story_series where id=p_series and user_id=p_user for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  if p_episode not between 0 and 60 then return jsonb_build_object('status','missing'); end if;
  if p_pass is not null then
    if p_exp is null or p_exp <= now() or p_exp > now()+interval '10 minutes' or p_pass !~ '^[0-9a-f]{64}$'
      or p_episode=0 then return jsonb_build_object('status','replayed'); end if;
    delete from story_writer_pass_uses where expires_at <= now();
    insert into story_writer_pass_uses(signature,expires_at) values(p_pass,p_exp)
      on conflict do nothing returning signature into taken;
    if taken is null then return jsonb_build_object('status','replayed'); end if;
  end if;
  if (p_episode=0 and s.status='written') or
     (p_episode>0 and exists(select 1 from story_scenes where series_id=p_series and user_id=p_user and episode=p_episode)) then
    delete from story_writer_runs where series_id=p_series and episode=p_episode and user_id=p_user;
    return jsonb_build_object('status','saved');
  end if;
  if p_episode>0 and (s.status<>'written' or not exists(
      select 1 from jsonb_array_elements(s.episodes) e where e->>'n'=p_episode::text)) then
    return jsonb_build_object('status','missing');
  end if;
  select * into r from story_writer_runs where series_id=p_series and episode=p_episode and user_id=p_user for update;
  has_run := found;
  if has_run and r.lease_until > now() then return jsonb_build_object('status','busy'); end if;
  -- An ambiguous personal-key charge requires consent even if the member edited the story.
  if has_run and not r.paid_with_credits and r.state <> 'ready' then
    update story_writer_runs set state='uncertain', lease_until=null where series_id=p_series and episode=p_episode;
    return jsonb_build_object('status','uncertain','retry_token',r.token);
  end if;
  if has_run and r.source_updated_at <> s.updated_at then
    -- The member changed the story since this job began; never save the old draft over that work.
    delete from story_writer_runs where series_id=p_series and episode=p_episode;
    has_run := false;
  end if;
  if has_run and r.state <> 'ready' then
    -- A stale Studio-funded job can safely return its hold before a later attempt.
    delete from story_writer_runs where series_id=p_series and episode=p_episode;
    has_run := false;
  end if;
  if has_run then
    if r.paid_with_credits <> p_pay then return jsonb_build_object('status','payment_mismatch'); end if;
    if r.paid_with_credits then perform credits_release(r.token, 'Previous writer attempt was not saved'); end if;
    -- A failed new hold must not leave a ready draft appearing busy.
    update story_writer_runs set lease_until=null where series_id=p_series and episode=p_episode;
  end if;
  if p_pay then
    if p_hold <> 10 then raise exception 'Invalid writer hold'; end if;
    b := credits_hold(p_user,p_token,p_hold,case when p_episode=0 then 'Write series' else 'Storyboard episode '||p_episode end);
    if b < 0 then return jsonb_build_object('status','nocredits'); end if;
  end if;
  if has_run then
    update story_writer_runs set token=p_token, lease_until=now()+interval '10 minutes'
      where series_id=p_series and episode=p_episode;
    return jsonb_build_object('status','ready','result',r.result);
  end if;
  insert into story_writer_runs(series_id,episode,user_id,token,paid_with_credits,source_updated_at,state,lease_until)
    values(p_series,p_episode,p_user,p_token,p_pay,s.updated_at,'writing',now()+interval '10 minutes');
  return jsonb_build_object('status','write');
end $$;

-- A fresh, authenticated confirmation names the exact previous uncertain run.
-- Claim the replacement in the same transaction; no window for a second request to unlock it.
-- If the new payment is unavailable, roll back the unlock, leaving the old confirmation usable.
create or replace function public.story_writer_confirm_retry(
  p_user uuid,p_series uuid,p_episode int,p_retry_token uuid,p_token uuid,p_pay boolean,p_hold int
) returns jsonb language plpgsql security definer set search_path = public as $$
declare r story_writer_runs%rowtype; answer jsonb;
begin
  perform 1 from story_series where id=p_series and user_id=p_user for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  select * into r from story_writer_runs where series_id=p_series and episode=p_episode and user_id=p_user for update;
  if not found or r.state<>'uncertain' or r.paid_with_credits or r.lease_until is not null
    or r.token is distinct from p_retry_token or p_token is null or p_token=p_retry_token then
    return jsonb_build_object('status','retry_invalid');
  end if;
  begin
    delete from story_writer_runs where series_id=p_series and episode=p_episode and user_id=p_user;
    answer:=story_writer_claim(p_user,p_series,p_episode,p_token,p_pay,p_hold,null,null);
    if answer->>'status' is distinct from 'write' then
      raise exception using errcode='SW001', message='Confirmed retry was not claimed';
    end if;
  exception when sqlstate 'SW001' then
    return answer;
  end;
  return answer;
end $$;

-- Keep the completed provider result BEFORE trying to save the story.
-- Retrying this same write cannot invoke the paid provider again.
create or replace function public.story_writer_stage(p_user uuid,p_series uuid,p_episode int,p_token uuid,p_result jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare accepted uuid;
begin
  if jsonb_typeof(p_result) is distinct from 'object' or jsonb_typeof(p_result->'args') is distinct from 'object' then return false; end if;
  update story_writer_runs set state='ready',result=p_result
    where series_id=p_series and episode=p_episode and user_id=p_user and token=p_token
      and lease_until>now() and state in ('writing','ready') returning token into accepted;
  return accepted is not null;
end $$;

-- Ordinary failures release the full hold. Keep a successfully generated draft for a save-only retry.
-- Unexpected personal-key outcomes stay uncertain rather than automatically charging again.
create or replace function public.story_writer_abort(p_user uuid,p_series uuid,p_episode int,p_token uuid,p_uncertain boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r story_writer_runs%rowtype;
begin
  select * into r from story_writer_runs where series_id=p_series and episode=p_episode and user_id=p_user and token=p_token for update;
  if not found then return; end if;
  if r.paid_with_credits then perform credits_release(r.token, 'Story writer did not save'); end if;
  if r.state='ready' then
    update story_writer_runs set lease_until=null where series_id=p_series and episode=p_episode;
  elsif p_uncertain and not r.paid_with_credits then
    update story_writer_runs set state='uncertain',lease_until=null where series_id=p_series and episode=p_episode;
  else
    delete from story_writer_runs where series_id=p_series and episode=p_episode;
  end if;
end $$;

-- Save the story AND settle the hold in one transaction. The caller supplies normalized rows only.
-- If either operation fails, neither commits; the staged result remains available for a save-only retry.
create or replace function public.story_writer_finish(
 p_user uuid,p_series uuid,p_episode int,p_token uuid,p_data jsonb,p_charge int,p_kie numeric
) returns boolean language plpgsql security definer set search_path = public as $$
declare s story_series%rowtype; r story_writer_runs%rowtype; expected int; got int; ch jsonb; first_draft_eps jsonb;
begin
  select * into s from story_series where id=p_series and user_id=p_user for update;
  if not found then return false; end if;
  select * into r from story_writer_runs where series_id=p_series and episode=p_episode and user_id=p_user and token=p_token for update;
  if not found or r.state<>'ready' or r.lease_until is null or r.lease_until<=now() or r.source_updated_at<>s.updated_at then return false; end if;
  if p_episode=0 then
    if s.status<>'brief' or jsonb_typeof(p_data->'episodes') is distinct from 'array' or jsonb_typeof(p_data->'cast_list') is distinct from 'array' then return false; end if;
    expected := case when coalesce(s.choices->>'eps','') ~ '^[0-9]{1,3}$' then greatest(3,least(30,coalesce(nullif((s.choices->>'eps')::int,0),8))) else 8 end;
    if jsonb_array_length(p_data->'episodes')<>expected or jsonb_array_length(p_data->'cast_list')=0 or coalesce(p_data->>'title','')='' then return false; end if;
    if exists(select 1 from jsonb_array_elements(p_data->'episodes') with ordinality as e(x,n)
      where x->>'n' is distinct from n::text or coalesce(x->>'title','')='' or coalesce(x->>'hook','')='' or coalesce(x->>'cliffhanger','')='') then return false; end if;
    update story_series set status='written',title=p_data->>'title',logline=p_data->>'logline',
      story=p_data->>'story',cast_list=p_data->'cast_list',episodes=p_data->'episodes',updated_at=now()
      where id=p_series and user_id=p_user and status='brief';
    if not found then return false; end if;
  else
    if s.status<>'written' or jsonb_typeof(p_data) is distinct from 'array' or
       not exists(select 1 from jsonb_array_elements(s.episodes) e where e->>'n'=p_episode::text) or
       exists(select 1 from story_scenes where series_id=p_series and user_id=p_user and episode=p_episode) then return false; end if;
    expected := case when coalesce(s.choices->>'len','') ~* 'under' then 5 when coalesce(s.choices->>'len','') ~* '3 to 10' then 12 else 8 end;
    if jsonb_array_length(p_data)<>expected or exists(select 1 from jsonb_array_elements(p_data) with ordinality as e(x,n)
      where x->>'n' is distinct from n::text or coalesce(x->>'picture_prompt','')='' or coalesce(x->>'film_prompt','')='') then return false; end if;
    insert into story_scenes(series_id,user_id,episode,n,place,who,line,action,picture_prompt,film_prompt,updated_at)
      select p_series,p_user,p_episode,n,place,who,line,action,picture_prompt,film_prompt,now()
      from jsonb_to_recordset(p_data) as x(n int,place text,who text,line text,action text,picture_prompt text,film_prompt text);
    get diagnostics got = row_count;
    if got<>expected then raise exception 'Incomplete storyboard'; end if;
  end if;
  -- Keep the review notice in the same transaction without overwriting concurrent member choices.
  if jsonb_typeof(r.result->'reviewed') = 'boolean' then
    ch:=coalesce(s.choices,'{}'::jsonb);
    if p_episode=0 then
      ch:=jsonb_set(jsonb_set(ch,'{first_draft}',to_jsonb(not (r.result->>'reviewed')::boolean)), '{first_draft_eps}', '[]'::jsonb);
    else
      select coalesce(jsonb_agg(e),'[]'::jsonb) into first_draft_eps
      from jsonb_array_elements(case when jsonb_typeof(ch->'first_draft_eps')='array' then ch->'first_draft_eps' else '[]'::jsonb end) e
      where e<>to_jsonb(p_episode);
      if not (r.result->>'reviewed')::boolean then first_draft_eps:=first_draft_eps||jsonb_build_array(p_episode); end if;
      ch:=jsonb_set(ch,'{first_draft_eps}',first_draft_eps);
    end if;
    update story_series set choices=ch where id=p_series and user_id=p_user;
  end if;
  if r.paid_with_credits then
    if p_charge is null or p_charge<0 or not exists(select 1 from credit_ledger where job_id=p_token and user_id=p_user and kind='hold')
      or exists(select 1 from credit_ledger where job_id=p_token and kind in ('settle','release')) then raise exception 'Writer hold unavailable'; end if;
    perform credits_settle(p_token,p_charge,p_kie);
  end if;
  delete from story_writer_runs where series_id=p_series and episode=p_episode;
  return true;
end $$;

-- Reconcile interrupted runs without starting paid work. Ready results survive; the full
-- wallet hold comes back. Personal-key outcomes that cannot be established remain blocked.
create or replace function public.story_writer_reap(p_user uuid default null)
returns int language plpgsql security definer set search_path=public as $$
declare r story_writer_runs%rowtype; total int:=0;
begin
  for r in select * from story_writer_runs where lease_until<=now() and (p_user is null or user_id=p_user)
    order by lease_until limit 100 for update skip locked loop
    if r.paid_with_credits then perform credits_release(r.token,'Interrupted Story Writer job'); end if;
    if r.state='ready' then
      update story_writer_runs set lease_until=null where series_id=r.series_id and episode=r.episode;
    elsif r.paid_with_credits then
      delete from story_writer_runs where series_id=r.series_id and episode=r.episode;
    else
      update story_writer_runs set state='uncertain',lease_until=null where series_id=r.series_id and episode=r.episode;
    end if;
    total:=total+1;
  end loop;
  delete from story_writer_pass_uses where expires_at<=now();
  return total;
end $$;
create index if not exists story_writer_run_expiry on public.story_writer_runs(lease_until) where lease_until is not null;

-- Only Dream Cast's server may claim, stage, settle, or consume a continuation pass.
revoke all on function public.story_writer_on_delete(),public.story_writer_claim(uuid,uuid,int,uuid,boolean,int,text,timestamptz),
 public.story_writer_confirm_retry(uuid,uuid,int,uuid,uuid,boolean,int),
 public.story_writer_stage(uuid,uuid,int,uuid,jsonb),public.story_writer_abort(uuid,uuid,int,uuid,boolean),
 public.story_writer_finish(uuid,uuid,int,uuid,jsonb,int,numeric), public.story_writer_reap(uuid) from public,anon,authenticated;
grant execute on function public.story_writer_claim(uuid,uuid,int,uuid,boolean,int,text,timestamptz),
 public.story_writer_confirm_retry(uuid,uuid,int,uuid,uuid,boolean,int),
 public.story_writer_stage(uuid,uuid,int,uuid,jsonb),public.story_writer_abort(uuid,uuid,int,uuid,boolean),
 public.story_writer_finish(uuid,uuid,int,uuid,jsonb,int,numeric), public.story_writer_reap(uuid) to service_role;
-- Supabase projects with pg_cron automatically return expired holds even if a member never returns.
-- Without pg_cron, the member's next Story Writer status check performs reconciliation.
do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('dreamcast-story-writer-reap','*/5 * * * *','select public.story_writer_reap(null)');
  end if;
end $$;
commit;
