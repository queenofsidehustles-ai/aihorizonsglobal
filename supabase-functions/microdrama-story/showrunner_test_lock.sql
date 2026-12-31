-- TEST PROJECT bmxlqgnutzwjaphqxrak ONLY. Requires deployment approval.
-- Existing columns/RLS unchanged. Protect approved Showrunner facts and script even from
-- another legacy update route. Normal Story Room rows and media metadata are unaffected.
create or replace function public.guard_showrunner_story()
returns trigger language plpgsql set search_path = '' as $$
declare
  old_m jsonb;
  new_m jsonb := new.choices->'microdrama';
begin
  if tg_op = 'UPDATE' then
    old_m := old.choices->'microdrama';
  end if;
  if new_m->>'source' = 'showrunner'
     and current_user not in ('service_role','postgres','supabase_admin')
     and (tg_op = 'INSERT' or old_m is distinct from new_m) then
    raise exception 'Showrunner story changes must use the verified server route';
  end if;
  if old_m->>'source' = 'showrunner'
     and old_m->'showrunner'->>'version' = '1' then
    if new_m->>'source' is distinct from 'showrunner'
       or new_m->'showrunner' is distinct from old_m->'showrunner'
       or new_m->'story' is distinct from old_m->'story'
       or new_m->'settings' is distinct from old_m->'settings'
       or new_m->'castIds' is distinct from old_m->'castIds'
       or new_m->'storyLocked' is distinct from old_m->'storyLocked'
       or new.story is distinct from old.story
       or new.cast_list is distinct from old.cast_list
       or new.user_id is distinct from old.user_id
       or new.id is distinct from old.id
       or new.status is distinct from old.status then
      raise exception 'Approved Showrunner story is locked. Start a new draft to revise.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists lock_showrunner_approved on public.story_series;
create trigger lock_showrunner_approved before insert or update on public.story_series
for each row execute function public.guard_showrunner_story();
