# Dream Cast: handover to ChatGPT (Dec 25, 2026, night)

Repo `queenofsidehustles-ai/aihorizonsglobal`. Work branch `claude/director-combined`. Live site is `main` at `a6ac654` and has none of this yet.
Claude is working on Story Room right now. You take the rest of the master plan below. The owner is not technical: write to her in short, plain sentences.

## Rules
- Never merge to `main`, deploy, change a database, or switch on filming. The owner gives final approval for each.
- Spend no credits and make no pictures or videos.
- No new features. Report what you verified and how. If you only read the code and did not run it, say so.
- Never commit to `claude/director-combined`. If you change a file, use your own branch from it: `chatgpt/release-review`.
- Off limits, Claude is editing them: `supabase-functions/dreamcast/`, `supabase-functions/studio-story/`, `supabase-functions/_shared/hooks.ts`, `ties.ts`, `talk.ts`, every `story_*` and `chatgpt_trip` test, and the Story Room parts of `hq/index.html` (names starting with `sr`).

## Your jobs, in this order
1. **Money check (read only).** `_shared/wallet.ts`, `studio-make/index.ts`, `studio-make/director.ts`, `creative-plan/index.ts`, and the price code in `hq/index.html`. For each paid button: is the price shown the most she can be charged, are credits held once, returned when something fails, and never charged twice (double tap, lost internet, page closed, retry)? Known already: an in-studio story can cost the owner about 26 cents while the member pays 20 credits.
2. **Everything except Story Room.** Compare `main` with the branch for Tap & Go (`hq/ready/data.js`, `studio-make/ready.ts`), Create, Product Video, `hq/agent.js`, `hq/create-content.js`. List what a member will notice, and anything that could break for members who are in the middle of something.
3. **Dramatina's Director.** Filming is off (`DIRECTOR_RUN_TEST`) and stays off. Read the path from her request to the finished video. Write a one-page pass or fail sheet for the single paid test film (up to about 155 credits, needs the owner's yes): what to look at, and what would make us stop.
4. **Release and undo plan.** The exact order for the live site: SQL first or not, which functions, then the page. Include `supabase-functions/sql/story_director_return_dec25.sql`: say what it does and how to tell if it was already run. Then how to go back if something breaks. Plan only.
5. **Phone check for the owner.** One short list for iPhone and one for Android: tap this, you should see that. Third-grade words, 10 steps at most each. `hq/phone-test/index.html` may help.
6. **One small fix, on your own branch.** `tests/studio-safety/docu.py` fails "another genre undoes it" on desktop and phone. It failed before tonight's work too. Find out if the page or the test is wrong, and fix the right one.

## What is already tested
See `tests/studio-safety/VALIDATION-2026-12-25.md`. Do not repeat it. The tests in `tests/studio-safety/` use a pretend database and cost nothing; `README.md` there explains each.

## What to hand back
One report, most serious first. For each problem: what happens to the member, the file and line, how you know, and the smallest fix. End with one line: ready to release (apart from Story Room), or not, and why.
