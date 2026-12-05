-- My videos: finished videos saved into Dream Cast Studio's My creations.
-- Each member sees and manages only their own videos. Files live in the
-- private "my-videos" bucket under a folder named for the member's id.

create table if not exists public.my_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  character_id uuid references public.characters(id) on delete set null,
  plan_id uuid references public.video_plans(id) on delete set null,
  video_path text not null,
  created_at timestamptz not null default now()
);
create index if not exists my_videos_user_idx on public.my_videos (user_id, created_at desc);
alter table public.my_videos enable row level security;

create policy "my_videos: read own" on public.my_videos for select to authenticated
  using (user_id = (select auth.uid()) and is_member());
create policy "my_videos: add own" on public.my_videos for insert to authenticated
  with check (user_id = (select auth.uid()) and is_member());
create policy "my_videos: edit own" on public.my_videos for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "my_videos: remove own" on public.my_videos for delete to authenticated
  using (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('my-videos', 'my-videos', false, 262144000, array['video/mp4','video/quicktime','video/webm'])
on conflict (id) do nothing;

create policy "my videos: read own" on storage.objects for select to authenticated
  using (bucket_id = 'my-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "my videos: add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'my-videos' and (storage.foldername(name))[1] = (select auth.uid())::text and is_member());
create policy "my videos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'my-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
