-- Product Video round one: its own price, the automatic picture check and one free remake per part. Apply to TEST first.
-- Until product_markup is set, Product Video keeps the studio's normal prices.
alter table public.credit_settings add column if not exists product_markup numeric check (product_markup is null or product_markup between 1 and 10);

alter table public.product_video_slots
  add column if not exists check_result jsonb,
  add column if not exists remade boolean not null default false,
  add column if not exists prev_job uuid,
  add column if not exists prev_shoot uuid;

-- One free remake, only after the studio's own check said this exact picture is wrong. Decided here, so no page or
-- second device can ask for two.
create or replace function public.pv_account_remake(p_user uuid,p_product uuid,p_character uuid,p_signature text,p_slot text,p_old uuid,p_new uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.product_video_slots%rowtype;
begin
  select * into s from public.product_video_slots
  where user_id=p_user and product_id=p_product and character_id=p_character
    and signature_hash=encode(sha256(convert_to(p_signature,'UTF8')),'hex') and slot=p_slot for update;
  if not found or s.signature<>p_signature then return jsonb_build_object('error','conflict'); end if;
  if s.remade and s.prev_job=p_old then return jsonb_build_object('job_id',s.job_id,'claimed',false); end if;
  if s.remade or s.state<>'done' or s.job_id<>p_old then return jsonb_build_object('error','used'); end if;
  if s.check_result is null or s.check_result->>'job'<>p_old::text
     or (s.check_result->>'match')::boolean is distinct from false or (s.check_result->>'sure')::boolean is distinct from true then
    return jsonb_build_object('error','not_needed');
  end if;
  update public.product_video_slots set prev_job=s.job_id,prev_shoot=s.shoot_id,job_id=p_new,state='reserved',shoot_id=null,remade=true
  where user_id=p_user and product_id=p_product and character_id=p_character and signature_hash=s.signature_hash and slot=p_slot;
  return jsonb_build_object('job_id',p_new,'claimed',true);
end $$;

-- The free remake itself didn't work: the first picture comes back and the free remake is still hers.
create or replace function public.pv_account_unremake(p_user uuid,p_job uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  update public.product_video_slots set job_id=prev_job,shoot_id=prev_shoot,state='done',remade=false,prev_job=null,prev_shoot=null
  where user_id=p_user and job_id=p_job and remade and state='reserved' and prev_job is not null;
  return found;
end $$;
revoke all on function public.pv_account_remake(uuid,uuid,uuid,text,text,uuid,uuid),public.pv_account_unremake(uuid,uuid) from public,anon,authenticated;
grant execute on function public.pv_account_remake(uuid,uuid,uuid,text,text,uuid,uuid),public.pv_account_unremake(uuid,uuid) to service_role;

-- The picture check is counted with the studio's other AI use, for the cost report.
alter table public.studio_ai_usage drop constraint if exists studio_ai_usage_kind_check;
alter table public.studio_ai_usage add constraint studio_ai_usage_kind_check check (kind = any (array['series','board','agent_plan','agent_check','pv_check']));
