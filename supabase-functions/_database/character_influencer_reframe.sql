-- Isolated pilot: explicitly quoted, one paid picture edit; preserve the prior finished picture.
begin;
alter table public.dc_influencer_projects add column if not exists reframe_from uuid;
alter table public.dc_influencer_projects add column if not exists reframe_direction text;
do $$begin
 if not exists(select 1 from pg_constraint where conname='dc_influencer_reframe_pair' and conrelid='public.dc_influencer_projects'::regclass) then
  alter table public.dc_influencer_projects add constraint dc_influencer_reframe_pair check (
   (reframe_from is null and reframe_direction is null)
   or (reframe_from is not null and reframe_from<>id and reframe_direction in ('closer','wider') and reframe_direction is not null)
  );
 end if;
end$$;
create unique index if not exists dc_influencer_reframe_once on public.dc_influencer_projects(reframe_from) where reframe_from is not null;
create or replace function public.dc_influencer_reframe_quote(u uuid,r uuid,d text,accept boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.dc_influencer_projects; q public.dc_influencer_projects; dest uuid; base text; album text;
begin
 if accept is distinct from true or d is null or d not in ('closer','wider') then raise exception 'Explicit confirmation required';end if;
 select * into j from public.dc_influencer_projects where id=r and user_id=u for update;
 if not found or not public.dc_voice_access(u,j.character_id) then raise exception 'Influencer unavailable';end if;
 -- Network replay of this exact operation returns only the same quote, never another charge.
 select * into q from public.dc_influencer_projects where reframe_from=r and user_id=u and character_id=j.character_id;
 if found then
  if q.reframe_direction is distinct from d then raise exception 'Resume your existing project';end if;
  return q.id;
 end if;
 if j.state<>'portrait_ready' or not j.result_ready then raise exception 'Approve the generated portrait first';end if;
 base:=u::text||'/'||j.character_id||'/'||r;album:=u::text||'/shoot/'||r;
 if not public.dc_influencer_image_exists('character-influencer-refs',base||'/result') or not exists(select 1 from public.shoot_list where id=r and user_id=u and character_id=j.character_id and picture_path=album) then raise exception 'Portrait not saved';end if;
 -- Cancel just the paid picture's filming project, never the album item. Both changes are in this transaction.
 update public.dc_influencer_projects set state='cancelled' where id=r;
 dest:=public.dc_influencer_quote(u,j.character_id,j.activity,j.slot,j.location_version,j.script,j.outfit,j.payment,j.key_hash,j.voice);
 select * into strict q from public.dc_influencer_projects where id=dest and user_id=u and character_id=j.character_id;
 if q.sheet_path is distinct from j.sheet_path or q.face_path is distinct from j.face_path or q.location_path is distinct from j.location_path or q.voice is distinct from j.voice then raise exception 'Character or voice changed; get a new quote';end if;
 update public.dc_influencer_projects set reframe_from=r,reframe_direction=d where id=dest;
 return dest;
end$$;
revoke all on function public.dc_influencer_reframe_quote(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.dc_influencer_reframe_quote(uuid,uuid,text,boolean) to service_role;
commit;
