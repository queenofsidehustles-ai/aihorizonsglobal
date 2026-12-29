-- Dec 28 2026: "Talks to the camera" for the My World videos that started without talking. Additive; safe to run twice. Run after character_room_actions_gym.sql.
-- Nine of them happen away from home: slot 'away', no room picture. The edge function decides which activity may use it.
begin;
alter table public.dc_influencer_projects drop constraint if exists dc_influencer_projects_activity_check;
alter table public.dc_influencer_projects add constraint dc_influencer_projects_activity_check check (activity ~ '^world-[a-z0-9-]{1,54}$');
do $do$
declare d text; n text;
begin
 select pg_get_functiondef('public.dc_influencer_quote(uuid,uuid,text,text,uuid,text,text,text,text,jsonb)'::regprocedure) into d;
 if d not like '%s=''away''%' then
  n:=replace(d,'ref:=public.dc_world_ready_resolve(u,c,s,v);',$q$if s='away' then ref:=jsonb_build_object('path',''); else ref:=public.dc_world_ready_resolve(u,c,s,v); end if;$q$);
  if n=d then raise exception 'dc_influencer_quote changed'; end if; execute n;
 end if;
 select pg_get_functiondef('public.dc_influencer_step(uuid,uuid,text,jsonb)'::regprocedure) into d;
 if d not like '%''away''%' then
  n:=replace(d,'ref:=public.dc_world_ready_resolve(u,j.character_id,j.slot,j.location_version);',$q$if j.slot='away' then ref:=jsonb_build_object('path',''); else ref:=public.dc_world_ready_resolve(u,j.character_id,j.slot,j.location_version); end if;$q$);
  n:=replace(n,$q$or not public.dc_influencer_image_exists('character-influencer-refs',base||'/room')$q$,$q$or (j.slot<>'away' and not public.dc_influencer_image_exists('character-influencer-refs',base||'/room'))$q$);
  if n not like '%j.slot<>''away''%' or n not like '%if j.slot=''away''%' then raise exception 'dc_influencer_step changed'; end if; execute n;
 end if;
end $do$;
commit;
