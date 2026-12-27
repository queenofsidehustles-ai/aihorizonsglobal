-- Stage 2: paid generation jobs, separate from Story Room. TEST ONLY.
-- Apply after character_worlds.sql and the reviewed dream_credits.sql.
-- RPCs are service-only; caller identity comes from the authenticated edge function.
begin;
create table if not exists public.dc_wg_batches (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 character_id uuid not null, world_revision bigint not null, design jsonb not null,
 engine text not null check(engine in ('budget','gpt')), payment text not null check(payment in ('credits','key')),
 key_hash text not null, markup numeric not null, estimate int not null, cap int not null,
 state text not null default 'quoted' check(state in ('quoted','active','cancelled','complete')),
 expires_at timestamptz not null default now()+interval '10 minutes', created_at timestamptz not null default clock_timestamp()
);
create table if not exists public.dc_wg_steps (
 id uuid primary key default gen_random_uuid(), batch_id uuid not null references public.dc_wg_batches(id) on delete cascade,
 slot text not null, position int not null, depends_slot text, initial_ref uuid, ref_version uuid,
 status text not null default 'queued' check(status in ('queued','starting','working','uncertain','saved','failed','cancelled','abandoned')),
 provider_task text unique, started_at timestamptz, result_ready boolean not null default false, used_kie numeric, charged int, saved_path text, note text,
 unique(batch_id,slot), unique(batch_id,position)
);
create index if not exists dc_wg_batches_member on public.dc_wg_batches(user_id,character_id,created_at desc);
create unique index if not exists dc_wg_active_batch on public.dc_wg_batches(character_id) where state='active';
alter table public.dc_wg_batches enable row level security;
alter table public.dc_wg_steps enable row level security;
revoke all on public.dc_wg_batches,public.dc_wg_steps from public,anon,authenticated;
grant all on public.dc_wg_batches,public.dc_wg_steps to service_role;

create or replace function public.dc_wg_access(p_user uuid,p_character uuid)
returns boolean language sql stable security definer set search_path=''
as $$select exists(select 1 from public.dc_world_preview_members where user_id=p_user)
 and exists(select 1 from public.characters c where c.id=p_character and c.user_id=p_user)
 and exists(select 1 from public.dc_worlds w where w.character_id=p_character and w.user_id=p_user)$$;

