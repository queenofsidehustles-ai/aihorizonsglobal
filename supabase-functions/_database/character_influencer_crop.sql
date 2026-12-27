-- Free, deterministic framing of an owned paid portrait. Originals stay intact.
-- Apply after character_influencer_projects and character_influencer_reframe.
begin;
create table if not exists public.dc_influencer_crop_drafts(
 id uuid primary key default gen_random_uuid(),source_id uuid not null references public.dc_influencer_projects(id),
 user_id uuid not null references auth.users(id) on delete cascade,character_id uuid not null,
 zoom int not null check(zoom between 110 and 350),x int not null check(x between 0 and 100),y int not null check(y between 0 and 100),
 created_at timestamptz not null default now(),published_at timestamptz,
 unique(source_id,zoom,x,y)
);
alter table public.dc_influencer_crop_drafts enable row level security;
revoke all on public.dc_influencer_crop_drafts from public,anon,authenticated;
grant all on public.dc_influencer_crop_drafts to service_role;
-- Guard the destination from member writes before the child project is created.
create or replace function public.dc_influencer_output_writable(b text,n text)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select 1 from public.dc_influencer_projects j where j.state not in ('complete','failed','cancelled') and b='scene-pictures' and n=j.user_id::text||'/shoot/'||j.id)
 and not exists(select 1 from public.dc_influencer_crop_drafts d where d.published_at is null and b='scene-pictures' and n=d.user_id::text||'/shoot/'||d.id)
$$;
create or replace function public.dc_influencer_crop_prepare(u uuid,r uuid,z int,px int,py int,accept boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.dc_influencer_projects; d public.dc_influencer_crop_drafts; dest uuid;
begin
 if accept is distinct from true or z is null or z not between 110 and 350 or px is null or px not between 0 and 100 or py is null or py not between 0 and 100 then raise exception 'Explicit confirmation required';end if;
 select * into j from public.dc_influencer_projects where id=r and user_id=u for update;
 if not found or not public.dc_voice_access(u,j.character_id) then raise exception 'Influencer unavailable';end if;
 select * into d from public.dc_influencer_crop_drafts where source_id=r and zoom=z and x=px and y=py;
 if found and d.published_at is not null then return d.id;end if;
 if j.state<>'portrait_ready' or not j.result_ready then raise exception 'Approve the generated portrait first';end if;
 if not public.dc_influencer_image_exists('character-influencer-refs',u::text||'/'||j.character_id||'/'||r||'/result') or not exists(select 1 from public.shoot_list where id=r and user_id=u and character_id=j.character_id) then raise exception 'Portrait not saved';end if;
 if d.id is not null then return d.id;end if;
 if (select count(*) from public.dc_influencer_crop_drafts where source_id=r)>=5 then raise exception 'Please resume an existing framing attempt';end if;
 insert into public.dc_influencer_crop_drafts(source_id,user_id,character_id,zoom,x,y) values(r,u,j.character_id,z,px,py) returning id into dest;
 return dest;
end $$;
create or replace function public.dc_influencer_crop_finish(u uuid,r uuid,dest uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.dc_influencer_projects; d public.dc_influencer_crop_drafts; base text; album text;
begin
 select * into j from public.dc_influencer_projects where id=r and user_id=u for update;
 if not found or not public.dc_voice_access(u,j.character_id) then raise exception 'Influencer unavailable';end if;
 select * into d from public.dc_influencer_crop_drafts where id=dest and source_id=r and user_id=u and character_id=j.character_id for update;
 if not found then raise exception 'Influencer unavailable';end if;
 if d.published_at is not null then return d.id;end if;
 if j.state<>'portrait_ready' or not j.result_ready then raise exception 'Approve the generated portrait first';end if;
 base:=u::text||'/'||j.character_id||'/'||dest;album:=u::text||'/shoot/'||dest;
 if not public.dc_influencer_image_exists('character-influencer-refs',base||'/result') or not public.dc_influencer_image_exists('scene-pictures',album) then raise exception 'Portrait not saved';end if;
 update public.dc_influencer_projects set state='cancelled' where id=r;
 insert into public.dc_influencer_projects(id,user_id,character_id,activity,slot,location_version,location_path,sheet_path,face_path,script,outfit,voice,state,payment,key_hash,estimate,cap,markup,result_ready,charged)
 values(dest,u,j.character_id,j.activity,j.slot,j.location_version,j.location_path,j.sheet_path,j.face_path,j.script,j.outfit,j.voice,'portrait_ready',j.payment,j.key_hash,0,0,j.markup,true,0);
 insert into public.shoot_list(id,user_id,character_id,title,scene,category,done,picture_path)
 values(dest,u,j.character_id,'My World · adjusted framing',j.activity||' · '||j.slot,'My World',true,album);
 update public.dc_influencer_crop_drafts set published_at=now() where id=dest;
 return dest;
end $$;
revoke all on function public.dc_influencer_crop_prepare(uuid,uuid,int,int,int,boolean),public.dc_influencer_crop_finish(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.dc_influencer_crop_prepare(uuid,uuid,int,int,int,boolean),public.dc_influencer_crop_finish(uuid,uuid,uuid) to service_role;
commit;
