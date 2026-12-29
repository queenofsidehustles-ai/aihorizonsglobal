-- Run after character_influencer_projects.cjs and the two Dec 28 migrations, on the local dc_world_test database only.
\set ON_ERROR_STOP 1
begin;
do $$
declare u uuid:='22222222-2222-4222-8222-222222222222'; c uuid:='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; z uuid:='00000000-0000-0000-0000-000000000000'; r uuid; j jsonb; v jsonb:='{"provider":"google","voice":"Kore","model":"gemini-3.8-flash-tts"}'; b text;
begin
 if current_database()<>'dc_world_test' then raise exception 'local test database only'; end if;
 insert into public.dc_world_preview_members(user_id) values(u) on conflict do nothing;
 insert into public.members(user_id) values(u) on conflict do nothing;
 update public.characters set voice=v,sheet_path=u||'/sheet',face_path=null where id=c;
 insert into storage.objects(bucket_id,name,metadata) values('character-sheets',u||'/sheet','{"mimetype":"image/png","size":10}') on conflict do nothing;
 r:=public.dc_influencer_quote(u,c,'world-kente-day','away',z,'This cloth means home to me.','','credits','',v);
 b:=u||'/'||c||'/'||r;
 insert into storage.objects(bucket_id,name,metadata) values('character-influencer-refs',b||'/sheet','{"mimetype":"image/png","size":10}');
 perform set_config('t.r',r::text,true);
 begin j:=public.dc_influencer_step(u,r,'claim',jsonb_build_object('accept',true,'quote_id',r,'hash',''));
 exception when others then if sqlerrm not like '%Not enough credits%' then raise; end if; raise notice 'PASS away needs no room picture; stops only at the credit check'; j:=null; end;
 if j is not null then if j->'claimed'<>'true' then raise exception 'not claimed'; end if; raise notice 'PASS away from home is quoted and claimed without a room picture'; end if;
 update public.dc_influencer_projects set state='cancelled' where id=r;
 begin r:=public.dc_influencer_quote(u,c,'world-mic-check','podcast_room',z,'Hello there friends','','credits','',v); raise exception 'BAD';
 exception when others then if sqlerrm='BAD' then raise exception 'a real room was not checked'; end if; raise notice 'PASS a saved room is still checked: %',sqlerrm; end;
 begin insert into public.dc_influencer_projects(user_id,character_id,activity,slot,location_version,location_path,sheet_path,script,outfit,voice,state,payment,key_hash,estimate,cap,markup) values(u,c,'something-else','away',z,'','x','abc','',v,'cancelled','credits','',1,1,1); raise exception 'BAD';
 exception when check_violation then raise notice 'PASS unknown activity refused'; end;
end $$;
rollback;
