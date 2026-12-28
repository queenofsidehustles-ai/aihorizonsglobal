-- Stage 4: isolated saved-voice talking-video pilot. Test project only.
begin;
create table if not exists public.dc_voice_runs(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 character_id uuid not null,portrait_id uuid not null,portrait_path text not null,voice jsonb not null,
 script text not null check(char_length(script) between 3 and 1200),
 state text not null default 'draft' check(state in ('draft','tts_starting','audio_ready','audio_approved','quoted','starting','working','uncertain','done','failed','cancelled')),
 duration_ms int check(duration_ms between 1000 and 30000),payment text,key_hash text,quote_id uuid,quote_until timestamptz,
 estimate int,cap int,markup numeric,provider_task text unique,result_ready boolean not null default false,used_kie numeric,charged int,
 started_at timestamptz,created_at timestamptz not null default clock_timestamp()
);
-- New retry attempts use distinct billing IDs. A non-null source is a server-authorized audio copy, never a paid TTS claim.
alter table public.dc_voice_runs add column if not exists audio_retry_from uuid;
create unique index if not exists dc_voice_active on public.dc_voice_runs(character_id) where state not in ('done','failed','cancelled');
alter table public.dc_voice_runs enable row level security;
revoke all on public.dc_voice_runs from public,anon,authenticated;
grant all on public.dc_voice_runs to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('character-voice-runs','character-voice-runs',false,1440044,array['audio/wav'])
 on conflict(id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('character-voice-portraits','character-voice-portraits',false,20971520,array['image/png','image/jpeg','image/webp']) on conflict(id) do nothing;
-- Restrictive policies enforce private server-only bytes even with broad existing Storage policies.
drop policy if exists dc_voice_private on storage.objects;
create policy dc_voice_private on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id not in ('character-voice-runs','character-voice-portraits')) with check(bucket_id not in ('character-voice-runs','character-voice-portraits'));

-- Block browser writes to the exact output paths of unfinished runs, even if
-- older bucket policies broadly grant owners write access. Completed album
-- pictures/videos retain ordinary Studio permissions.
create or replace function public.dc_voice_output_writable(b text,n text)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select 1 from public.dc_voice_runs r where r.state in ('draft','tts_starting','audio_ready','audio_approved','quoted','starting','working','uncertain') and
 ((b='my-videos' and n=r.user_id::text||'/clips/'||r.id||'.mp4') or (b='scene-pictures' and n=r.user_id::text||'/shoot/'||r.id)))
$$;
revoke all on function public.dc_voice_output_writable(text,text) from public;
grant execute on function public.dc_voice_output_writable(text,text) to anon,authenticated,service_role;
drop policy if exists dc_voice_output_insert on storage.objects;
create policy dc_voice_output_insert on storage.objects as restrictive for insert to anon,authenticated with check(public.dc_voice_output_writable(bucket_id,name));
drop policy if exists dc_voice_output_update on storage.objects;
create policy dc_voice_output_update on storage.objects as restrictive for update to anon,authenticated using(public.dc_voice_output_writable(bucket_id,name)) with check(public.dc_voice_output_writable(bucket_id,name));
drop policy if exists dc_voice_output_delete on storage.objects;
create policy dc_voice_output_delete on storage.objects as restrictive for delete to anon,authenticated using(public.dc_voice_output_writable(bucket_id,name));

create or replace function public.dc_voice_access(u uuid,c uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.dc_world_preview_members where user_id=u)
 and exists(select 1 from public.characters where id=c and user_id=u and coalesce(lock,'') !~* 'animated cartoon|cartoon (girl|boy)' and coalesce(voice->>'age','Adult')<>'Kid')
