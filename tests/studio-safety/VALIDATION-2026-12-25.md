# Paid validation, December 25, 2026 (test site only)

Branch `claude/director-combined`, test Supabase project `bmxlqgnutzwjaphqxrak`. Nothing was merged or deployed to production.
Started from `6f34aa4`. The test page matched that commit byte for byte, and all deployed functions matched it in effect.

## Made with real credits
| Test | Result |
| --- | --- |
| Talking clip (made before this session), "Remember the reason for the season." | Said once, 0 to 1.9s, silent after. Speech repair confirmed |
| Story Room, "The Box on the Step", episode 1: plan, 2 new characters, 5 pictures, 5 clips, joined | 44.9s episode saved. Every line word for word |
| Tap & Go pilot, Skin Prep Glow, no product | 5 timed moments in order, cream state carries over, no reset. The "plain" jar got made-up label text; the window appears only in the last shot |
| Shot planner, 4 live plans | All 4 rejected (0 usable). Repaired, NOT yet proven live: the daily limit of 6 plans was used up |

## Found and fixed
1. Shot planner rejected every real plan: it had to copy long states word for word. The server carries the state now, small slips are repaired, one second try with the reason. (`creative-plan`)
2. Story Room gave one porch three houses and changed Malik's clothes and even the man: places matched letter for letter. (`studio-story/places.ts`)
3. Clothes carry over from the last scene that shows the person. The writer names a color for every garment and one name per place.
4. The picture check said "Looks good" to the wrong man. It now compares skin tone, hair texture and clothes, reports "unsure" faces, and no longer complains that a starting picture doesn't show the finished action.
5. "MALIK" written on a box counted as Malik being in the picture.
6. Smooth cuts glided between scenes with different people. Same people only now.
7. Malik turned 15 years older when the camera moved in. Filming now says who each person is, and speakers face us in the starting picture. The words alone did not fix it; the clear starting face did.

## Second round (same evening, owner approved the limit reset and both price changes)
| Test | Result |
| --- | --- |
| Shot planner, 4 more live plans | First repair: 1 of 2 usable. After the second repair: 2 of 2, 7 to 9 seconds, her own idea in each |
| HD pictures | Quoted 12, held 12, charged 10 and 10 |
| Everything Shower with a real perfume bottle | Bottle true to the photo, but two bottles at 9 to 12s. Fixed, refilmed: one bottle in every sampled frame |
| Easy Pasta Night | One continuous sequence, pan to plate. No reset |
| Storyboards | "The Box on the Step" 3 copied the sample clothes from our own instruction and had a 30-word line. Both fixed. "The Key That Fits" 2: same room as episode 1, no sample outfit, every line under 10 words |

Prices on the test site: HD picture 12 credits, also the most she can be charged. Story "8 to 20 credits". Storyboards unchanged (about 3, up to 14).

## Third round: who is who (the owner watched "The Box on the Step" and took the wife for the daughter)
Our own checks had passed that episode. Now an outside reader does the judging (`_shared/ties.ts`, `dreamcast`):
- Before writing: the writer is told who fits as whom by age. The page warns when the people picked look like parent and child.
- The story: ages against ties, everybody picked has a part, a reader hunts for things that can't both be true, at most two repairs.
- The scenes: a "stranger" who gets only looks, actions and spoken words says who is who; a second reader checks the scenes against the plan (ending kept for the end, the reason heard). One rewrite with what was missed.

| Live test | Result |
| --- | --- |
| "Sold Without Me" | Not good enough: a man in two places, family ties that contradict, a made-up husband. Led to the fixes above |
| "The House He Sold", story | Clean on the first try. Efua and Malik married, Ann their daughter |
| Its episode 1, first plan | Clear but stiff: three "I'm your ..." lines, copied from a sample in our own rule. Sample removed |
| Second plan | The stranger missed 1, rewrite, 0 missed. But scene 4 gave away the ending |
| Third plan, "(final)" | Stranger 1 and plan reader 2 found, rewrite, 0 and 0. Five lines, 8 to 12 words |

