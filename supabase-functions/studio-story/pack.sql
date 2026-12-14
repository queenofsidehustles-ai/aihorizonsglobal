-- Expression pack (Dec 2026): 25 pictures of one character (8 face angles, 9 expressions, 8 full-body angles),
-- made on the member's own kie.ai key. Scene pictures use the matching one as an extra face reference.
-- Run once in the Supabase SQL editor BEFORE deploying this studio-story version.
alter table public.characters add column if not exists pack jsonb not null default '{}'::jsonb;
comment on column public.characters.pack is 'Expression pack: {slot: storage path in scene-pictures}. Slots are listed in studio-story/index.ts (PACK).';

-- Saves one pack picture without overwriting the others (pictures finish at the same time). Server only.
create or replace function public.pack_put(cid uuid, uid uuid, slot text, path text) returns void
language sql security definer set search_path to 'public' as $$
  update public.characters set pack = coalesce(pack, '{}'::jsonb) || jsonb_build_object(slot, path)
  where id = cid and user_id = uid;
$$;
revoke all on function public.pack_put(uuid, uuid, text, text) from public, anon, authenticated;