-- Only safe member-visible fields. In particular no provider task ID, key hash,
-- prompt, path, secret or provider output URL is returned to a browser.
create or replace function public.dc_wg_view(p_user uuid,p_batch uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare b public.dc_wg_batches; items jsonb; n int;
begin
 select * into b from public.dc_wg_batches where id=p_batch and user_id=p_user for update;
 if not found or not public.dc_wg_access(p_user,b.character_id) then raise exception 'World build unavailable'; end if;
 -- Recover a dropped start response conservatively. Never re-submit it.
 update public.dc_wg_steps set status='uncertain',note='Start was not confirmed. Review before trying again.'
  where batch_id=b.id and status='starting' and started_at<clock_timestamp()-interval '3 minutes';
 if b.state='active' and b.expires_at<now() then
   update public.dc_wg_batches set state='cancelled' where id=b.id and state='active';
   update public.dc_wg_steps set status='cancelled' where batch_id=b.id and status='queued';
 end if;
 select state into b.state from public.dc_wg_batches where id=b.id;
 select count(*),coalesce(jsonb_agg(jsonb_build_object('id',id,'slot',slot,'status',status,'depends_on',depends_slot,'note',note,'charged',charged,'can_abandon',not result_ready and (status='uncertain' or (status='working' and started_at<now()-interval '1 hour'))) order by position),'[]'::jsonb)
 into n,items from public.dc_wg_steps where batch_id=b.id;
 if b.state='active' and not exists(select 1 from public.dc_wg_steps where batch_id=b.id and status in ('queued','starting','working','uncertain')) then
   update public.dc_wg_batches set state='complete' where id=b.id and state='active'; b.state:='complete';
 end if;
 return jsonb_build_object('id',b.id,'character_id',b.character_id,'state',b.state,'payment',b.payment,'engine',b.engine,
   'count',n,'estimated_each',b.estimate,'maximum_each',b.cap,'estimated_total',n*b.estimate,'maximum_total',n*b.cap,
   'expires_at',b.expires_at,'steps',items);
end $$;

create or replace function public.dc_wg_quote(p_user uuid,p_character uuid,p_engine text,p_payment text,p_key_hash text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare w public.dc_worlds; b public.dc_wg_batches; s public.dc_world_slots; cfg record; est int; cap_ int;
  kie int; markup_ numeric; anchor text; dep text; ref uuid; i int:=0; k text;
  ord text[]:=array['exterior','living_room','backyard','pool','bedroom','closet','kitchen','bathroom','podcast_room','car'];
begin
 if not public.dc_wg_access(p_user,p_character) then raise exception 'World build unavailable'; end if;
 if p_engine is null or p_engine not in ('budget','gpt') or p_payment is null or p_payment not in ('credits','key') then raise exception 'Choose payment and picture quality'; end if;
 if p_payment='key' and (coalesce(p_key_hash,'') !~ '^[0-9a-f]{64}$' or public.credits_own_key_ok(p_user) is distinct from true) then raise exception 'Personal key unavailable'; end if;
 if p_payment='credits' and coalesce(p_key_hash,'')<>'' then raise exception 'Invalid payment'; end if;
 perform 1 from public.characters where id=p_character and user_id=p_user for update;
 select * into w from public.dc_worlds where character_id=p_character and user_id=p_user for update;
 if not found then raise exception 'World build unavailable'; end if;
 -- Expired queues contain no pre-held credits. In-flight work remains recoverable.
 update public.dc_wg_batches set state='cancelled' where character_id=p_character and state='active' and expires_at<now();
 update public.dc_wg_steps set status='cancelled' where batch_id in (select id from public.dc_wg_batches where character_id=p_character and state='cancelled') and status='queued';
 if exists(select 1 from public.dc_wg_batches q join public.dc_wg_steps j on j.batch_id=q.id
  where q.character_id=p_character and (q.state='active' or j.status in ('starting','working','uncertain'))) then
   raise exception 'Resume the existing build first';
 end if;
 -- The new quote supersedes any earlier unconfirmed quote. No charge was held.
 update public.dc_wg_batches set state='cancelled' where character_id=p_character and state='quoted';
 update public.dc_wg_steps set status='cancelled' where batch_id in (select id from public.dc_wg_batches where character_id=p_character and state='cancelled') and status='queued';
 if exists(select 1 from public.dc_world_slots v where v.character_id=p_character and v.active and v.approved_version is null
  and (v.candidate_version is not null or exists(select 1 from public.dc_world_versions t where t.character_id=p_character and t.slot=v.slot and t.state='pending'))) then
   raise exception 'Review or recover existing pictures first';
 end if;
 kie:=case when p_engine='gpt' then 10 else 4 end;
 select enabled,picture_markup into cfg from public.credit_settings where id=1;
 if p_payment='credits' then
   if not found or not cfg.enabled or cfg.picture_markup is null then raise exception 'Credits unavailable'; end if;
   markup_:=cfg.picture_markup;
   est:=greatest(1,ceil(kie*0.5*markup_)::int);
   cap_:=greatest(est*2,est+4);
 else markup_:=1; est:=kie; cap_:=0; end if;
 insert into public.dc_wg_batches(user_id,character_id,world_revision,design,engine,payment,key_hash,markup,estimate,cap)
 values(p_user,p_character,w.revision,jsonb_build_object('lifestyle',w.lifestyle,'home_type',w.home_type,'aesthetic',w.aesthetic,'vehicle',w.vehicle,'details',w.details),
 p_engine,p_payment,coalesce(p_key_hash,''),markup_,est,cap_) returning * into b;
 -- An existing living room is the style anchor; otherwise use first selected interior.
 select slot into anchor from public.dc_world_slots where character_id=p_character and active and slot in ('living_room','bedroom','closet','kitchen','bathroom','podcast_room')
 order by case when slot='living_room' then 0 when approved_version is not null then 1 else 2 end,array_position(ord,slot) limit 1;
 -- Put the chosen interior anchor before its dependent rooms.
 if anchor is not null and anchor<>'living_room' then ord:=array['exterior','living_room','backyard','pool',anchor]||array_remove(array['bedroom','closet','kitchen','bathroom','podcast_room','car'],anchor); end if;
 foreach k in array ord loop
   select * into s from public.dc_world_slots where character_id=p_character and slot=k and active;
   if not found or s.approved_version is not null then continue; end if;
   if (select count(*) from public.dc_world_versions where character_id=p_character and slot=k and state<>'cancelled')>=20
      or (select count(*) from public.dc_world_versions where character_id=p_character and slot=k)>=60 then raise exception 'Location history is full'; end if;
   dep:=null;ref:=null;
   if k in ('living_room','bedroom','closet','kitchen','bathroom','podcast_room') and k is distinct from anchor then dep:=anchor;
   elsif k='backyard' and exists(select 1 from public.dc_world_slots where character_id=p_character and slot='exterior' and active) then dep:='exterior';
   elsif k='pool' then
     if exists(select 1 from public.dc_world_slots where character_id=p_character and slot='backyard' and active) then dep:='backyard';
     elsif exists(select 1 from public.dc_world_slots where character_id=p_character and slot='exterior' and active) then dep:='exterior'; end if;
   end if;
   if dep is not null then select approved_version into ref from public.dc_world_slots where character_id=p_character and slot=dep; end if;
   i:=i+1; insert into public.dc_wg_steps(batch_id,slot,position,depends_slot,initial_ref) values(b.id,k,i,dep,ref);
 end loop;
 if i=0 then raise exception 'All selected locations already have approved pictures'; end if;
 return public.dc_wg_view(p_user,b.id);
end $$;

create or replace function public.dc_wg_confirm(p_user uuid,p_batch uuid,p_key_hash text,p_accept boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare b public.dc_wg_batches; w public.dc_worlds; n int; bal int;
begin
 select * into b from public.dc_wg_batches where id=p_batch and user_id=p_user for update;
 if not found or not public.dc_wg_access(p_user,b.character_id) then raise exception 'World build unavailable'; end if;
 if p_accept is distinct from true or b.key_hash is distinct from p_key_hash then raise exception 'Confirm the quoted payment'; end if;
 if b.state='active' then return public.dc_wg_view(p_user,b.id); end if;
 if b.state<>'quoted' or b.expires_at<now() then raise exception 'Quote expired'; end if;
 select * into w from public.dc_worlds where character_id=b.character_id and user_id=p_user for update;
 if w.revision is distinct from b.world_revision then raise exception 'World changed; get a new quote'; end if;
 if exists(select 1 from public.dc_wg_batches q join public.dc_wg_steps j on j.batch_id=q.id where q.character_id=b.character_id and q.id<>b.id and (q.state='active' or j.status in ('starting','working','uncertain'))) then raise exception 'Resume the existing build first'; end if;
 if exists(select 1 from public.dc_wg_steps j left join public.dc_world_slots s on s.character_id=b.character_id and s.slot=j.slot
 where j.batch_id=b.id and (s.active is distinct from true or s.approved_version is not null or s.candidate_version is not null or exists(select 1 from public.dc_world_versions v where v.character_id=b.character_id and v.slot=j.slot and v.state='pending'))) then raise exception 'World changed; get a new quote'; end if;
 if b.payment='key' and public.credits_own_key_ok(p_user) is distinct from true then raise exception 'Personal key unavailable'; end if;
 if b.payment='credits' then
   if not exists(select 1 from public.credit_settings where id=1 and enabled) then raise exception 'Credits unavailable'; end if;
   select count(*) into n from public.dc_wg_steps where batch_id=b.id;
   select balance into bal from public.credit_wallets where user_id=p_user;
   if coalesce(bal,0)<n*b.cap then raise exception 'Not enough credits for quoted maximum'; end if;
 end if;
 update public.dc_wg_batches set state='active',expires_at=now()+interval '24 hours' where id=b.id;
 return public.dc_wg_view(p_user,b.id);
end $$;

-- One transition to starting per step, with atomic credit hold. No client task IDs.
-- Returns server-only claim data; the edge returns only dc_wg_view to the member.
create or replace function public.dc_wg_claim(p_user uuid,p_batch uuid,p_key_hash text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare b public.dc_wg_batches; j public.dc_wg_steps; s public.dc_world_slots; w public.dc_worlds; ref uuid; p text; expected uuid; held int;
begin
 select * into b from public.dc_wg_batches where id=p_batch and user_id=p_user for update;
 if not found or not public.dc_wg_access(p_user,b.character_id) then raise exception 'World build unavailable'; end if;
 if b.key_hash is distinct from p_key_hash then raise exception 'Use the quoted payment method'; end if;
 if b.state<>'active' then return jsonb_build_object('state',b.state); end if;
 if b.expires_at<now() then
   update public.dc_wg_batches set state='cancelled' where id=b.id;
   update public.dc_wg_steps set status='cancelled' where batch_id=b.id and status='queued';
   return jsonb_build_object('state','cancelled');
 end if;
 if exists(select 1 from public.dc_wg_steps where batch_id=b.id and status in ('starting','working','uncertain')) then return jsonb_build_object('state','in_progress'); end if;
 select * into w from public.dc_worlds where character_id=b.character_id and user_id=p_user for update;
 if w.revision is distinct from b.world_revision then raise exception 'World changed; cancel and get a new quote'; end if;
 if b.payment='key' and public.credits_own_key_ok(p_user) is distinct from true then raise exception 'Personal key unavailable'; end if;
 for j in select * from public.dc_wg_steps where batch_id=b.id and status='queued' order by position for update loop
   ref:=null;p:=null;expected:=null;
   select * into s from public.dc_world_slots where character_id=b.character_id and slot=j.slot for update;
   if not found or not s.active or s.approved_version is not null or s.candidate_version is not null or exists(select 1 from public.dc_world_versions where character_id=b.character_id and slot=j.slot and state='pending') then
      raise exception 'World changed; cancel and get a new quote';
   end if;
   if j.depends_slot is not null then
     select approved_version into ref from public.dc_world_slots where character_id=b.character_id and slot=j.depends_slot and active;
     if j.initial_ref is not null then expected:=j.initial_ref;
     else select id into expected from public.dc_wg_steps where batch_id=b.id and slot=j.depends_slot and status='saved'; end if;
     if ref is null or expected is null then continue; end if;
     if ref<>expected then raise exception 'Anchor changed; cancel and get a new quote'; end if;
     select picture_path into p from public.dc_world_versions where id=ref and character_id=b.character_id and user_id=p_user and slot=j.depends_slot and state='ready';
     if p is null then raise exception 'Approved anchor unavailable'; end if;
   end if;
   if b.payment='credits' then
      if not exists(select 1 from public.credit_settings where id=1 and enabled) then raise exception 'Credits unavailable'; end if;
      held:=public.credits_hold(p_user,j.id,b.cap,'My World · '||j.slot);
      if held<0 then raise exception 'Not enough credits; no picture started'; end if;
   end if;
   update public.dc_wg_steps set status='starting',started_at=clock_timestamp(),ref_version=ref where id=j.id;
   return jsonb_build_object('state','claimed','step',j.id,'slot',j.slot,'character_id',b.character_id,'engine',b.engine,'design',b.design,'reference_path',p,'reference_slot',j.depends_slot);
 end loop;
 return jsonb_build_object('state','review_anchors');
end $$;
create or replace function public.dc_wg_task(p_user uuid,p_step uuid,p_task text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare j public.dc_wg_steps; b public.dc_wg_batches;
begin
 select q.* into b from public.dc_wg_batches q join public.dc_wg_steps s on s.batch_id=q.id where s.id=p_step and q.user_id=p_user for update of q;
 if not found then raise exception 'World build unavailable'; end if;
 select * into j from public.dc_wg_steps where id=p_step for update;
 if j.provider_task=p_task and j.status in ('working','saved') then return true; end if;
 if j.status not in ('starting','uncertain') or j.provider_task is not null or coalesce(p_task,'') !~ '^[A-Za-z0-9_-]{1,160}$' then raise exception 'Unexpected provider task'; end if;
 update public.dc_wg_steps set status='working',provider_task=p_task,note=null where id=j.id;
 return true;
end $$;
create or replace function public.dc_wg_fail(p_user uuid,p_step uuid,p_uncertain boolean,p_known_failure boolean)
returns boolean language plpgsql security definer set search_path=''
as $$
declare j public.dc_wg_steps; b public.dc_wg_batches;
begin
 select q.* into b from public.dc_wg_batches q join public.dc_wg_steps s on s.batch_id=q.id where s.id=p_step and q.user_id=p_user for update of q;
 if not found then raise exception 'World build unavailable'; end if;
 select * into j from public.dc_wg_steps where id=p_step for update;
 if j.status in ('saved','failed','cancelled','abandoned') or j.result_ready then return false; end if;
 if p_uncertain then
   if j.status='starting' and j.provider_task is null then update public.dc_wg_steps set status='uncertain',note='Provider start uncertain. Do not retry automatically.' where id=j.id; end if;
   return true;
 end if;
 if p_known_failure is distinct from true or j.status not in ('starting','working') then raise exception 'Failure is not confirmed'; end if;
 if b.payment='credits' then perform public.credits_release(j.id,'My World picture failed; credits returned'); end if;
 update public.dc_wg_steps set status='failed',note='Picture failed; make a new quote if needed' where id=j.id;
 update public.dc_wg_batches set state='cancelled' where id=b.id;
 update public.dc_wg_steps set status='cancelled' where batch_id=b.id and status='queued';
 return true;
end $$;
-- Persist completed-provider metadata before any network download.
create or replace function public.dc_wg_result_ready(p_user uuid,p_step uuid,p_kie numeric)
returns boolean language plpgsql security definer set search_path=''
as $$
declare j public.dc_wg_steps; b public.dc_wg_batches;
begin
 select q.* into b from public.dc_wg_batches q join public.dc_wg_steps x on x.batch_id=q.id where x.id=p_step and q.user_id=p_user for update of q;
 if not found then raise exception 'World build unavailable'; end if;
 select * into j from public.dc_wg_steps where id=p_step for update;
 if j.status='saved' or (j.status='working' and j.result_ready) then return true; end if;
 if j.status<>'working' or j.provider_task is null then raise exception 'Picture not ready'; end if;
 if p_kie is not null and (p_kie<0 or p_kie>100000) then raise exception 'Invalid provider charge'; end if;
 update public.dc_wg_steps set result_ready=true,used_kie=p_kie where id=j.id;
 return true;
end $$;
-- Server uploads bytes first, WITHOUT upsert. Storage object must exist under the
-- exact reserved job ID. Candidate save and charge settle in one transaction.
create or replace function public.dc_wg_publish(p_user uuid,p_step uuid,p_mime text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare j public.dc_wg_steps; b public.dc_wg_batches; s public.dc_world_slots; ext text; p text; o jsonb; c int; rev bigint;
begin
 select q.* into b from public.dc_wg_batches q join public.dc_wg_steps x on x.batch_id=q.id where x.id=p_step and q.user_id=p_user for update of q;
 if not found then raise exception 'World build unavailable'; end if;
 select * into j from public.dc_wg_steps where id=p_step for update;
 if j.status='saved' then return true; end if;
 if j.status<>'working' or j.provider_task is null or not j.result_ready then raise exception 'Picture not ready'; end if;
 ext:=case p_mime when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' end;
 if ext is null then raise exception 'Picture not ready'; end if;
 p:=p_user::text||'/'||b.character_id::text||'/'||j.slot||'/'||j.id::text||'.'||ext;
 select metadata into o from storage.objects where bucket_id='character-worlds' and name=p;
 if not found or coalesce(o->>'mimetype','')<>p_mime or coalesce(o->>'size','') !~ '^[0-9]{1,10}$' then raise exception 'Picture not saved'; end if;
 if (o->>'size')::bigint not between 1 and 10485760 then raise exception 'Picture not saved'; end if;
 select revision into rev from public.dc_worlds where character_id=b.character_id and user_id=p_user;
 select * into s from public.dc_world_slots where character_id=b.character_id and slot=j.slot for update;
 if not found or rev is null then
   if b.payment='credits' then perform public.credits_release(j.id,'World removed before picture could be delivered'); end if;
   update public.dc_wg_steps set status='failed',note='World removed before delivery' where id=j.id;
   update public.dc_wg_batches set state='cancelled' where id=b.id;
   update public.dc_wg_steps set status='cancelled' where batch_id=b.id and status='queued';return false;
 end if;
 insert into public.dc_world_versions(id,character_id,slot,user_id,picture_path,mime,state) values(j.id,b.character_id,j.slot,p_user,p,p_mime,'ready');
 -- Even when a member edited the location while a paid job ran, retain the
 -- result in immutable history; never displace their newer approved/candidate.
 if rev=b.world_revision and s.active and s.approved_version is null and s.candidate_version is null then
   update public.dc_world_slots set candidate_version=j.id where character_id=b.character_id and slot=j.slot;
 end if;
 if b.payment='credits' then
   c:=public.credits_settle(j.id,case when j.used_kie is null then b.estimate when j.used_kie=0 then 0 else least(b.cap::numeric,ceil(j.used_kie*0.5*b.markup))::int end,j.used_kie);
 end if;
 update public.dc_wg_steps set status='saved',saved_path=p,charged=c,
   note=case when rev=b.world_revision and s.active and s.approved_version is null and s.candidate_version is null then 'Ready to review' else 'Saved in earlier pictures; current location kept' end where id=j.id;
 return true;
end $$;
create or replace function public.dc_wg_cancel(p_user uuid,p_batch uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare b public.dc_wg_batches;
begin
 select * into b from public.dc_wg_batches where id=p_batch and user_id=p_user for update;
 if not found or not public.dc_wg_access(p_user,b.character_id) then raise exception 'World build unavailable'; end if;
 if b.state in ('active','quoted') then update public.dc_wg_batches set state='cancelled' where id=b.id; end if;
 update public.dc_wg_steps set status='cancelled' where batch_id=b.id and status='queued';
 return public.dc_wg_view(p_user,b.id);
end $$;
-- Explicit human abandonment of an uncertain (or very old known) paid request.
-- No retry is dispatched here. New generation needs a brand-new quote.
create or replace function public.dc_wg_abandon(p_user uuid,p_batch uuid,p_step uuid,p_accept boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare b public.dc_wg_batches; j public.dc_wg_steps;
begin
 select * into b from public.dc_wg_batches where id=p_batch and user_id=p_user for update;
 if not found or not public.dc_wg_access(p_user,b.character_id) or p_accept is distinct from true then raise exception 'Explicit confirmation required'; end if;
 select * into j from public.dc_wg_steps where id=p_step and batch_id=b.id for update;
 if not found or j.result_ready or (j.status<>'uncertain' and not (j.status='working' and j.started_at<now()-interval '1 hour')) then raise exception 'Picture may still be running'; end if;
 if b.payment='credits' then perform public.credits_release(j.id,'Uncertain My World picture abandoned by member'); end if;
 update public.dc_wg_steps set status='abandoned',note='Member knowingly abandoned previous request' where id=j.id;
 update public.dc_wg_batches set state='cancelled' where id=b.id;
 update public.dc_wg_steps set status='cancelled' where batch_id=b.id and status='queued';
 return public.dc_wg_view(p_user,b.id);
end $$;

-- Character deletion must not strand a member's held credits. Existing output
-- bytes are no longer accessible after deletion; cleanup is separate.
create or replace function public.dc_wg_world_removed()
returns trigger language plpgsql security definer set search_path=''
as $$
declare b public.dc_wg_batches; j public.dc_wg_steps;
begin
 for b in select * from public.dc_wg_batches where character_id=old.character_id and user_id=old.user_id order by id for update loop
   for j in select * from public.dc_wg_steps where batch_id=b.id and status in ('starting','working','uncertain') for update loop
     if b.payment='credits' then perform public.credits_release(j.id,'Character world removed before delivery'); end if;
     update public.dc_wg_steps set status='abandoned',note='Character world removed before delivery' where id=j.id;
   end loop;
   update public.dc_wg_steps set status='cancelled' where batch_id=b.id and status='queued';
   update public.dc_wg_batches set state='cancelled' where id=b.id and state in ('quoted','active');
 end loop;
 return old;
end $$;
drop trigger if exists dc_wg_world_removed on public.dc_worlds;
create trigger dc_wg_world_removed before delete on public.dc_worlds for each row execute function public.dc_wg_world_removed();
revoke all on function public.dc_wg_world_removed() from public,anon,authenticated;
revoke all on function public.dc_wg_access(uuid,uuid), public.dc_wg_view(uuid,uuid), public.dc_wg_quote(uuid,uuid,text,text,text), public.dc_wg_confirm(uuid,uuid,text,boolean), public.dc_wg_claim(uuid,uuid,text), public.dc_wg_task(uuid,uuid,text), public.dc_wg_fail(uuid,uuid,boolean,boolean), public.dc_wg_result_ready(uuid,uuid,numeric), public.dc_wg_publish(uuid,uuid,text), public.dc_wg_cancel(uuid,uuid), public.dc_wg_abandon(uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.dc_wg_access(uuid,uuid), public.dc_wg_view(uuid,uuid), public.dc_wg_quote(uuid,uuid,text,text,text), public.dc_wg_confirm(uuid,uuid,text,boolean), public.dc_wg_claim(uuid,uuid,text), public.dc_wg_task(uuid,uuid,text), public.dc_wg_fail(uuid,uuid,boolean,boolean), public.dc_wg_result_ready(uuid,uuid,numeric), public.dc_wg_publish(uuid,uuid,text), public.dc_wg_cancel(uuid,uuid), public.dc_wg_abandon(uuid,uuid,uuid,boolean) to service_role;
commit;
