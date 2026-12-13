-- Picture check results stay on the scene card. Applied 2026-12-12.
alter table public.story_scenes add column if not exists picture_check jsonb;
comment on column public.story_scenes.picture_check is 'Last picture check for the picture on this card: {good, problems, checked, at}. Cleared whenever a picture is saved or its wording changes.';
create or replace function public.story_scenes_clear_check() returns trigger language plpgsql set search_path to 'public' as $$
begin new.picture_check := null; return new; end $$;
-- "update of" fires when the column is in the SET list, even if the path is the same (a remade picture keeps its path).
drop trigger if exists story_scenes_clear_check on public.story_scenes;
create trigger story_scenes_clear_check before update of picture_path, picture_prompt on public.story_scenes for each row execute function public.story_scenes_clear_check();