$$;
create or replace function public.dc_voice_prepare(u uuid,c uuid,p uuid,s text,v jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare x public.characters; sh public.shoot_list; r uuid;
begin
 if not public.dc_voice_access(u,c) then raise exception 'Voice unavailable'; end if;
 select * into x from public.characters where id=c and user_id=u for update;
 if x.voice is null or x.voice is distinct from v then raise exception 'Voice changed; review again'; end if;
 select * into sh from public.shoot_list where id=p and user_id=u and character_id=c;
 if not found or sh.picture_path is null or sh.picture_path not like u::text||'/%' then raise exception 'Choose an approved picture'; end if;
 if not exists(select 1 from storage.objects where bucket_id='scene-pictures' and name=sh.picture_path) then raise exception 'Choose an approved picture'; end if;
 if exists(select 1 from public.dc_voice_runs where character_id=c and state not in ('done','failed','cancelled')) then raise exception 'Resume your existing project'; end if;
 insert into public.dc_voice_runs(user_id,character_id,portrait_id,portrait_path,voice,script) values(u,c,p,sh.picture_path,v,s) returning id into r;
 return r;
end $$;
-- All state mutations are serialized; the caller is the authenticated edge only.
create or replace function public.dc_voice_step(u uuid,r uuid,a text,p jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.dc_voice_runs; result jsonb:='{}'; audio text; vid text; cover text; cfg record; n int; k numeric; pay text; h text;
begin
 select * into j from public.dc_voice_runs where id=r and user_id=u for update;
 if not found or not public.dc_voice_access(u,j.character_id) then raise exception 'Voice unavailable'; end if;
 audio:=u::text||'/'||j.character_id||'/'||r||'.wav';
 vid:=u::text||'/clips/'||r||'.mp4'; cover:=u::text||'/shoot/'||r;
 if j.state='starting' and j.started_at<clock_timestamp()-interval '3 minutes' then
   update public.dc_voice_runs set state='uncertain' where id=r; j.state:='uncertain';
 end if;
 if a='tts_claim' then
   if j.state='draft' and j.audio_retry_from is null and p->'accept'='true'::jsonb and exists(select 1 from storage.objects where bucket_id='character-voice-portraits' and name=u::text||'/'||j.character_id||'/'||r) then
     update public.dc_voice_runs set state='tts_starting',started_at=clock_timestamp() where id=r;
     result:=jsonb_build_object('claimed',true,'voice',j.voice,'script',j.script);
   else result:=jsonb_build_object('claimed',false); end if;
 elsif a='audio_saved' then
   if j.state='tts_starting' then
     n:=(p->>'duration_ms')::int;
     if n is null or n not between 1000 and 30000 or not exists(select 1 from storage.objects where bucket_id='character-voice-runs' and name=audio and metadata->>'mimetype'='audio/wav' and (metadata->>'size')::bigint between 48044 and 1440044) then raise exception 'Audio not saved'; end if;
     update public.dc_voice_runs set state='audio_ready',duration_ms=n where id=r;
   end if;
 elsif a='reuse_audio' then
   if j.state='draft' and j.audio_retry_from is not null then
     select duration_ms into n from public.dc_voice_runs old where old.id=j.audio_retry_from and old.user_id=u and old.character_id=j.character_id
       and old.portrait_id=j.portrait_id and old.voice=j.voice and old.script=j.script and old.state in ('failed','cancelled');
     if n is null or n not between 1000 and 30000 or not exists(select 1 from storage.objects where bucket_id='character-voice-runs' and name=audio and metadata->>'mimetype'='audio/wav' and (metadata->>'size')::bigint between 48044 and 1440044)
       or not exists(select 1 from storage.objects where bucket_id='character-voice-portraits' and name=u::text||'/'||j.character_id||'/'||r) then raise exception 'Audio not saved';end if;
     update public.dc_voice_runs set state='audio_ready',duration_ms=n where id=r;
   end if;
 elsif a='approve' then
   if j.state='audio_ready' and p->'accept'='true'::jsonb then update public.dc_voice_runs set state='audio_approved' where id=r;
   elsif j.state not in ('audio_approved','quoted') then raise exception 'Listen and approve audio first'; end if;
 elsif a='quote' then
   if j.state not in ('audio_approved','quoted') then raise exception 'Listen and approve audio first'; end if;
   pay:=p->>'payment'; h:=coalesce(p->>'hash','');
   if pay is null or pay not in ('credits','key') or (pay='credits' and h<>'') or (pay='key' and (h !~ '^[a-f0-9]{64}$' or public.credits_own_key_ok(u) is distinct from true)) then raise exception 'Payment unavailable'; end if;
   select enabled,video_markup into cfg from public.credit_settings where id=1;
   n:=ceil(j.duration_ms*12.0/1000);
   if pay='credits' then
     if not found or cfg.enabled is distinct from true or cfg.video_markup is null then raise exception 'Credits unavailable'; end if;
     k:=cfg.video_markup; n:=ceil(n*0.5*k)::int;
   else k:=1; end if;
   update public.dc_voice_runs set state='quoted',payment=pay,key_hash=h,markup=k,estimate=n,cap=case when pay='credits' then greatest(n*2,n+4) else 0 end,quote_id=gen_random_uuid(),quote_until=now()+interval '10 minutes' where id=r;
 elsif a='film_claim' then
   if j.state='quoted' then
     if p->'accept' is distinct from 'true'::jsonb or p->>'quote_id' is distinct from j.quote_id::text or j.quote_until<now() or coalesce(p->>'hash','') is distinct from j.key_hash then raise exception 'Confirm the current quote'; end if;
     if not exists(select 1 from public.shoot_list where id=j.portrait_id and user_id=u and character_id=j.character_id and picture_path=j.portrait_path)
       or not exists(select 1 from storage.objects where bucket_id='scene-pictures' and name=j.portrait_path)
       or not exists(select 1 from storage.objects where bucket_id='character-voice-runs' and name=audio)
       or not exists(select 1 from storage.objects where bucket_id='character-voice-portraits' and name=u::text||'/'||j.character_id||'/'||r) then raise exception 'Approved sources unavailable'; end if;
     if j.payment='key' and public.credits_own_key_ok(u) is distinct from true then raise exception 'Payment unavailable'; end if;
     if j.payment='credits' then
       if not exists(select 1 from public.credit_settings where id=1 and enabled) then raise exception 'Credits unavailable'; end if;
       if public.credits_hold(u,r,j.cap,'My Voice · talking video')<0 then raise exception 'Not enough credits'; end if;
     end if;
     update public.dc_voice_runs set state='starting',started_at=clock_timestamp() where id=r;
     result:=jsonb_build_object('claimed',true);
   else result:=jsonb_build_object('claimed',false); end if;
 elsif a='task' then
   if j.state in ('starting','uncertain') and p->>'task' ~ '^[A-Za-z0-9_-]{1,160}$' then update public.dc_voice_runs set state='working',provider_task=p->>'task' where id=r; end if;
 elsif a='uncertain' then
   if j.state='starting' then update public.dc_voice_runs set state='uncertain' where id=r; end if;
 elsif a='fail' then
   if j.state in ('starting','working') and not j.result_ready then
     if j.payment='credits' then perform public.credits_release(r,'My Voice filming failed'); end if;
     update public.dc_voice_runs set state='failed' where id=r;
   end if;
 elsif a='result' then
   if j.state='working' and not j.result_ready then
     k:=(p->>'cost')::numeric;
     if k<0 or k>100000 then raise exception 'Invalid cost'; end if;
     update public.dc_voice_runs set result_ready=true,used_kie=k where id=r;
   end if;
 elsif a='publish' then
   if j.state='working' and j.result_ready then
     if not exists(select 1 from storage.objects where bucket_id='my-videos' and name=vid and metadata->>'mimetype'='video/mp4' and (metadata->>'size')::bigint between 16 and 104857600)
       or not exists(select 1 from storage.objects where bucket_id='scene-pictures' and name=cover and metadata->>'mimetype' in ('image/png','image/jpeg','image/webp') and (metadata->>'size')::bigint>0) then raise exception 'Video not saved'; end if;
     insert into public.shoot_list(id,user_id,character_id,title,scene,category,done,picture_path,video_path)
      values(r,u,j.character_id,'My Voice · talking video',left(j.script,300),'Podcast reel',true,cover,vid);
     n:=0;
     if j.payment='credits' then
       n:=public.credits_settle(r,case when j.used_kie is null then j.estimate else least(j.cap::numeric,ceil(j.used_kie*0.5*j.markup))::int end,j.used_kie);
     end if;
     update public.dc_voice_runs set state='done',charged=n where id=r;
   end if;
 elsif a='cancel' then
   if p->'accept' is distinct from 'true'::jsonb then raise exception 'Explicit confirmation required'; end if;
   if j.state in ('draft','audio_ready','audio_approved','quoted') or (j.state in ('tts_starting','uncertain') and j.started_at<clock_timestamp()-interval '3 minutes') then
     if j.state='uncertain' and j.payment='credits' then perform public.credits_release(r,'Member abandoned unconfirmed My Voice start'); end if;
     update public.dc_voice_runs set state='cancelled' where id=r;
   elsif j.state not in ('cancelled','failed','done') then raise exception 'Check progress; cannot abandon yet'; end if;
 elsif a<>'view' then raise exception 'Unknown action'; end if;
 select * into j from public.dc_voice_runs where id=r;
 return result||jsonb_build_object('id',j.id,'state',j.state,'script',j.script,'voice',j.voice,'portrait_id',j.portrait_id,'duration_ms',j.duration_ms,'payment',j.payment,'estimate',j.estimate,'cap',j.cap,'quote_id',j.quote_id,'quote_until',j.quote_until,'charged',j.charged,'can_cancel',j.state in ('draft','audio_ready','audio_approved','quoted') or (j.state in ('tts_starting','uncertain') and j.started_at<clock_timestamp()-interval '3 minutes'));
end $$;
revoke all on function public.dc_voice_access(uuid,uuid),public.dc_voice_prepare(uuid,uuid,uuid,text,jsonb),public.dc_voice_step(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.dc_voice_access(uuid,uuid),public.dc_voice_prepare(uuid,uuid,uuid,text,jsonb),public.dc_voice_step(uuid,uuid,text,jsonb) to service_role;
commit;
