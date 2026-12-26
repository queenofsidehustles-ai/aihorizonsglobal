# Handover for ChatGPT: Malik's face and hair still drift

Dec 26, 2026. From Claude, for Monica. Start from branch `claude/director-combined`.

## The job
One saved person must look like the same person in every picture and clip of a Story Room episode: same face, hair length, hair texture, amount of gray and age. Malik does not. Find out why, fix it, and prove it.

My earlier report said the faces held in this episode. That was wrong. Monica saw the drift; the Studio's own check passed it.

## What is wrong (episode "The First Letter")
Evidence: `Malik in every scene.jpg` (Monica will attach it). First column is his approved close-up. Then, per scene: the picture, the middle of the kept clip, the end of the kept clip.

Approved Malik: early 40s, lean face, short neat hair, a touch of gray at the temples only.

| Scene | Picture | Clip |
|---|---|---|
| 1 | Hair longer and curlier | Same wrong hair |
| 2 | Hair longer and curlier | Same, with more gray showing at the side |
| 3 | Closest to him: short, neat | Hair turns fuller and more textured |
| 4 | Curly, much more gray, looks older | Same wrong hair and age |
| 5 | Curly, gray up the side | Same. At the end he looks older and fuller in the face |

So the drift starts in the PICTURE in scenes 1, 2, 4 and 5. In scene 3 the video maker added it.

## Confirmed in the code
1. **The face comparison does not score hair length or texture.** `COMPARE` in `supabase-functions/_shared/faces.ts` also tells the checker that matching hair proves nothing.
2. **A little gray and a lot of gray count as the same.** `compared()` only reacts to none against some.
3. **Side views are never compared.** `fcSee` in `hq/index.html` accepts only `front` and `turned`. Malik is in side view in much of this episode. He was saved as "couldn't check" for the scene 3 picture and for clips 1 and 3.
4. **"Couldn't check" does not stop filming.** It is only a small note. Scene 4's picture has no saved picture check at all, and it was still filmed.
5. **The only close-up is from the front.** The character sheet goes to the picture maker too, but the faces on it are small, and on Malik's he is smiling.
6. **The Veo video maker gets the scene picture and words, not his close-up or sheet.** A wrong picture stays wrong, and a head turn is invented. See the `film` action in `supabase-functions/studio-story/index.ts`.

## Likely, not proven
- With no clear side view, the picture maker guesses his hair from the side.
- His saved words ("short black hair with a touch of gray at the temples") say nothing about texture, and may be pushing the gray up.
- Three people in one frame leaves less detail for each face.
- Scenes may copy a drifted Malik from an earlier scene picture. Check how earlier pictures are used in `studio-story/index.ts`.

## What to try, in this order
1. **Free, inside ChatGPT:** from his approved close-up, make a matching three-quarter view and a side view. Same hair, gray and age. Show Monica all three before anything uses them.
2. **Free, inside ChatGPT:** make scene 1 with only the front close-up, then with all three views. Compare the hair. This shows whether missing angles are the main cause. It is a clue, not proof, because the Studio's own setup may behave differently.
3. Tighten his words: hair length, texture, exactly where the gray is, face shape.
4. Fix the check: score hair length, texture and amount of gray, and compare a side view with a side view.
5. Make "couldn't check" and "never checked" ask the member to look and say yes before a clip is paid for.
6. If three-person frames still drift, test one or two people per shot.

Make the fix work for any character, not just Malik.

## Already tried, so you don't repeat it
- One yes/no question about the whole picture: passed three wrong Maliks.
- Cutting out faces and comparing them side by side: better, catches wrong age, weight and missing gray. Misses hair.
- HD for scenes with two or more people: stopped June turning into Ann. Did not fix Malik's hair.
- A new front close-up from his real sheet face, approved by Monica: better face, hair still drifts.

## How we know it passes
- The new check flags the wrong pictures here (1, 2, 4, 5) and the scene 3 clip.
- It does not flag true matches: his close-up against his sheet face, plus Ann and June where they are right.
- Five new pictures, then five new clips, all show the approved Malik. No side view is skipped.
- Monica looks at the side-by-side and says yes. **Her eyes decide, not the checker.**

Report each line as passed, failed or not tested.

## Who does what
- **ChatGPT:** work on a new branch, `chatgpt/face-hold`, cut from `claude/director-combined`. For this job you may change `_shared/faces.ts`, the picture, film and face parts of `studio-story/index.ts`, the face-check parts of `hq/index.html` (`fc*`, `vc*`, `pcCheck`, `rf*`), and their tests in `tests/studio-safety/`. This replaces the "do not touch" line in `HANDOVER-CHATGPT.md` for these parts only.
- **Claude:** leaves those parts alone until you hand back. Then reviews, puts it on the test site and runs the paid retest.

## Rules
- Test site only. Do not touch `main` or the live database `npomhoaxigydsxgqziwd`. The test database is `bmxlqgnutzwjaphqxrak`.
- The Director stays off. No new features.
- Do not overwrite existing pictures or clips. Save new ones beside them.
- Ask Monica before spending credits, and write down what was spent. The test wallet has 149. Five HD pictures and five clips cost about 175.
- Do not copy text from the Julieverse plugin.
- Say what you did not test. Never call it fixed because the checker passed.

## Where things are
- Test site: https://claude-director-combined.aihorizonsglobal.pages.dev/hq/#story
- Series "The Box on the Step": `f0a91000-dc10-454d-b5db-d60ce11bb4ca`, episode 3
- Malik's character id: `5fd3b4fd-24b0-4dd5-8d05-c992570e371b`
- Tests: `tests/studio-safety/story_faces.cjs`, `story_face_step.py`, `story4.py`
- Full record: `tests/studio-safety/VALIDATION-2026-12-26.md`

## Hand back
Branch and commit, what caused it, what changed, the pass list above, a side-by-side picture, and credits spent.
