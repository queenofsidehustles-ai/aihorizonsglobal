-- Every paying member gets My World and My Voice, now and automatically from here on.
-- A problem here must never stop a sign-up or a purchase, so errors are logged and passed over.
create or replace function public.dc_world_enroll_member()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 begin
  if tg_table_schema='auth' then
   insert into public.dc_world_preview_members(user_id)
   select new.id where new.email_confirmed_at is not null
    and exists(select 1 from public.member_allowlist a where a.email=lower(new.email))
   on conflict do nothing;
  else
   insert into public.dc_world_preview_members(user_id)
   select u.id from auth.users u where lower(u.email)=lower(new.email) and u.email_confirmed_at is not null
   on conflict do nothing;
  end if;
 exception when others then raise warning 'Studio access was not added: %',sqlerrm;
 end;
 return new;
end $$;
revoke all on function public.dc_world_enroll_member() from public,anon,authenticated;
drop trigger if exists dc_world_enroll_member on public.member_allowlist;
create trigger dc_world_enroll_member after insert or update of email on public.member_allowlist for each row execute function public.dc_world_enroll_member();
drop trigger if exists dc_world_enroll_member on auth.users;
create trigger dc_world_enroll_member after insert or update of email,email_confirmed_at on auth.users for each row execute function public.dc_world_enroll_member();
insert into public.dc_world_preview_members(user_id)
select u.id from auth.users u join public.member_allowlist a on a.email=lower(u.email) where u.email_confirmed_at is not null
on conflict do nothing;
