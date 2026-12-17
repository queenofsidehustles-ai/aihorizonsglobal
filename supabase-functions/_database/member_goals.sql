-- One question on Home: "What do you want to make content for?" One answer per member, and she can change it.
-- Private: a member sees only her own answer, the host sees all. host = true keeps Monica's own test answers out of the counts.
create table if not exists public.member_goals (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  goal text not null check (goal in ('business','brands','page','unsure')),
  words text check (char_length(words) <= 300),
  host boolean not null default public.is_admin(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.member_goals enable row level security;
revoke all on public.member_goals from public, anon, authenticated;
grant select on public.member_goals to authenticated;
grant insert (goal, words), update (goal, words, updated_at) on public.member_goals to authenticated;
drop policy if exists "goals: read own, host reads all" on public.member_goals;
create policy "goals: read own, host reads all" on public.member_goals for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists "goals: answer once" on public.member_goals;
create policy "goals: answer once" on public.member_goals for insert to authenticated with check (user_id = (select auth.uid()) and public.is_member());
drop policy if exists "goals: change own" on public.member_goals;
create policy "goals: change own" on public.member_goals for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
