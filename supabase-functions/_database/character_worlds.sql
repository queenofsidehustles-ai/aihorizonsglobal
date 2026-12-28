-- Build My World, foundation only. TEST first. No provider requests or credit changes.
-- A service-role administrator must explicitly enroll a test member; default is off.
begin;
create table if not exists public.dc_world_preview_members (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.dc_worlds (
  character_id uuid primary key references public.characters(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  lifestyle text not null check (char_length(lifestyle) between 1 and 80),
  home_type text not null check (char_length(home_type) between 1 and 80),
  aesthetic text not null check (char_length(aesthetic) between 1 and 120),
  vehicle text not null check (char_length(vehicle) <= 120),
  details text not null default '' check (char_length(details) <= 500),
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);
create table if not exists public.dc_world_slots (
  character_id uuid not null references public.dc_worlds(character_id) on delete cascade,
  slot text not null check (slot in ('exterior','bedroom','closet','kitchen','bathroom','living_room','podcast_room','car','backyard','pool')),
  active boolean not null default true,
  approved_version uuid,
  candidate_version uuid,
  primary key (character_id,slot)
);
create table if not exists public.dc_world_versions (
  id uuid primary key,
  character_id uuid not null,
  slot text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  picture_path text not null unique,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp')),
  state text not null default 'pending' check(state in ('pending','ready','cancelled')),
  created_at timestamptz not null default clock_timestamp(),
  foreign key(character_id,slot) references public.dc_world_slots(character_id,slot) on delete cascade
);
create index if not exists dc_world_versions_slot on public.dc_world_versions(character_id,slot,created_at desc);
alter table public.dc_world_preview_members enable row level security;
alter table public.dc_worlds enable row level security;
alter table public.dc_world_slots enable row level security;
alter table public.dc_world_versions enable row level security;
-- No direct browser writes or reads. All access is via narrowly scoped RPCs.
revoke all on public.dc_world_preview_members, public.dc_worlds, public.dc_world_slots, public.dc_world_versions from public, anon, authenticated;
grant all on public.dc_world_preview_members, public.dc_worlds, public.dc_world_slots, public.dc_world_versions to service_role;

create or replace function public.dc_world_enabled()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(public.is_member(),false) and exists(
    select 1 from public.dc_world_preview_members p where p.user_id=auth.uid()
  );
$$;
create or replace function public.dc_world_owned(p_character uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.dc_world_enabled() and exists(
    select 1 from public.characters c where c.id=p_character and c.user_id=auth.uid()
  );
$$;

-- Only saved, owned references may be read; only a reserved pending version
-- may be uploaded. Nothing can overwrite an existing object via the browser.
create or replace function public.dc_world_object_access(p_path text,p_write boolean)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(
    select 1 from public.dc_world_versions v
      join public.dc_world_slots s on s.character_id=v.character_id and s.slot=v.slot
    where v.picture_path=p_path and v.user_id=auth.uid()
      and public.dc_world_owned(v.character_id)
      and (case when p_write then v.state='pending' and s.active else v.state='ready' end)
  );
$$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('character-worlds','character-worlds',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "dc_world_upload_reserved" on storage.objects;
drop policy if exists "dc_world_read_own" on storage.objects;
drop policy if exists "dc_world_deny_other_select" on storage.objects;
drop policy if exists "dc_world_deny_other_insert" on storage.objects;
drop policy if exists "dc_world_no_update" on storage.objects;
drop policy if exists "dc_world_no_delete" on storage.objects;
-- Restrictive guards also prevent a permissive policy for a different bucket
-- from granting access here. Service-role cleanup is an explicit admin task.
create policy "dc_world_deny_other_select" on storage.objects as restrictive for select to authenticated
  using(bucket_id<>'character-worlds' or public.dc_world_object_access(name,false));
create policy "dc_world_deny_other_insert" on storage.objects as restrictive for insert to authenticated
  with check(bucket_id<>'character-worlds' or public.dc_world_object_access(name,true));
create policy "dc_world_no_update" on storage.objects as restrictive for update to authenticated
  using(bucket_id<>'character-worlds') with check(bucket_id<>'character-worlds');
create policy "dc_world_no_delete" on storage.objects as restrictive for delete to authenticated
  using(bucket_id<>'character-worlds');
create policy "dc_world_upload_reserved" on storage.objects for insert to authenticated
  with check(bucket_id='character-worlds' and public.dc_world_object_access(name,true));
create policy "dc_world_read_own" on storage.objects for select to authenticated
  using(bucket_id='character-worlds' and public.dc_world_object_access(name,false));
-- Anonymous policy guards are separate: world objects must never be public.
drop policy if exists "dc_world_anon_read_deny" on storage.objects;
drop policy if exists "dc_world_anon_insert_deny" on storage.objects;
drop policy if exists "dc_world_anon_update_deny" on storage.objects;
drop policy if exists "dc_world_anon_delete_deny" on storage.objects;
create policy "dc_world_anon_read_deny" on storage.objects as restrictive for select to anon using(bucket_id<>'character-worlds');
create policy "dc_world_anon_insert_deny" on storage.objects as restrictive for insert to anon with check(bucket_id<>'character-worlds');
create policy "dc_world_anon_update_deny" on storage.objects as restrictive for update to anon using(bucket_id<>'character-worlds') with check(bucket_id<>'character-worlds');
create policy "dc_world_anon_delete_deny" on storage.objects as restrictive for delete to anon using(bucket_id<>'character-worlds');

create or replace function public.dc_world_read(p_character uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare w public.dc_worlds; cards jsonb;
begin
  if not public.dc_world_owned(p_character) then raise exception 'World is not available'; end if;
  select * into w from public.dc_worlds where character_id=p_character and user_id=auth.uid();
  if not found then return jsonb_build_object('world',null,'slots','[]'::jsonb); end if;
  select coalesce(jsonb_agg(jsonb_build_object('slot',s.slot,'active',s.active,
    'approved',case when av.id is not null then jsonb_build_object('id',av.id,'path',av.picture_path) end,
    'candidate',case when cv.id is not null then jsonb_build_object('id',cv.id,'path',cv.picture_path) end,
    'pending',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'path',v.picture_path,'mime',v.mime) order by v.created_at desc)
       from public.dc_world_versions v where v.character_id=s.character_id and v.slot=s.slot and v.state='pending'),'[]'::jsonb),
    'history',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'path',v.picture_path,'created_at',v.created_at) order by v.created_at desc)
       from public.dc_world_versions v where v.character_id=s.character_id and v.slot=s.slot and v.state='ready'),'[]'::jsonb)
  ) order by s.slot),'[]'::jsonb) into cards
  from public.dc_world_slots s
  left join public.dc_world_versions av on av.id=s.approved_version and av.character_id=s.character_id and av.slot=s.slot and av.state='ready'
  left join public.dc_world_versions cv on cv.id=s.candidate_version and cv.character_id=s.character_id and cv.slot=s.slot and cv.state='ready'
  where s.character_id=w.character_id;
  return jsonb_build_object('world',jsonb_build_object('lifestyle',w.lifestyle,'home_type',w.home_type,'aesthetic',w.aesthetic,'vehicle',w.vehicle,'details',w.details,'revision',w.revision),'slots',cards);
