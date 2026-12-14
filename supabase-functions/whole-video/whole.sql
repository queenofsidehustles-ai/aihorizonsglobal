-- Make the whole video: the studio makes every scene picture and clip while the member's page is closed.
create table if not exists public.viral_wholes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  character_id uuid,
  video_ref text,
  title text not null,
  scenes jsonb not null,
  status text not null default 'pictures' check (status in ('pictures','clips','join','joined','failed')),
  error text,
  video_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists viral_wholes_active on public.viral_wholes (status) where status in ('pictures','clips');
alter table public.viral_wholes enable row level security;
create policy "viral_wholes: read own" on public.viral_wholes for select using (user_id = (select auth.uid()));
create policy "viral_wholes: finish own" on public.viral_wholes for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and status in ('joined'));

-- Her kie.ai key, locked, only while her whole video is being made. Deleted when it's done or stops. No member access at all.
create table if not exists public.whole_keys (
  whole_id uuid primary key references public.viral_wholes(id) on delete cascade,
  enc text not null,
  created_at timestamptz not null default now()
);
alter table public.whole_keys enable row level security;
revoke all on public.whole_keys from anon, authenticated;

create or replace function public.whole_call() returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://npomhoaxigydsxgqziwd.supabase.co/functions/v1/whole-video',
    headers := jsonb_build_object('content-type','application/json','x-cron-key',(select cron_key from public.hot_private where id=1)),
    body := jsonb_build_object('action','tick'),
    timeout_milliseconds := 120000);
end $$;
revoke all on function public.whole_call() from public, anon, authenticated;

insert into public.app_secrets(name, value, updated_at)
select 'WHOLE_KEY_SECRET', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), now()
where not exists (select 1 from public.app_secrets where name = 'WHOLE_KEY_SECRET');

select cron.schedule('whole-tick', '* * * * *', $c$select public.whole_call() where exists (select 1 from public.viral_wholes where status in ('pictures','clips'))$c$);
