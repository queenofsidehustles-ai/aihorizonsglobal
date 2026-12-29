-- Test-only: inline saved voice on an already saved picture.
-- Apply after character_voice_projects.sql, never on production in this preview.
begin;
alter table public.dc_voice_runs add column if not exists inline_mode boolean not null default false;
alter table public.dc_voice_runs add column if not exists motion text not null default '' check(char_length(motion)<=400);
alter table public.dc_voice_runs add column if not exists album_id uuid;
-- Reuse the existing access, owned-picture, voice snapshot and one-active-run checks.
-- Retry an interrupted, identical draft without making a second one.
create or replace function public.dc_voice_prepare_inline(u uuid,c uuid,p uuid,s text,v jsonb,m text)
returns uuid language plpgsql security definer set search_path='' as $$
declare r uuid; x public.dc_voice_runs;
begin
 if not public.dc_voice_access(u,c) or m is null or char_length(m)>400 or s is null or char_length(s) not between 3 and 1200 then raise exception 'Voice unavailable';end if;
 perform 1 from public.characters where id=c and user_id=u for update;
 select * into x from public.dc_voice_runs where user_id=u and character_id=c and state not in ('done','failed','cancelled') for update;
 if found then
  if x.inline_mode and x.state='draft' and x.audio_retry_from is null and x.portrait_id=p and x.script=s and x.voice=v and x.motion=m then return x.id;end if;
  raise exception 'Resume your existing project';
 end if;
 r:=public.dc_voice_prepare(u,c,p,s,v);
 update public.dc_voice_runs set inline_mode=true,motion=m where id=r;
 return r;
end $$;
-- A failed film can reuse the exact stored audio with a new, separately quoted job.
-- The old recording/image and billing record are never changed.
create or replace function public.dc_voice_retry_inline(u uuid,c uuid,old_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare old public.dc_voice_runs; x public.dc_voice_runs; r uuid;
begin
 if not public.dc_voice_access(u,c) then raise exception 'Voice unavailable';end if;
 perform 1 from public.characters where id=c and user_id=u for update;
 select * into old from public.dc_voice_runs where id=old_id and user_id=u and character_id=c and inline_mode and state in ('failed','cancelled') and duration_ms is not null;
 if not found then raise exception 'Audio not saved';end if;
 select * into x from public.dc_voice_runs where user_id=u and character_id=c and state not in ('done','failed','cancelled') for update;
 if found then
  if x.inline_mode and x.state='draft' and x.audio_retry_from=old_id then return x.id;end if;
  raise exception 'Resume your existing project';
 end if;
 r:=public.dc_voice_prepare(u,c,old.portrait_id,old.script,old.voice);
 if not exists(select 1 from public.dc_voice_runs where id=r and portrait_path=old.portrait_path) then raise exception 'Approved sources unavailable';end if;
 update public.dc_voice_runs set inline_mode=true,motion=old.motion,audio_retry_from=old_id where id=r;
 return r;
end $$;
revoke all on function public.dc_voice_prepare_inline(uuid,uuid,uuid,text,jsonb,text),public.dc_voice_retry_inline(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.dc_voice_prepare_inline(uuid,uuid,uuid,text,jsonb,text),public.dc_voice_retry_inline(uuid,uuid,uuid) to service_role;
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
 elsif a in ('quote','inline_quote') then
   if a='inline_quote' then
     if not j.inline_mode or j.state not in ('audio_ready','audio_approved','quoted') then raise exception 'Listen and approve audio first'; end if;
   elsif j.state not in ('audio_approved','quoted') then raise exception 'Listen and approve audio first'; end if;
   pay:=p->>'payment'; h:=coalesce(p->>'hash','');
   if pay is null or pay not in ('credits','key') or (pay='credits' and h<>'') or (pay='key' and (h !~ '^[a-f0-9]{64}$' or public.credits_own_key_ok(u) is distinct from true)) then raise exception 'Payment unavailable'; end if;
   select enabled,video_markup into cfg from public.credit_settings where id=1;
   n:=ceil(j.duration_ms*12.0/1000);
   if pay='credits' then
     if not found or cfg.enabled is distinct from true or cfg.video_markup is null then raise exception 'Credits unavailable'; end if;
     k:=cfg.video_markup; n:=ceil(n*0.5*k)::int;
   else k:=1; end if;
   update public.dc_voice_runs set state=case when a='inline_quote' and j.state='audio_ready' then 'audio_ready' else 'quoted' end,payment=pay,key_hash=h,markup=k,estimate=n,cap=case when pay='credits' then greatest(n*2,n+4) else 0 end,quote_id=gen_random_uuid(),quote_until=now()+interval '10 minutes' where id=r;
 elsif a in ('film_claim','inline_film_claim') then
   if a='inline_film_claim' and not j.inline_mode then raise exception 'Confirm the current quote';end if;
   if j.state='quoted' or (a='inline_film_claim' and j.inline_mode and j.state='audio_ready') then
     if p->'accept' is distinct from 'true'::jsonb or j.quote_id is null or j.quote_until is null or p->>'quote_id' is distinct from j.quote_id::text or j.quote_until<now() or coalesce(p->>'hash','') is distinct from j.key_hash then raise exception 'Confirm the current quote'; end if;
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
     -- Keep the first inline video on the original picture, without overwriting
     -- an existing clip. A subsequent clip gets a separate album card.
     if j.inline_mode then
       update public.shoot_list set video_path=vid,done=true
        where id=j.portrait_id and user_id=u and character_id=j.character_id and picture_path=j.portrait_path and nullif(video_path,'') is null;
       if found then
         update public.dc_voice_runs set album_id=j.portrait_id where id=r;
       else
         insert into public.shoot_list(id,user_id,character_id,title,scene,category,done,picture_path,video_path)
         values(r,u,j.character_id,'My Voice · talking video',left(j.script,300),'Scene Builder',true,cover,vid);
         update public.dc_voice_runs set album_id=r where id=r;
       end if;
     else
       insert into public.shoot_list(id,user_id,character_id,title,scene,category,done,picture_path,video_path)
       values(r,u,j.character_id,'My Voice · talking video',left(j.script,300),'Podcast reel',true,cover,vid);
     end if;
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
 return result||jsonb_build_object('id',j.id,'state',j.state,'script',j.script,'voice',j.voice,'portrait_id',j.portrait_id,'duration_ms',j.duration_ms,'payment',j.payment,'estimate',j.estimate,'cap',j.cap,'quote_id',j.quote_id,'quote_until',j.quote_until,'charged',j.charged,'inline_mode',j.inline_mode,'motion',j.motion,'audio_retry_from',j.audio_retry_from,'album_id',j.album_id,'can_cancel',j.state in ('draft','audio_ready','audio_approved','quoted') or (j.state in ('tts_starting','uncertain') and j.started_at<clock_timestamp()-interval '3 minutes'));
end $$;

-- The preview only offers the two-tap flow after this migration is installed.
create or replace function public.dc_voice_inline_schema()
returns boolean language sql stable set search_path='' as $$select exists(select 1 from pg_catalog.pg_proc p where p.oid='public.dc_voice_step(uuid,uuid,text,jsonb)'::regprocedure and position('inline_film_claim' in pg_catalog.pg_get_functiondef(p.oid))>0)$$;
revoke all on function public.dc_voice_inline_schema() from public,anon,authenticated;
grant execute on function public.dc_voice_inline_schema() to service_role;
revoke all on function public.dc_voice_step(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.dc_voice_step(uuid,uuid,text,jsonb) to service_role;
commit;
