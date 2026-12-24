-- Account-wide Product Video drafts and paid slot reservations. Apply to TEST first.
create table public.product_video_drafts (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.my_products(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  state jsonb not null check (jsonb_typeof(state)='object' and octet_length(state::text)<=262144),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id, character_id)
);
create table public.product_video_slots (
  user_id uuid not null,
  product_id uuid not null,
  character_id uuid not null,
  signature text not null check (length(signature) between 1 and 65536),
  signature_hash text not null check (length(signature_hash)=64),
  slot text not null check (slot in ('hero','picture0','picture1','clip0','clip1','clip2')),
  job_id uuid not null unique,
  state text not null default 'reserved' check (state in ('reserved','done','retry')),
  shoot_id uuid,
  created_at timestamptz not null default now(),
  primary key(user_id,product_id,character_id,signature_hash,slot),
  foreign key(user_id,product_id,character_id) references public.product_video_drafts(user_id,product_id,character_id) on delete cascade
);
alter table public.product_video_drafts enable row level security;
alter table public.product_video_slots enable row level security;
revoke all on public.product_video_drafts,public.product_video_slots from public,anon,authenticated;
grant select,insert,update,delete on public.product_video_drafts,public.product_video_slots to service_role;
-- No browser table access. The member-authenticated edge function owns the API.

create function public.pv_account_save(p_user uuid,p_product uuid,p_character uuid,p_revision bigint,p_state jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare d public.product_video_drafts%rowtype;
begin
  if not exists(select 1 from public.my_products where id=p_product and user_id=p_user)
     or not exists(select 1 from public.characters where id=p_character and user_id=p_user) then
    return jsonb_build_object('error','not_owned');
  end if;
  if jsonb_typeof(p_state)<>'object' or octet_length(p_state::text)>262144 then return jsonb_build_object('error','invalid'); end if;
  if p_revision=0 then
    insert into public.product_video_drafts(user_id,product_id,character_id,state)
    values(p_user,p_product,p_character,p_state) on conflict do nothing;
    if found then return jsonb_build_object('revision',1); end if;
  end if;
  select * into d from public.product_video_drafts
  where user_id=p_user and product_id=p_product and character_id=p_character for update;
  if not found or d.revision<>p_revision then return jsonb_build_object('error','conflict'); end if;
  if d.state=p_state then return jsonb_build_object('revision',d.revision); end if;
  -- A working or uncertain payment cannot be hidden by changing a draft on another phone.
  if exists(select 1 from public.product_video_slots where user_id=p_user and product_id=p_product and character_id=p_character and state='reserved') then
    return jsonb_build_object('error','pending');
  end if;
  update public.product_video_drafts set state=p_state,revision=revision+1,updated_at=now()
  where user_id=p_user and product_id=p_product and character_id=p_character returning revision into d.revision;
  return jsonb_build_object('revision',d.revision);
end $$;
revoke all on function public.pv_account_save(uuid,uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.pv_account_save(uuid,uuid,uuid,bigint,jsonb) to service_role;

create function public.pv_account_claim(p_user uuid,p_product uuid,p_character uuid,p_revision bigint,p_signature text,p_slot text,p_job uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare d public.product_video_drafts%rowtype; old public.product_video_slots%rowtype;
begin
  if length(p_signature) not between 1 and 65536 or p_slot not in ('hero','picture0','picture1','clip0','clip1','clip2') then
    return jsonb_build_object('error','invalid');
  end if;
  if not exists(select 1 from public.my_products where id=p_product and user_id=p_user)
     or not exists(select 1 from public.characters where id=p_character and user_id=p_user) then
    return jsonb_build_object('error','not_owned');
  end if;
  select * into d from public.product_video_drafts
  where user_id=p_user and product_id=p_product and character_id=p_character for update;
  if not found or d.revision<>p_revision then return jsonb_build_object('error','conflict'); end if;
  select * into old from public.product_video_slots
  where user_id=p_user and product_id=p_product and character_id=p_character
    and signature_hash=encode(sha256(convert_to(p_signature,'UTF8')),'hex') and slot=p_slot;
  if found then
    if old.signature<>p_signature then return jsonb_build_object('error','conflict'); end if;
    if old.state<>'retry' then return jsonb_build_object('job_id',old.job_id,'claimed',false); end if;
    if exists(select 1 from public.product_video_slots where user_id=p_user and product_id=p_product and character_id=p_character and state='reserved' and signature<>p_signature) then
      return jsonb_build_object('error','pending');
    end if;
    update public.product_video_slots set job_id=p_job,state='reserved',shoot_id=null,created_at=now()
    where user_id=p_user and product_id=p_product and character_id=p_character and signature_hash=old.signature_hash and slot=p_slot;
  else
    -- Some slots in the same filmed batch may start together, but a different project signature
    -- cannot replace an unresolved batch. Hero is always separate from the video batch.
    if exists(select 1 from public.product_video_slots where user_id=p_user and product_id=p_product and character_id=p_character and state='reserved' and signature<>p_signature) then
      return jsonb_build_object('error','pending');
    end if;
    insert into public.product_video_slots(user_id,product_id,character_id,signature,signature_hash,slot,job_id)
    values(p_user,p_product,p_character,p_signature,encode(sha256(convert_to(p_signature,'UTF8')),'hex'),p_slot,p_job);
  end if;
  return jsonb_build_object('job_id',p_job,'claimed',true);
end $$;
revoke all on function public.pv_account_claim(uuid,uuid,uuid,bigint,text,text,uuid) from public,anon,authenticated;
grant execute on function public.pv_account_claim(uuid,uuid,uuid,bigint,text,text,uuid) to service_role;
