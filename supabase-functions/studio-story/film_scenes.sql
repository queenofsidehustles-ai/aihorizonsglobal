-- Film it here (Dec 2026): each Story Room scene can hold a moving clip made in the studio.
-- Run once in the Supabase SQL editor before deploying studio-story.
alter table public.story_scenes add column if not exists clip_path text;