end;
$$;

create or replace function public.dc_world_save(p_character uuid,p_revision bigint,p_lifestyle text,p_home_type text,p_aesthetic text,p_vehicle text,p_details text,p_slots text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare w public.dc_worlds; k text;
begin
  if not public.dc_world_owned(p_character) then raise exception 'World is not available'; end if;
  if p_revision is null or p_revision<0 or p_slots is null or cardinality(p_slots) not between 1 and 10
    or exists(select 1 from unnest(p_slots) as x(slotname) where x.slotname is null or x.slotname not in ('exterior','bedroom','closet','kitchen','bathroom','living_room','podcast_room','car','backyard','pool'))
    or cardinality(p_slots)<>(select count(distinct x.slotname) from unnest(p_slots) as x(slotname))
  then raise exception 'Choose valid locations'; end if;
  -- Lock the owned character; serializes first-create and concurrent saves.
  perform 1 from public.characters c where c.id=p_character and c.user_id=auth.uid() for update;
  if not found then raise exception 'World is not available'; end if;
  select * into w from public.dc_worlds where character_id=p_character for update;
  if not found then
    if p_revision<>0 then raise exception 'World changed; refresh and try again'; end if;
    insert into public.dc_worlds(character_id,user_id,lifestyle,home_type,aesthetic,vehicle,details)
    values(p_character,auth.uid(),trim(p_lifestyle),trim(p_home_type),trim(p_aesthetic),trim(p_vehicle),trim(coalesce(p_details,'')));
  else
    if w.user_id<>auth.uid() or p_revision<>w.revision then raise exception 'World changed; refresh and try again'; end if;
    update public.dc_worlds set lifestyle=trim(p_lifestyle),home_type=trim(p_home_type),aesthetic=trim(p_aesthetic),vehicle=trim(p_vehicle),details=trim(coalesce(p_details,'')),revision=revision+1,updated_at=now() where character_id=p_character;
  end if;
  update public.dc_world_slots set active=(slot=any(p_slots)) where character_id=p_character;
  foreach k in array p_slots loop
    insert into public.dc_world_slots(character_id,slot,active) values(p_character,k,true) on conflict(character_id,slot) do update set active=true;
  end loop;
  return public.dc_world_read(p_character);
end;
$$;

create or replace function public.dc_world_begin_upload(p_character uuid,p_slot text,p_id uuid,p_mime text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare s public.dc_world_slots; v public.dc_world_versions; ext text; p text;
begin
  if not public.dc_world_owned(p_character) then raise exception 'World is not available'; end if;
  select * into s from public.dc_world_slots where character_id=p_character and slot=p_slot for update;
  if not found or not s.active then raise exception 'Choose an active location'; end if;
  ext:=case p_mime when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' end;
  if ext is null or p_id is null then raise exception 'Choose a JPG, PNG or WebP image'; end if;
  select * into v from public.dc_world_versions where id=p_id;
  if found then
    if v.character_id<>p_character or v.user_id<>auth.uid() or v.slot<>p_slot or v.mime<>p_mime then raise exception 'Upload is not available'; end if;
    return jsonb_build_object('id',v.id,'path',v.picture_path,'state',v.state);
  end if;
  -- Keep v1 bounded; pending reservations count too; no old reference is auto-deleted.
  if (select count(*) from public.dc_world_versions where character_id=p_character and slot=p_slot and state<>'cancelled')>=20 or (select count(*) from public.dc_world_versions where character_id=p_character and slot=p_slot)>=60 then raise exception 'Location history is full; contact support'; end if;
  p:=auth.uid()::text||'/'||p_character::text||'/'||p_slot||'/'||p_id::text||'.'||ext;
  insert into public.dc_world_versions(id,character_id,slot,user_id,picture_path,mime) values(p_id,p_character,p_slot,auth.uid(),p,p_mime);
  return jsonb_build_object('id',p_id,'path',p,'state','pending');
end;
$$;
create or replace function public.dc_world_finish_upload(p_character uuid,p_slot text,p_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare s public.dc_world_slots; v public.dc_world_versions; current_candidate timestamptz; o jsonb; sz bigint;
begin
  if not public.dc_world_owned(p_character) then raise exception 'World is not available'; end if;
  select * into s from public.dc_world_slots where character_id=p_character and slot=p_slot for update;
  if not found or not s.active then raise exception 'Choose an active location'; end if;
  select * into v from public.dc_world_versions where id=p_id and character_id=p_character and slot=p_slot and user_id=auth.uid() for update;
  if not found then raise exception 'Upload is not available'; end if;
  if v.state='ready' then return public.dc_world_read(p_character); end if;
  if v.state<>'pending' then raise exception 'Upload is not available'; end if;
  select metadata into o from storage.objects where bucket_id='character-worlds' and name=v.picture_path;
  if not found or coalesce(o->>'mimetype','')<>v.mime or coalesce(o->>'size','') !~ '^[0-9]{1,10}$' then raise exception 'Picture upload not finished'; end if;
  sz:=(o->>'size')::bigint;
  if sz<1 or sz>10485760 then raise exception 'Picture upload not finished'; end if;
  update public.dc_world_versions set state='ready' where id=v.id;
  select max(created_at) into current_candidate from public.dc_world_versions where id in (s.candidate_version,s.approved_version);
  -- An older upload finishing late must not displace a newer candidate or approved anchor.
  if current_candidate is null or v.created_at>=current_candidate then
    update public.dc_world_slots set candidate_version=v.id where character_id=p_character and slot=p_slot;
  end if;
  return public.dc_world_read(p_character);
end;
$$;
create or replace function public.dc_world_approve(p_character uuid,p_slot text,p_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare s public.dc_world_slots;
begin
  if not public.dc_world_owned(p_character) then raise exception 'World is not available'; end if;
  select * into s from public.dc_world_slots where character_id=p_character and slot=p_slot for update;
  if not found or not s.active or p_id is null then raise exception 'Choose an active location'; end if;
  if s.approved_version=p_id then return public.dc_world_read(p_character); end if;
  if s.candidate_version is distinct from p_id or not exists(
    select 1 from public.dc_world_versions v join storage.objects o on o.bucket_id='character-worlds' and o.name=v.picture_path
    where v.id=p_id and v.character_id=p_character and v.slot=p_slot and v.user_id=auth.uid() and v.state='ready'
  ) then raise exception 'Picture changed; refresh and review it'; end if;
  update public.dc_world_slots set approved_version=p_id,candidate_version=null where character_id=p_character and slot=p_slot;
  return public.dc_world_read(p_character);
end;
$$;
-- Stage an older reference intentionally; approval stays a separate action.
create or replace function public.dc_world_review_version(p_character uuid,p_slot text,p_id uuid,p_expected uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare s public.dc_world_slots;
begin
  if not public.dc_world_owned(p_character) then raise exception 'World is not available'; end if;
  select * into s from public.dc_world_slots where character_id=p_character and slot=p_slot for update;
  if not found or not s.active then raise exception 'Choose an active location'; end if;
  if s.candidate_version is distinct from p_expected then raise exception 'Picture changed; refresh and review it'; end if;
  if p_id=s.approved_version then raise exception 'This picture is already approved'; end if;
  if not exists(select 1 from public.dc_world_versions v join storage.objects o on o.bucket_id='character-worlds' and o.name=v.picture_path
    where v.id=p_id and v.character_id=p_character and v.slot=p_slot and v.user_id=auth.uid() and v.state='ready')
  then raise exception 'Picture is not available'; end if;
  update public.dc_world_slots set candidate_version=p_id where character_id=p_character and slot=p_slot;
  return public.dc_world_read(p_character);
end;
$$;
-- Pending upload cancellation: no successful bytes or ready image are deleted.
create or replace function public.dc_world_cancel_pending(p_character uuid,p_slot text,p_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare s public.dc_world_slots; v public.dc_world_versions;
begin
  if not public.dc_world_owned(p_character) then raise exception 'World is not available'; end if;
  select * into s from public.dc_world_slots where character_id=p_character and slot=p_slot for update;
  if not found then raise exception 'Location is not available'; end if;
  select * into v from public.dc_world_versions where id=p_id and character_id=p_character and slot=p_slot and user_id=auth.uid() for update;
  if not found then return public.dc_world_read(p_character); end if;
  if v.state='cancelled' then return public.dc_world_read(p_character); end if;
  if v.state<>'pending' or exists(select 1 from storage.objects where bucket_id='character-worlds' and name=v.picture_path) then raise exception 'Picture already uploaded; recover it instead'; end if;
  -- A racing Storage upload may be in flight: retain a cancelled tombstone so
  -- late bytes stay inaccessible and a service-role cleanup can identify them.
  update public.dc_world_versions set state='cancelled' where id=v.id;
  return public.dc_world_read(p_character);
end;
$$;

revoke all on function public.dc_world_enabled(), public.dc_world_owned(uuid),public.dc_world_object_access(text,boolean),
 public.dc_world_read(uuid),public.dc_world_save(uuid,bigint,text,text,text,text,text,text[]),public.dc_world_begin_upload(uuid,text,uuid,text),
 public.dc_world_finish_upload(uuid,text,uuid),public.dc_world_approve(uuid,text,uuid),public.dc_world_review_version(uuid,text,uuid,uuid),
 public.dc_world_cancel_pending(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.dc_world_enabled(),public.dc_world_object_access(text,boolean),
 public.dc_world_read(uuid),public.dc_world_save(uuid,bigint,text,text,text,text,text,text[]),public.dc_world_begin_upload(uuid,text,uuid,text),
 public.dc_world_finish_upload(uuid,text,uuid),public.dc_world_approve(uuid,text,uuid),public.dc_world_review_version(uuid,text,uuid,uuid),
 public.dc_world_cancel_pending(uuid,text,uuid) to authenticated;
-- dc_world_owned is private, invoked from SECURITY DEFINER functions.
commit;
