-- Test project only, after character_world_picture.sql. Reuse approved room snapshots for standard template looks and films. No billing changes.
begin;
alter table public.make_jobs drop constraint make_jobs_world_reference_shape;
alter table public.make_jobs add constraint make_jobs_world_reference_shape check (
 (world_scene_kind is null and world_location_slot is null and world_location_version is null and world_location_path is null)
 or (mode='ready' and world_scene_kind='one_time' and world_location_slot is null and world_location_version is null and world_location_path is null)
 or (mode in ('ready','scene','outfit') and world_scene_kind is not null and world_scene_kind='saved'
     and world_location_slot is not null and world_location_slot in ('bedroom','closet','kitchen','bathroom','living_room','podcast_room','gym','car','backyard','pool','exterior')
     and world_location_version is not null and world_location_path is not null)
);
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
 -- template-location-v1: world activities retain their existing reservation.
 if new.mode='ready' and (new.world_scene_kind='one_time' or coalesce(new.changes,'') like 'world-%') then
  perform 1 from public.dc_world_ready_claims where user_id=new.user_id and character_id=new.character_id and moment=new.changes and job_id=new.id for update;
  if not found then raise exception 'Film request changed; check progress';end if;
 elsif new.mode='ready' then
  -- Standard templates must use a completed look with the same immutable room.
  if new.world_scene_kind is distinct from 'saved' or new.changes is null or not exists(
    select 1 from public.make_jobs j where j.user_id=new.user_id and j.character_id=new.character_id
      and j.mode='outfit' and j.status='done' and j.result_path=new.source_path
      and j.world_scene_kind='saved' and j.world_location_slot=new.world_location_slot
      and j.world_location_version=new.world_location_version and j.world_location_path=new.world_location_path
  ) then raise exception 'Review the saved-location picture first';end if;
 elsif new.mode<>'scene' and new.mode<>'outfit' or new.world_scene_kind is distinct from 'saved' then
  raise exception 'Location unavailable';
 end if;
 if new.world_scene_kind='saved' then
  expected:=public.dc_world_ready_resolve(new.user_id,new.character_id,new.world_location_slot,new.world_location_version);
  if expected->>'path' is distinct from new.world_location_path then raise exception 'Location unavailable';end if;
 end if;
 return new;
end $$;

-- Service-only schema capability; old marker remains valid.
create or replace function public.dc_world_template_location_schema()
returns boolean language sql stable set search_path='' as $$
 select public.dc_world_picture_schema() and exists(
  select 1 from pg_catalog.pg_constraint c where c.conrelid='public.make_jobs'::regclass
  and c.conname='make_jobs_world_reference_shape' and position('''outfit''::text' in pg_catalog.pg_get_constraintdef(c.oid))>0
 ) and exists(
  select 1 from pg_catalog.pg_trigger t where t.tgrelid='public.make_jobs'::regclass
  and t.tgname='dc_world_ready_snapshot_guard' and t.tgenabled in ('O','A')
  and position('template-location-v1' in pg_catalog.pg_get_functiondef(t.tgfoid))>0
 )
$$;
revoke all on function public.dc_world_template_location_schema() from public,anon,authenticated;
grant execute on function public.dc_world_template_location_schema() to service_role;
commit;
