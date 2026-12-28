-- Apply after room generation, voice and influencer migrations. Server-only periodic credit recovery.
-- A job which has not reported a result after two hours is abandoned, without a new
-- provider request. Known finished jobs get 24 hours to save their bytes. A deleted
-- character cannot receive an album result; release its hold even if access is gone.
-- A late provider charge is absorbed by Studio. Personal-key charges cannot be refunded here.
begin;
create or replace function public.dc_world_reap_stalled()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.dc_voice_runs; p public.dc_influencer_projects; nv int:=0; np int:=0;
 b public.dc_wg_batches; j public.dc_wg_steps; mime text; published boolean; nw int:=0;
begin
 for v in select r.* from public.dc_voice_runs r
  where r.state in ('starting','uncertain','working')
   and (not exists(select 1 from public.characters c where c.id=r.character_id and c.user_id=r.user_id)
     or coalesce(r.started_at,r.created_at)<clock_timestamp()-case when r.result_ready then interval '24 hours' else interval '2 hours' end)
  order by coalesce(r.started_at,r.created_at),r.id limit 100 for update of r skip locked
 loop
  -- If both output objects already exist, settle and publish rather than discard a finished film.
  if v.result_ready and public.dc_voice_access(v.user_id,v.character_id) then
   begin
    if (public.dc_voice_step(v.user_id,v.id,'publish','{}')->>'state')='done' then continue;end if;
   exception when others then
    -- No published result: preserve the source portrait and recording for explicit retry.
    null;
   end;
  end if;
  if v.payment='credits' then perform public.credits_release(v.id,'My Voice: abandoned or character deleted');end if;
  update public.dc_voice_runs set state='failed' where id=v.id;
  nv:=nv+1;
 end loop;
 for p in select r.* from public.dc_influencer_projects r
  where r.state in ('starting','uncertain','working')
   and (not exists(select 1 from public.characters c where c.id=r.character_id and c.user_id=r.user_id)
     or coalesce(r.started_at,r.created_at)<clock_timestamp()-case when r.result_ready then interval '24 hours' else interval '2 hours' end)
  order by coalesce(r.started_at,r.created_at),r.id limit 100 for update of r skip locked
 loop
  if p.result_ready and public.dc_voice_access(p.user_id,p.character_id) then
   begin
    if (public.dc_influencer_step(p.user_id,p.id,'publish','{}')->>'state')='portrait_ready' then continue;end if;
   exception when others then null;
   end;
  end if;
  if p.payment='credits' then perform public.credits_release(p.id,'Influencer: abandoned or character deleted');end if;
  update public.dc_influencer_projects set state='failed' where id=p.id;
  np:=np+1;
 end loop;
 -- Match the generation RPCs' lock order: batch, then step. Never wait on an
 -- in-flight worker; recheck the step after acquiring the batch lock.
 for b in select q.* from public.dc_wg_batches q
  where exists(select 1 from public.dc_wg_steps s where s.batch_id=q.id
   and s.status in ('starting','uncertain','working')
   and coalesce(s.started_at,q.created_at)<clock_timestamp()-case when s.result_ready then interval '24 hours' else interval '2 hours' end)
  order by q.created_at,q.id limit 100 for update of q skip locked
 loop
  for j in select s.* from public.dc_wg_steps s
   where s.batch_id=b.id and s.status in ('starting','uncertain','working')
    and coalesce(s.started_at,b.created_at)<clock_timestamp()-case when s.result_ready then interval '24 hours' else interval '2 hours' end
   order by s.position,s.id for update of s skip locked
  loop
   published:=null;
   if j.result_ready then
    -- Publish using the existing exact-path, MIME, size and settlement checks.
    foreach mime in array array['image/png','image/jpeg','image/webp'] loop
     begin
      published:=public.dc_wg_publish(b.user_id,j.id,mime);
      exit;
     exception when others then null;
     end;
    end loop;
    if published is true then continue; end if;
    -- A false result means the publisher already closed the removed world.
    if published is false then nw:=nw+1;continue;end if;
   end if;
   if b.payment='credits' then perform public.credits_release(j.id,'My World: expired room generation');end if;
   update public.dc_wg_steps set status='abandoned',note='Picture could not be recovered. Review a new quote.' where id=j.id;
   update public.dc_wg_steps set status='cancelled' where batch_id=b.id and status='queued';
   update public.dc_wg_batches set state='cancelled' where id=b.id;
   nw:=nw+1;
  end loop;
 end loop;
 return jsonb_build_object('voice_recovered',nv,'picture_recovered',np,'room_recovered',nw);
end $$;
revoke all on function public.dc_world_reap_stalled() from public,anon,authenticated;
grant execute on function public.dc_world_reap_stalled() to service_role;
commit;
