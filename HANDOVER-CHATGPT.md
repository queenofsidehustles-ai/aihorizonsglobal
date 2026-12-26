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

---

# Part 2: ideas to bring in from the Julieverse class (plan only)

Start this after Part 1's money check. The owner bought this class. Its ChatGPT plugin, FACELESS INCOME HUB, is connected in her Nana Yaw Lewis ChatGPT account, so you can use it there the way a member would.
**Learn how it works, never copy it.** No prompts, wording, names, or question lists from it go into our product or this repo. Everything we make is written fresh. Do not paste its files here.
**Do not build any of this yet.** She approves a short list first.

What Claude has seen so far: the micro drama tool in full (its lessons are already in Story Room), and only the opening pages and outline of the UGC, creator, transition and commercial tools. Check the rest yourself.

| Idea, in our own words | Look at in Dream Cast | The question to answer |
|---|---|---|
| **UGC:** the member chooses face or no face, the kind of review, and what she wants viewers to do, before anything is made | UGC Brief, Product Video (`pv*` in `hq/index.html`) | Which of these do we already ask? What is the fewest number of taps? |
| **UGC:** no product claim is ever made up | `product_claims` test, `studio-make` | Is it true everywhere, or only in Product Video? |
| **Filming:** each clip is planned in timed beats, one action in each, with the words and sounds that go with it | `creative-plan/index.ts`, Tap & Go in `hq/ready/data.js` | Which templates have too much happening in one clip? |
| **Filming:** the total time has to fit the actions. If not, make it longer or show less | `creative-plan` | Do we check this, and do we tell the member in plain words? |
| **Transitions** (try-on, makeup): write down how things look at the start, what changes, how they look at the end, and what must not change | Lip combo, try-on, Closet | Would this fix the outfit that changed halfway in Dramatina's first reel? |
| **Transitions:** count every product and every application, so none is skipped | Lip combo, Complete the look | Do we count them? |
| **Approve first:** a small plan the member says yes to, then pictures, then film | Tap & Go, Product Video, Dramatina | Where do we spend credits before she has seen what she is getting? |
| **Commercials:** one product, one promise, one feeling | Movie Trailers, My business | Worth adding, or already covered? |

## Filming lessons from our own tests tonight (true for every tool, not only Story Room)
- Start with the speaker's whole face clear. If someone's back is to us and they turn around, the video maker invents a face. That is where drift came from.
- Best for talking: one person in the shot, then cut to the other person.
- Ask for one unbroken shot. Otherwise it can fade to a new angle halfway through.
- Clothes: say each piece and color for every scene. A character sheet's own outfit gets copied if we don't.
- HD pictures held faces and feeling much better than Standard.

## Hand back
A list of no more than 8 ideas, best first. For each: what the member gets, whether we already have it, how big the work is (small, medium, large), whether it changes what a video costs, and the risk. Mark the three you would do first and say why. Leave out anything Dream Cast already does well.
