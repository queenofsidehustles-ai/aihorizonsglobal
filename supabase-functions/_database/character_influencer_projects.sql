-- Phase 5. Preview-only speaking activity orchestrator; no change to native Tap & Go.
begin;
create table if not exists public.dc_influencer_projects(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 character_id uuid not null,activity text not null check(activity in ('world-today-s-lesson','world-mic-check','world-content-before-coffee','world-between-takes','world-the-question-box','world-hello-new-year','world-filming-day','world-fridge-confessions','world-poolside-office','world-sunday-sanctuary','world-slow-start','world-the-evening-wind-down','world-effortlessly-expensive')),
 slot text not null,location_version uuid not null,location_path text not null,sheet_path text not null,face_path text,
 script text not null check(char_length(script) between 3 and 1200),outfit text not null check(char_length(outfit)<=160),
 voice jsonb not null,voice_id uuid unique,
 state text not null default 'quoted' check(state in ('quoted','starting','working','uncertain','portrait_ready','linked','complete','failed','cancelled')),
 payment text not null check(payment in ('credits','key')),key_hash text not null,estimate int not null,cap int not null,markup numeric not null,
 quote_until timestamptz not null default now()+interval '10 minutes',started_at timestamptz,created_at timestamptz not null default clock_timestamp(),
 provider_task text unique,result_ready boolean not null default false,used_kie numeric,charged int
);
create unique index if not exists dc_influencer_active on public.dc_influencer_projects(character_id) where state not in ('complete','failed','cancelled');
create index if not exists dc_influencer_location_history on public.dc_influencer_projects(location_version);
alter table public.dc_influencer_projects enable row level security;
revoke all on public.dc_influencer_projects from public,anon,authenticated;
grant all on public.dc_influencer_projects to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('character-influencer-refs','character-influencer-refs',false,20971520,array['image/png','image/jpeg','image/webp']) on conflict(id) do nothing;
drop policy if exists dc_influencer_private on storage.objects;
create policy dc_influencer_private on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'character-influencer-refs') with check(bucket_id<>'character-influencer-refs');
-- Prevent browser-written output from masquerading as a completed portrait.
create or replace function public.dc_influencer_output_writable(b text,n text)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select 1 from public.dc_influencer_projects j where j.state not in ('complete','failed','cancelled') and b='scene-pictures' and n=j.user_id::text||'/shoot/'||j.id)
$$;
revoke all on function public.dc_influencer_output_writable(text,text) from public;
grant execute on function public.dc_influencer_output_writable(text,text) to anon,authenticated,service_role;
drop policy if exists dc_influencer_out_insert on storage.objects;
create policy dc_influencer_out_insert on storage.objects as restrictive for insert to anon,authenticated with check(public.dc_influencer_output_writable(bucket_id,name));
drop policy if exists dc_influencer_out_update on storage.objects;
create policy dc_influencer_out_update on storage.objects as restrictive for update to anon,authenticated using(public.dc_influencer_output_writable(bucket_id,name)) with check(public.dc_influencer_output_writable(bucket_id,name));
drop policy if exists dc_influencer_out_delete on storage.objects;
create policy dc_influencer_out_delete on storage.objects as restrictive for delete to anon,authenticated using(public.dc_influencer_output_writable(bucket_id,name));
create or replace function public.dc_influencer_image_exists(b text,n text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from storage.objects where bucket_id=b and name=n and metadata->>'mimetype' in ('image/png','image/jpeg','image/webp') and
 case when coalesce(metadata->>'size','') ~ '^[0-9]{1,10}$' then (metadata->>'size')::bigint between 1 and 20971520 else false end)