The story writer's own wording rule (no roll call in the hooks) is tested with pretend data only. The saved story still has two such lines in its hooks; the scenes reword them. No pictures made: waiting for the owner to read it.
Credits: 45 (balance 257 to 212). Test project: `dreamcast` v137 at `47bbf13`.

## Fourth round: people who answer each other, and ChatGPT as the main place to create (owner's yes, Dec 25)
Compared scripts with another creator's ChatGPT plugin on the same idea and cast: theirs was better. Ours had one speaker telling us things in each scene, and rules that steered away from secrets and open endings. New rules, in our own words: `_shared/talk.ts`.
- Drama episodes are a conversation cut into shots: 8 / 10 / 12 scenes (cartoons, documentaries and one-voice stories stay 5 / 8 / 12). A new speaker is always a clean cut.
- ChatGPT: three story ideas, she picks or mixes, read-through, changes, and only then `save_series`. The script is approved before `save_storyboard`. Both saves run our free rules once (NOT SAVED YET).

| Live test, same idea and cast | Result |
| --- | --- |
| ChatGPT, whole trip to saved scenes ("Sold Behind My Back") | Worked first time. Three different ideas, mixed two, saved after approval, 8 scenes in the Studio. The check asked for one fix and it was made. 0 credits |
| Studio writer, story ("Sold Without Her") | Good opening and ending, but 333s and 52 kie credits (26c) for a 20 credit charge. Second paid repair now skipped for one small thing; that saving is not yet proven live |
| Studio, episode 1 | Real back and forth. The main scene writer ran out of room, the backup finished. Limit raised, picture words shortened |
| Studio, episode 2 after the fix | Main writer finished, both readers clean, but 298s |

Price of an episode under 1 minute on the test page, Standard pictures: 211 to 398 credits with 8 scenes. By the same prices 5 scenes would be about 133 at the low end.
Credits: 33 (balance 212 to 179). Test project: `dreamcast` v140 at `27e64d0`, `studio-story` v48 at `fdc6023`.
Not done: places and pictures from the new ChatGPT script, filming short back-and-forth scenes. `docu.py` "another genre undoes it" fails, and failed before this round too.

