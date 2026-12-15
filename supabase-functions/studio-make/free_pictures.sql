-- Free first pictures: a new member's first 3 pictures are paid by the studio.
-- Counted in their own table, so deleting a character never resets the count. Only the server can read or write it.
create table if not exists public.free_pictures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists free_pictures_user on public.free_pictures (user_id);
create index if not exists free_pictures_day on public.free_pictures (created_at);
alter table public.free_pictures enable row level security;
revoke all on public.free_pictures from public, anon, authenticated;
grant select, insert, update, delete on public.free_pictures to service_role;

-- Takes one free picture if she has any left and the studio is under its daily limit. One at a time, so double taps can't sneak past.
create or replace function public.claim_free_picture(p_user uuid, p_each int, p_day int) returns uuid
language plpgsql security definer set search_path to '' as $f$
declare got uuid;
begin
  perform pg_advisory_xact_lock(hashtext('free_pictures'));
  if (select count(*) from public.free_pictures where user_id = p_user) >= p_each then return null; end if;
  if (select count(*) from public.free_pictures where created_at > now() - interval '24 hours') >= p_day then return null; end if;
  insert into public.free_pictures(user_id) values (p_user) returning id into got;
  return got;
end $f$;
revoke all on function public.claim_free_picture(uuid,int,int) from public, anon, authenticated;
grant execute on function public.claim_free_picture(uuid,int,int) to service_role;
