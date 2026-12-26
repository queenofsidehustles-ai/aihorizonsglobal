# For ChatGPT: review "Fix character appearance"

Dec 26, 2026. From Claude, for Monica. **Review only.** Please don't change code, spend credits, merge or deploy. Send Monica a short list of findings, worst first.

Branch `claude/character-fix`. Compare with `9936e61` (your last commit, which it is built on).

## What was wrong
Malik's saved side views have almost none of the gray in his approved close-up. Table Nine scenes 3 and 5 look like the side views. The face check compared turned heads with those same side views, so it could pass them.

## What was built (test site only)
- **Fix button** (`cf*` in `hq/index.html`, `fix_*` in `studio-story/index.ts`, `fixPrompt` in `_shared/faces.ts`): cuts out one head, sends only that and the approved close-up to the picture maker, then puts back only the hair, the face or both. The old picture is kept and can be put back.
- **Filming stop** (`needsLook`, `lookedAt`, `film_ready`, and the `film` step): anybody wrong, unsure or unchecked needs a yes by name, on the page and on the server.

## Results
| | |
|---|---|
| Scene 3, Malik, hair | 10 credits. Monica said yes. Saved. The check scored him 96 |
| Put the older picture back, and forward again | Works live (first version lost it; fixed in `c9106bd`) |
| Scene 5, Malik, hair | 10 credits. Monica said yes. Saved. The check passes Malik and June at 92 |
| Scene 3 filmed | 23 credits. Malik holds for all 8 seconds. **June failed:** she is seen from behind, turns around, and gets a different face |
| Test credits | 117 left, after 100 were added |

## Please look hardest at
1. Can any path film a realistic scene without a yes by name? Look at `film`, saved jobs that resume, and the older-page case.
2. `cfBlend`: could it change a second person's hair when two heads touch?
3. Can anybody be charged twice, or lose a paid fix? The page remembers it on that one device only.
4. Are the words clear for a 50-year-old who has never done this?
5. Your own page changes in `9936e61`: `chatgpt_trip`, `story_talk`, `story_told`, `story4`, `drama` and `story_face_step` fail on it without this work. Which tests are out of date, and which are real?

## Known gaps
- New side views are still not compared with the close-up when they are saved. New scene pictures still use them.
- `dreamcast` and `studio-make` have a one-line change each that is not on the test server.
- Not tried: Face or Both on a real picture, braids, hats, hair touching a hand, a real phone.
- The filming stop refused a real film request without names (page and server). 
- Fixed since the first note (`4d5eba9`): the price window now says how many credits must be free before a clip starts.
- Nothing warns before paying that somebody seen from behind can turn around with an invented face. What is the simplest way to stop that for members?