## Fifth round: pictures for "Sold Behind My Back", episode 1
- ChatGPT, 8 at once: first try returned nothing; second try faces good, but clothes copied from the cast page and Malik in profile while speaking. Fixed: each scene names its people, clothes and whose face we see (`sceneCard`), one scene at a time, nobody who is off camera.
- After the fix scenes 5, 6 and 7 came out right in the story's clothes (6 had a silly FORGED stamp; Ann's top in 7 is not her story outfit). Asked for three at once without the tool's words: wide, wrong people, not saved. Scene 8 drew Efua instead of Ann three times: the long chat had too much Efua in it.
- ChatGPT Plus ran into its picture limit once (a wait of a few minutes).
- Studio, Standard, 6 pictures at the same time in about a minute, 18 credits (179 to 161): faces small and far away, scene 3 has two SOLD signs, scene 2 kept the old jeans because the old picture was used for clothes. Not as good as ChatGPT's.
- Studio fixed (`studio-story` v49 at `fc1ddc6`): people off camera are not counted, medium shots are cut at the waist, each object only once. Second Standard round: clothes match, one sign, no false alarms, but people are still small and far away.
- HD, scenes 2 and 6 (10 and 11 credits): close, real emotion, right clothes and faces, no problems found by the check. HD is the one to use for drama. Not changed yet: the default is still Standard, and the page still quotes an episode with Standard pictures.
- Scenes 1, 3, 4 and 8 still need HD pictures. Credits for pictures: 57 (179 to 122).
- Filmed scenes 5 and 6 together on Veo, clean cut: both ready in 80 seconds, 46 credits (122 to 76). Transcript word for word: "It's already done. You can't change anything." and "That's not my signature! You forged it!" The trim keeps 0.6 to 3.67s and 0.3 to 3.25s. Faces and clothes hold.
- Scene 5: Veo dissolved to another shot from about 3.3s, so the last third of a second the trim keeps shows it. Not fixed yet. The film words should ask for one unbroken shot. Efua's knit is cream in 5 and a beige cardigan in 6 (one picture from ChatGPT, one from the studio).
- The owner caught drift in scene 5's first clip: Efua's back was to us, she turned, and Veo invented her face. Redone with Malik alone: picture made in a fresh ChatGPT chat with a cast page of only him and the rooms (no credits, needed one extra "create it now"), filmed again as one unbroken shot (23 credits, 76 to 53). Same face, clothes and room, no fade, every word right. He looks a little older after about 6s, which the trim cuts (keeps 0.7 to 4.6s).
- To build next, for every drama: a talking scene shows only the speaker; the film words ask for one unbroken shot; HD is the default; short episodes 6 to 8 scenes; "Filming in progress 2 of 8" becomes "2 of 8 scenes filmed"; filming a finished scene again should not ask about the kie.ai log.
- The owner then caught drift on Malik himself. Compared with his own sheet, she is right: the sheet shows a slim, long face, lean neck and gray temples. Scenes 1, 2 and 5 show a wider, heavier face; scene 5 is also younger with no gray. "Same face" above only meant the clip matched its own starting picture. Causes: his face on the sheet is tiny (about 120 pixels wide) and he has no saved close-up (`face_path` is empty); scene 5's rewritten words left out the gray. The studio's face check passed scene 2, so it is too forgiving. NOT fixed.
- To build: no drama pictures for somebody without a clear, approved close-up (make one from the sheet, she approves it); the close-up goes first to ChatGPT and the studio; the check compares face shape, build, age and gray with that close-up, side by side.
- BUILT (Dec 26, test site, commit 17a3f0e; studio-story v53, dreamcast v146). One real face per person: no realistic scene picture, here or in ChatGPT, until everybody in it has a close-up the member said yes to. The studio finds the face on the sheet; a big one is one free tap, a tiny one (Malik) needs a sharp close-up made from it (12 credits) or a photo.
- The first new face check FAILED live: asked about the whole scene, it copied the same words into both halves of its form and passed scenes 1, 2 and 5. Rebuilt: faces are cut out and compared side by side, and the studio decides from gray hair, weight of the face and age, because the model's own score is noisy (the same pair got 25, then 78).
- Live result on real pictures through the page's own code: Malik refused in scenes 1, 2, 4, 5 and in the scene 5 clip; Efua refused in scene 1 (three rounds out of three); Ann and the other Efua pictures pass. The first scene 5 clip, where Efua turned around and changed, is refused. Scene 6's clip says "look closely" at Efua. One false alarm seen in an earlier round (two pictures from Efua's own sheet), which would now only say "look closely".
- About 1 cent per picture for the check, paid by the studio. Clips take 20 to 90 seconds to check. Test credits unchanged: 53.
- NOT proven live yet: making the sharp close-up (costs credits), whether pictures made from it hold, the new "nobody turns around" filming rule, and the ChatGPT wait message.
- Smooth cuts, not fixed: scene 6 to 7 has the same speaker and shot name, so the page would glide into a picture where Ann suddenly appears. Turned off by hand for this test.

## Still open
- One Director film. Filming is still off (`DIRECTOR_RUN_TEST`) and needs the owner's yes.
- The 20-credit story cap is tested in code, not yet by a real story that reached it.
- Clothes carrying over from an episode whose words name every color: built, not yet seen in finished pictures.
- "The Box on the Step" episode 3 still holds the older scenes. Plan it again before making pictures.
- "Just a Friend" episode 2, scenes 7 and 8: Malik's keys and watch change hands.
- iPhone and Android check of the new code. Then production needs the same functions, with the owner's yes.

## Credits
First round 383, second round 308. Balance 948 to 257. About $4.50 at kie.ai in all.
