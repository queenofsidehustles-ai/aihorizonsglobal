-- Dec 28 2026: what the character does in each room, and a home gym. Additive; safe to run twice. Nothing is deleted.
begin;
alter table public.dc_influencer_projects add column if not exists action text not null default '' check (length(action)<=40);
alter table public.dc_world_slots drop constraint if exists dc_world_slots_slot_check;
alter table public.dc_world_slots add constraint dc_world_slots_slot_check check (slot in ('exterior','bedroom','closet','kitchen','bathroom','living_room','podcast_room','gym','car','backyard','pool'));
do $do$
declare d text; n text;
begin
 select pg_get_constraintdef(oid) into strict d from pg_constraint where conrelid='public.make_jobs'::regclass and conname='make_jobs_world_reference_shape';
 if d not like '%''gym''%' then
  n:=replace(d,'''podcast_room''::text','''podcast_room''::text, ''gym''::text');
  if n=d then raise exception 'make_jobs room list not found'; end if;
  alter table public.make_jobs drop constraint make_jobs_world_reference_shape;
  execute 'alter table public.make_jobs add constraint make_jobs_world_reference_shape '||n;
 end if;
 select pg_get_functiondef('public.dc_world_save(uuid,bigint,text,text,text,text,text,text[])'::regprocedure) into d;
 if d not like '%''gym''%' then
  n:=replace(replace(d,'''podcast_room''','''podcast_room'',''gym'''),'between 1 and 10','between 1 and 11');
  if n=d or n not like '%between 1 and 11%' then raise exception 'dc_world_save changed'; end if; execute n;
 end if;
 select pg_get_functiondef('public.dc_wg_quote(uuid,uuid,text,text,text)'::regprocedure) into d;
 if d not like '%''gym''%' then
  n:=replace(d,'''podcast_room''','''podcast_room'',''gym''');
  if n=d then raise exception 'dc_wg_quote changed'; end if; execute n;
 end if;
end $do$;
commit;