$$;
revoke all on function public.dc_influencer_image_exists(text,text) from public,anon,authenticated;
grant execute on function public.dc_influencer_image_exists(text,text) to service_role;
-- Explicit re-audition migration: keep every existing voice field other than the model.
create or replace function public.dc_influencer_update_voice(u uuid,c uuid,old_voice jsonb,accept boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ch public.characters; next_voice jsonb;
begin
 if accept is distinct from true or not public.dc_voice_access(u,c) then raise exception 'Explicit confirmation required';end if;
 select * into ch from public.characters where id=c and user_id=u for update;
 if old_voice is null or coalesce(old_voice->>'provider','google')<>'google' or coalesce(old_voice->>'model','') not in ('gemini-3.1-flash-tts-preview','gemini-2.5-flash-preview-tts') or coalesce(old_voice->>'voice','')='' then raise exception 'Choose a supported saved voice; no model substitution';end if;
 next_voice:=old_voice||jsonb_build_object('model','gemini-3.8-flash-tts');
 if ch.voice=next_voice then return ch.voice;end if;
 if ch.voice is distinct from old_voice then raise exception 'Voice changed; review again';end if;
 if exists(select 1 from public.dc_influencer_projects where character_id=c and state not in ('complete','failed','cancelled')) or exists(select 1 from public.dc_voice_runs where character_id=c and state not in ('done','failed','cancelled')) then raise exception 'Resume your existing project';end if;
 update public.characters set voice=next_voice where id=c and user_id=u;
 return next_voice;
end $$;
revoke all on function public.dc_influencer_update_voice(uuid,uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.dc_influencer_update_voice(uuid,uuid,jsonb,boolean) to service_role;
create or replace function public.dc_influencer_quote(u uuid,c uuid,m text,s text,v uuid,words text,wear text,pay text,h text,expected_voice jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare ch public.characters; ref jsonb; cfg record; k numeric; n int; r uuid;
begin
 if not public.dc_voice_access(u,c) then raise exception 'Influencer unavailable';end if;
 select * into ch from public.characters where id=c and user_id=u for update;
 if ch.voice is null or ch.voice is distinct from expected_voice then raise exception 'Voice changed; review again';end if;
 if coalesce(ch.voice->>'provider','google')='google' and ch.voice->>'model' is distinct from 'gemini-3.8-flash-tts' then raise exception 'Re-approve the saved Google voice';end if;
 if ch.sheet_path is null or ch.sheet_path not like u::text||'/%' or not public.dc_influencer_image_exists('character-sheets',ch.sheet_path) then raise exception 'Character sheet unavailable';end if;
 if ch.face_path is not null and (ch.face_path not like u::text||'/%' or not public.dc_influencer_image_exists('scene-pictures',ch.face_path)) then raise exception 'Character face unavailable';end if;
 ref:=public.dc_world_ready_resolve(u,c,s,v);
 if exists(select 1 from public.dc_influencer_projects where character_id=c and state not in ('complete','failed','cancelled')) or exists(select 1 from public.dc_voice_runs where character_id=c and state not in ('done','failed','cancelled')) then raise exception 'Resume your existing project';end if;
 if pay is null or pay not in ('credits','key') or (pay='credits' and coalesce(h,'')<>'') or (pay='key' and (coalesce(h,'') !~ '^[a-f0-9]{64}$' or public.credits_own_key_ok(u) is distinct from true)) then raise exception 'Payment unavailable';end if;
 select enabled,picture_markup into cfg from public.credit_settings where id=1;
 n:=4; k:=1;
 if pay='credits' then
  if not found or cfg.enabled is distinct from true or cfg.picture_markup is null then raise exception 'Credits unavailable';end if;
  k:=cfg.picture_markup;n:=greatest(1,ceil(4*0.5*k)::int);
 end if;
 insert into public.dc_influencer_projects(user_id,character_id,activity,slot,location_version,location_path,sheet_path,face_path,script,outfit,voice,payment,key_hash,estimate,cap,markup)
 values(u,c,m,s,v,ref->>'path',ch.sheet_path,ch.face_path,words,coalesce(wear,''),ch.voice,pay,coalesce(h,''),n,case when pay='credits' then greatest(n*2,n+4) else 0 end,k) returning id into r;
 return r;
end $$;
create or replace function public.dc_influencer_step(u uuid,r uuid,a text,p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.dc_influencer_projects; ch public.characters; ref jsonb; base text; album text; n int; k numeric; result jsonb:='{}'; vs text; prev public.dc_voice_runs; child uuid; words text; reuse boolean;
begin
 select * into j from public.dc_influencer_projects where id=r and user_id=u for update;
 if not found or not public.dc_voice_access(u,j.character_id) then raise exception 'Influencer unavailable';end if;
 base:=u::text||'/'||j.character_id||'/'||r;album:=u::text||'/shoot/'||r;
 if j.state='starting' and j.started_at<clock_timestamp()-interval '3 minutes' then update public.dc_influencer_projects set state='uncertain' where id=r;j.state:='uncertain';end if;
 if j.state='linked' then
   select state into vs from public.dc_voice_runs where id=j.voice_id and user_id=u and character_id=j.character_id;
   if vs='done' then update public.dc_influencer_projects set state='complete' where id=r;j.state:='complete';end if;
 end if;
 if a='claim' then
  if j.state='quoted' then
   if p->'accept' is distinct from 'true'::jsonb or p->>'quote_id' is distinct from r::text or j.quote_until<now() or coalesce(p->>'hash','') is distinct from j.key_hash then raise exception 'Confirm the current quote';end if;
   select * into ch from public.characters where id=j.character_id and user_id=u for update;
   if ch.sheet_path is distinct from j.sheet_path or ch.face_path is distinct from j.face_path or ch.voice is distinct from j.voice then raise exception 'Character or voice changed; get a new quote';end if;
   if exists(select 1 from public.dc_voice_runs where character_id=j.character_id and state not in ('done','failed','cancelled')) then raise exception 'Resume your existing project';end if;
   ref:=public.dc_world_ready_resolve(u,j.character_id,j.slot,j.location_version);
   if ref->>'path' is distinct from j.location_path or not public.dc_influencer_image_exists('character-influencer-refs',base||'/room') or not public.dc_influencer_image_exists('character-influencer-refs',base||'/sheet') or (j.face_path is not null and not public.dc_influencer_image_exists('character-influencer-refs',base||'/face')) then raise exception 'Approved sources unavailable';end if;
   if j.payment='key' and public.credits_own_key_ok(u) is distinct from true then raise exception 'Payment unavailable';end if;
   if j.payment='credits' then
    if not exists(select 1 from public.credit_settings where id=1 and enabled) then raise exception 'Credits unavailable';end if;
    if public.credits_hold(u,r,j.cap,'My World · talking portrait')<0 then raise exception 'Not enough credits';end if;
   end if;
   update public.dc_influencer_projects set state='starting',started_at=clock_timestamp() where id=r;result:=jsonb_build_object('claimed',true);
  else result:=jsonb_build_object('claimed',false);end if;
 elsif a='task' then
  if j.state in ('starting','uncertain') and p->>'task' ~ '^[A-Za-z0-9_-]{1,160}$' then update public.dc_influencer_projects set state='working',provider_task=p->>'task' where id=r;end if;
 elsif a='uncertain' then
  if j.state='starting' then update public.dc_influencer_projects set state='uncertain' where id=r;end if;
 elsif a='fail' then
  if j.state in ('starting','working','uncertain') and not j.result_ready then
   if j.payment='credits' then perform public.credits_release(r,'Talking portrait failed');end if;
   update public.dc_influencer_projects set state='failed' where id=r;
  end if;
 elsif a='result' then
  if j.state='working' and not j.result_ready then
   k:=(p->>'cost')::numeric;if k<0 or k>100000 then raise exception 'Invalid cost';end if;
   update public.dc_influencer_projects set result_ready=true,used_kie=k where id=r;
  end if;
 elsif a='publish' then
  if j.state='working' and j.result_ready then
   if not public.dc_influencer_image_exists('character-influencer-refs',base||'/result') or not public.dc_influencer_image_exists('scene-pictures',album) then raise exception 'Portrait not saved';end if;
   insert into public.shoot_list(id,user_id,character_id,title,scene,category,done,picture_path)
    values(r,u,j.character_id,'My World · talking portrait',j.activity||' · '||j.slot,'My World',true,album);
   n:=0;if j.payment='credits' then n:=public.credits_settle(r,case when j.used_kie is null then j.estimate else least(j.cap::numeric,ceil(j.used_kie*0.5*j.markup))::int end,j.used_kie);end if;
   update public.dc_influencer_projects set state='portrait_ready',charged=n where id=r;
  end if;
 elsif a='link' then
  if p->'accept' is distinct from 'true'::jsonb then raise exception 'Explicit confirmation required';end if;
  if j.state='portrait_ready' then
    if not public.dc_influencer_image_exists('character-influencer-refs',base||'/result') or not exists(select 1 from public.shoot_list where id=r and user_id=u and character_id=j.character_id and picture_path=album) then raise exception 'Portrait not saved';end if;
    -- Same exact script/voice and album portrait; the existing voice RPC locks the character.
    j.voice_id:=public.dc_voice_prepare(u,j.character_id,r,j.script,j.voice);
    update public.dc_influencer_projects set state='linked',voice_id=j.voice_id where id=r;
  elsif j.state<>'linked' then raise exception 'Approve the generated portrait first';end if;
 elsif a='retry_voice' then
  if p->'accept' is distinct from 'true'::jsonb then raise exception 'Explicit confirmation required';end if;
  if j.state<>'linked' or j.voice_id is null then raise exception 'Approve the generated portrait first';end if;
  -- Compare previous attempt ID under the project lock. A replay cannot create another run.
  if p->>'previous_voice_id' is not null and p->>'previous_voice_id'<>j.voice_id::text then
   if not exists(select 1 from public.dc_voice_runs where id::text=p->>'previous_voice_id' and user_id=u and character_id=j.character_id and portrait_id=r) then raise exception 'Voice unavailable';end if;
   return public.dc_influencer_step(u,r,'view','{}'::jsonb);
  end if;
  if p->>'previous_voice_id' is distinct from j.voice_id::text then raise exception 'Voice unavailable';end if;
  select * into prev from public.dc_voice_runs where id=j.voice_id and user_id=u and character_id=j.character_id and portrait_id=r for update;
  if not found or prev.state not in ('failed','cancelled') then raise exception 'Check progress; cannot abandon yet';end if;
  words:=btrim(coalesce(p->>'script',''));reuse:=p->'reuse_audio'='true'::jsonb;
  if char_length(words) not between 3 and 1200 then raise exception 'Review the script';end if;
  if not public.dc_influencer_image_exists('character-influencer-refs',base||'/result') or not exists(select 1 from public.shoot_list where id=r and user_id=u and character_id=j.character_id and picture_path=album) then raise exception 'Portrait not saved';end if;
  if reuse and (words is distinct from prev.script or prev.duration_ms is null or not exists(select 1 from storage.objects where bucket_id='character-voice-runs' and name=u::text||'/'||j.character_id||'/'||prev.id||'.wav' and metadata->>'mimetype'='audio/wav' and (metadata->>'size')::bigint between 48044 and 1440044)) then raise exception 'Recording unavailable; choose record again';end if;
  -- Preserve the original project voice and paid portrait. Do not call a provider or hold money here.
  perform 1 from public.characters where id=j.character_id and user_id=u for update;
  if not found or exists(select 1 from public.dc_voice_runs where character_id=j.character_id and state not in ('done','failed','cancelled')) then raise exception 'Resume your existing project';end if;
  insert into public.dc_voice_runs(user_id,character_id,portrait_id,portrait_path,voice,script,audio_retry_from)
   values(u,j.character_id,r,album,j.voice,words,case when reuse then prev.id else null end) returning id into child;
  update public.dc_influencer_projects set voice_id=child,script=words where id=r;
 elsif a='finish' then
  if p->'accept' is distinct from 'true'::jsonb then raise exception 'Explicit confirmation required';end if;
  if j.state='linked' and vs in ('done','failed','cancelled') then update public.dc_influencer_projects set state='complete' where id=r;
  elsif j.state<>'complete' then raise exception 'Check progress; cannot abandon yet';end if;
 elsif a='cancel' then
  if p->'accept' is distinct from 'true'::jsonb then raise exception 'Explicit confirmation required';end if;
  if j.state in ('quoted','portrait_ready') or (j.state='uncertain' and j.started_at<clock_timestamp()-interval '3 minutes' and not j.result_ready) then
   if j.state='uncertain' and j.payment='credits' then perform public.credits_release(r,'Member abandoned unconfirmed portrait');end if;
   update public.dc_influencer_projects set state='cancelled' where id=r;
  elsif j.state not in ('complete','failed','cancelled') then raise exception 'Check progress; cannot abandon yet';end if;
 elsif a<>'view' then raise exception 'Unknown action';end if;
 select * into j from public.dc_influencer_projects where id=r;
 if j.voice_id is not null then select state into vs from public.dc_voice_runs where id=j.voice_id and user_id=u and character_id=j.character_id;end if;
 return result||jsonb_build_object('id',j.id,'activity',j.activity,'scope_slot',j.slot,'location_version',j.location_version,'script',j.script,'outfit',j.outfit,'voice',j.voice,'voice_id',j.voice_id,'voice_state',vs,'state',j.state,'payment',j.payment,'estimate',j.estimate,'cap',j.cap,'quote_until',j.quote_until,'charged',j.charged,'can_cancel',j.state in ('quoted','portrait_ready') or (j.state='uncertain' and j.started_at<clock_timestamp()-interval '3 minutes' and not j.result_ready));
end $$;
revoke all on function public.dc_influencer_quote(uuid,uuid,text,text,uuid,text,text,text,text,jsonb),public.dc_influencer_step(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.dc_influencer_quote(uuid,uuid,text,text,uuid,text,text,text,text,jsonb),public.dc_influencer_step(uuid,uuid,text,jsonb) to service_role;
commit;
