-- Dec 20, 2026: a character's biography (who she is, backstory, personality), saved from ChatGPT or typed in the Studio.
-- Story writing uses it so she acts like herself. Safe to run more than once. TEST first, then LIVE on "deploy it".
alter table public.characters add column if not exists bio text;
alter table public.characters drop constraint if exists characters_bio_len;
alter table public.characters add constraint characters_bio_len check (bio is null or char_length(bio) <= 12000);
