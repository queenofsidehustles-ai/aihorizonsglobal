# Microdrama, story first (test site only)

Built Dec 30 2026 on `claude/microdrama-story`, from `chatgpt/microdrama-test-dec30`. Replaces the one-pass writer. All rules are original. The regular Story Room writer and the live site are unchanged.

## What members do
1. **Your idea** (up to 4,000 characters, typed or spoken), cast, kind of story, ending, length. Sound and place are optional.
2. **Pick an idea**: five, each with who is wronged, who does it, the cruelty we see, what shifts, and the final picture.
3. **Read your story**: written like a scene. Change a line free, or have it rewritten. One step back is always kept.
4. **Make your clips**: every picture and clip is priced and approved by itself.
5. **Finish**, then make the next part, which remembers the last one.

## Where things are
- Rules, checks, seconds and clip planning: `supabase-functions/_shared/microstory.mjs`
- Server: `supabase-functions/microdrama-story`, deployed to the test project only
- Page: `hq/microdrama.js`; joining, narration and names in `hq/index.html`
- Filming is unchanged: `studio-story` with cast sheets, on the test function `studio-story-microdrama`
- Free tests: `microstory.mjs`, `microstory_page.py`, `microdrama_quality.mjs`, `castfilm.mjs` in `tests/studio-safety`

## How it stays reliable
- The writer never does arithmetic. The code sets the seconds, groups moments into 4 to 15 second clips with three people at most, and trims camera words to the 3,000-character filming limit. Approved lines are never cut.
- The writer follows one formula (`FORMULA` in `microstory.mjs`): somebody is wronged, we see the cruelty, something shifts, the viewer judges. It is Monica's own method in our words. She chose it over our earlier rules on Dec 30. Do not add rules on top of it.
- If the code finds a fault, the story is repaired once.
- One paid step at a time, each with its own hold. Up to 20 credits are approved once per story; more has to be approved again.
- A failed step keeps everything, returns the credits, and saves the reason and the provider's cost in the draft (`choices.microdrama.log`), never the story text.

## Limits
- Adult characters only. Clips get their voices from the video engine, so voices can differ from clip to clip; narration uses one saved voice.
- The next part keeps the place and clothes in words, not as a picture.
- "The Last Key" (Dec 30) is kept in the tests as a story that must fail.
