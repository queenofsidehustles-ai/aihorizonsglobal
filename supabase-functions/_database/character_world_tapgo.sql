-- Stage 3: server-only resolution and immutable job-reference metadata.
-- Run after character_worlds.sql on isolated test only. No paid calls.
begin;
alter table public.make_jobs add column if not exists world_scene_kind text;
alter table public.make_jobs add column if not exists world_location_slot text;
alter table public.make_jobs add column if not exists world_location_version uuid;
alter table public.make_jobs add column if not exists world_location_path text;
do $$begin
 if not exists(select 1 from pg_constraint where conname='make_jobs_world_reference_shape' and conrelid='public.make_jobs'::regclass) then
  alter table public.make_jobs add constraint make_jobs_world_reference_shape check (
   (world_scene_kind is null and world_location_slot is null and world_location_version is null and world_location_path is null)
   or (mode='ready' and world_scene_kind is not null and (
      (world_scene_kind='one_time' and world_location_slot is null and world_location_version is null and world_location_path is null)
      or (world_scene_kind='saved' and world_location_slot is not null and world_location_slot in ('bedroom','closet','kitchen','bathroom','living_room','podcast_room','car','backyard','pool','exterior') and world_location_version is not null and world_location_path is not null)
   ))
  );
 end if;
end$$;
-- Historical job snapshot is intentionally not a cascading FK: an album/job
-- must survive a deleted world. Storage cleanup must preserve referenced bytes.
create index if not exists make_jobs_world_reference_idx on public.make_jobs(world_location_version) where world_location_version is not null;
-- Caller identity provided ONLY by the authenticated studio-make edge.
create or replace function public.dc_world_ready_resolve(p_user uuid,p_character uuid,p_slot text,p_version uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v public.dc_world_versions; meta jsonb; ext text;
begin
 if not exists(select 1 from public.dc_world_preview_members e where e.user_id=p_user) then raise exception 'Location unavailable';end if;
 select x.* into v from public.dc_world_versions x
 join public.dc_world_slots s on s.character_id=x.character_id and s.slot=x.slot and s.active and s.approved_version=x.id
 join public.dc_worlds w on w.character_id=x.character_id and w.user_id=p_user
 join public.characters c on c.id=x.character_id and c.user_id=p_user
 where x.id=p_version and x.character_id=p_character and x.slot=p_slot and x.user_id=p_user and x.state='ready';
 if not found then raise exception 'Location unavailable';end if;
 ext:=case v.mime when 'image/jpeg' then '.jpg' when 'image/png' then '.png' when 'image/webp' then '.webp' end;
 if ext is null or v.picture_path<>(p_user::text||'/'||p_character::text||'/'||p_slot||'/'||p_version::text||ext) then raise exception 'Location unavailable';end if;
 select metadata into meta from storage.objects where bucket_id='character-worlds' and name=v.picture_path;
 if not found or meta->>'mimetype' is distinct from v.mime or coalesce(meta->>'size','') !~ '^[0-9]{1,10}$' then raise exception 'Location unavailable'; end if;
 if (meta->>'size')::bigint not between 1 and 10485760 then raise exception 'Location unavailable'; end if;
 return jsonb_build_object('slot',v.slot,'version',v.id,'path',v.picture_path);
end $$;
revoke all on function public.dc_world_ready_resolve(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.dc_world_ready_resolve(uuid,uuid,text,uuid) to service_role;
-- One unfinished approved world film per character/activity across devices.
-- This is a reservation, not a credit hold. Existing wallet logic still owns money.
create table if not exists public.dc_world_ready_claims(
 user_id uuid not null references auth.users(id) on delete cascade,
 character_id uuid not null references public.characters(id) on delete cascade,
 moment text not null check(moment ~ '^world-[a-z0-9-]{1,54}$'),
 job_id uuid not null unique, claimed_at timestamptz not null default clock_timestamp(),
 primary key(user_id,character_id,moment)
);
alter table public.dc_world_ready_claims enable row level security;
revoke all on public.dc_world_ready_claims from public,anon,authenticated;
grant all on public.dc_world_ready_claims to service_role;
create or replace function public.dc_world_ready_claim(p_user uuid,p_character uuid,p_moment text,p_job uuid,p_previous uuid,p_retry boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare x public.dc_world_ready_claims; j public.make_jobs; fresh boolean;
begin
 if not exists(select 1 from public.dc_world_preview_members where user_id=p_user)
  or not exists(select 1 from public.characters where id=p_character and user_id=p_user)
  or p_moment is null or p_moment !~ '^world-[a-z0-9-]{1,54}$' or p_job is null then raise exception 'Activity unavailable';end if;
 insert into public.dc_world_ready_claims(user_id,character_id,moment,job_id) values(p_user,p_character,p_moment,p_job) on conflict(user_id,character_id,moment) do nothing;
 fresh:=found;
 select * into x from public.dc_world_ready_claims where user_id=p_user and character_id=p_character and moment=p_moment for update;
 if fresh then return jsonb_build_object('claimed',true,'job_id',x.job_id);end if;
 if x.job_id=p_job then return jsonb_build_object('claimed',false,'job_id',x.job_id);end if;
 select * into j from public.make_jobs where id=x.job_id and user_id=p_user;
 if (j.status='done' and j.result_path is not null) or
   (p_retry is true and p_previous=x.job_id and (j.status='failed' or (j.id is null and x.claimed_at<clock_timestamp()-interval '3 minutes'))) then
   update public.dc_world_ready_claims set job_id=p_job,claimed_at=clock_timestamp() where user_id=p_user and character_id=p_character and moment=p_moment;
   return jsonb_build_object('claimed',true,'job_id',p_job);
 end if;
 return jsonb_build_object('claimed',false,'job_id',x.job_id);
end $$;
-- Used only after a definitive no-start (e.g. wallet refusal without a hold).
create or replace function public.dc_world_ready_drop(p_user uuid,p_job uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 delete from public.dc_world_ready_claims c where c.user_id=p_user and c.job_id=p_job and not exists(select 1 from public.make_jobs j where j.id=p_job);
 return found;
end $$;
-- Member can recover only her own unfinished claim. No provider ID/key/path.
create or replace function public.dc_world_ready_pending(p_character uuid,p_moment text)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare x public.dc_world_ready_claims; j public.make_jobs;
begin
 if not public.dc_world_owned(p_character) then raise exception 'Activity unavailable';end if;
 select * into x from public.dc_world_ready_claims where user_id=auth.uid() and character_id=p_character and moment=p_moment;
 if not found then return null;end if;
 select * into j from public.make_jobs where id=x.job_id and user_id=auth.uid();
 if j.status='done' and j.result_path is not null then return null;end if;
 return jsonb_build_object('job_id',x.job_id,'status',coalesce(j.status,'unconfirmed'),'can_retry',coalesce(j.status='failed',false) or (j.id is null and x.claimed_at<now()-interval '3 minutes'));
end $$;
revoke all on function public.dc_world_ready_claim(uuid,uuid,text,uuid,uuid,boolean),public.dc_world_ready_drop(uuid,uuid) from public,anon,authenticated;
grant execute on function public.dc_world_ready_claim(uuid,uuid,text,uuid,uuid,boolean),public.dc_world_ready_drop(uuid,uuid) to service_role;
revoke all on function public.dc_world_ready_pending(uuid,text) from public,anon,authenticated;
grant execute on function public.dc_world_ready_pending(uuid,text) to authenticated;

-- Prevent browser-writable job policies (if present) from forging or amending
-- room snapshots. Existing jobs with null metadata are unaffected.
create or replace function public.dc_world_ready_snapshot_guard()
returns trigger language plpgsql set search_path=''
as $$
declare has_ref boolean; old_ref boolean:=false; expected jsonb;
begin
 has_ref:=new.world_scene_kind is not null or new.world_location_slot is not null or new.world_location_version is not null or new.world_location_path is not null;
 if tg_op='UPDATE' then
  old_ref:=old.world_scene_kind is not null or old.world_location_slot is not null or old.world_location_version is not null or old.world_location_path is not null;
  if old_ref and (new.world_scene_kind,new.world_location_slot,new.world_location_version,new.world_location_path,new.user_id,new.mode,new.changes)
   is distinct from (old.world_scene_kind,old.world_location_slot,old.world_location_version,old.world_location_path,old.user_id,old.mode,old.changes) then raise exception 'Location snapshot cannot change';end if;
  if old_ref then
   if new.character_id is distinct from old.character_id and not (new.character_id is null and old.character_id is not null and not exists(select 1 from public.characters where id=old.character_id)) then raise exception 'Location snapshot cannot change';end if;
   return new;
  end if;
  if has_ref then raise exception 'Location snapshot must be set at start';end if;
 end if;
 if not has_ref then return new;end if;
 -- Edge service role (also postgres for migrations/test administration) only.
 if current_user not in ('service_role','postgres','supabase_admin') then raise exception 'Location snapshot is server only';end if;
 -- Lock reservation through insertion: an abandoned missing request cannot
 -- later insert a job after the member has expressly authorized a new one.
 perform 1 from public.dc_world_ready_claims where user_id=new.user_id and character_id=new.character_id and moment=new.changes and job_id=new.id for update;
 if not found then raise exception 'Film request changed; check progress';end if;
 if new.world_scene_kind='saved' then
  expected:=public.dc_world_ready_resolve(new.user_id,new.character_id,new.world_location_slot,new.world_location_version);
  if expected->>'path' is distinct from new.world_location_path then raise exception 'Location unavailable';end if;
 end if;
 return new;
end $$;
drop trigger if exists dc_world_ready_snapshot_guard on public.make_jobs;
create trigger dc_world_ready_snapshot_guard before insert or update on public.make_jobs for each row execute function public.dc_world_ready_snapshot_guard();
revoke all on function public.dc_world_ready_snapshot_guard() from public,anon,authenticated;
commit;
