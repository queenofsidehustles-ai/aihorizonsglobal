-- Dec 29 2026: an HD choice (the engine behind ChatGPT pictures) for the talking picture. Additive; safe to run twice. Run after character_influencer_projects.sql.
-- Only a quote nobody has said yes to can change, so the price she sees is always the price of the picture she gets.
begin;
alter table public.dc_influencer_projects add column if not exists quality text not null default '' check (quality in ('','hd'));
create or replace function public.dc_influencer_quality(u uuid,r uuid,q text)
returns void language plpgsql security definer set search_path='' as $$
declare j public.dc_influencer_projects; n int;
begin
 if q is null or q not in ('','hd') then raise exception 'Confirm the current quote';end if;
 select * into j from public.dc_influencer_projects where id=r and user_id=u for update;
 if not found or not public.dc_voice_access(u,j.character_id) then raise exception 'Influencer unavailable';end if;
 if j.state<>'quoted' then raise exception 'Confirm the current quote';end if;
 n:=case when q='hd' then 16 else 4 end; -- kie.ai credits; HD is billed by size, 9 to 18 seen
 if j.payment='credits' then n:=greatest(1,ceil(n*0.5*j.markup)::int);end if;
 update public.dc_influencer_projects set quality=q,estimate=n,cap=case when j.payment='credits' then greatest(n*2,n+4) else 0 end where id=r;
end $$;
revoke all on function public.dc_influencer_quality(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.dc_influencer_quality(uuid,uuid,text) to service_role;
commit;
