-- LIVE since Dec 15, 2026. When a member's access is removed (refund, dispute or by hand),
-- her private ChatGPT link and report code stop working too.
create function public.member_access_removed() returns trigger language plpgsql security definer set search_path to '' as $f$
declare uid uuid;
begin
  for uid in select id from auth.users where lower(email) = lower(old.email)
    and lower(email) not in ('queenofsidehustles@gmail.com','sosaidemo@gmail.com')
    and not exists (select 1 from public.member_allowlist m where m.email = lower(old.email))
  loop
    delete from public.dreamcast_keys where user_id = uid;
    delete from public.member_report_keys where user_id = uid;
  end loop;
  return null;
end $f$;
revoke all on function public.member_access_removed() from public, anon, authenticated;
create trigger member_access_removed after delete on public.member_allowlist for each row execute function public.member_access_removed();
