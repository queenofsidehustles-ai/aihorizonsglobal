# Story Room retest, Dec 26 2026 (answer to RELEASE-CHECKLIST-DEC26.md on chatgpt/launch-safety-dec26)

Test site only: page 53f2bf9, studio-story v55, dreamcast v147. Live main is still a6ac654. Director off. No picture overwritten.
Test credits: 34 at the start, 0 left. Close-up 10, scene 3 HD 12, scene 4 HD 12.

| Reported | Cause | Fix | Result |
|---|---|---|---|
| Shoes beside the close-up | The studio really sent a cut-out of the shoes: a second tap moved it, and nothing checked it held a face. The approved "Malik" was invented from it | The cut-out is checked for one whole face before anything is held or paid. The card freezes. The left picture comes from the server | PASS live: shoes refused, right face shown |
| Faces changed | Wrong Malik reference (above); June's saved "face" was a full-body photo; Standard blends people | Only an approved cut-out or photo counts. Two or more people are made in HD | PASS by eye in scenes 3 and 4. Checker: scene 4 good; scene 3 said look closely at June once and could not judge Malik (side view) |
| June missing | Standard merged June into Ann | Numbered list of who is who, with clothes; HD | PASS: all three in both scenes |
| Ann "older" and "absent" | Two checks guessed separately who was who | Faces settle who is there first; the other check may not disagree | PASS live on the old scenes 1 and 2 |
| Clothes changed | An older failed picture was copied | The scene's own words set the clothes | PASS in scene 4. Scene 3 was made just before this fix: coat came out olive, not light tan |
| Warning only after refresh | Checks take about a minute and the page said nothing | "Checking..." on the card, then the answer replaces it | PASS live in scene 4 |

Not proved: Standard with one person using a clear close-up; a whole episode in HD; filming from these pictures; the ChatGPT wait message; real iPhone and Android.
Known limits: the checker missed scene 3's olive coat on its second look. It is a helper, not a guarantee.
Price: a scene with two or more people is now 12 credits instead of 3. Needs Monica's decision before release.
Automated: story_faces, story_places, story_price, shot_check, chatgpt_trip 45; browser: face step 68, story4 114, drama 81, story_told 40, money 50, guide 92, trip 26. All pass.

## Full episode, same day (Monica approved the new Malik, the HD price, and 300 test credits)

*The Box on the Step*, episode 3, made start to finish on the test site through the member buttons. Page 48765c3, studio-story v57 (a270591), dreamcast v147. Live main still a6ac654.

- Credits: 300 added through the test money page, 151 spent (3 HD pictures 36, 5 clips 115), 149 left. A 5-scene episode with three people from nothing: about 175.
- Pictures: all five show the same three people, clothes and porch. Clips: every line word for word; faces hold in the parts that are used.
- Finished file: 21.9 seconds, mp4, title, captions, ending. It was 44 seconds before the trim fix.

Found by doing it, and fixed:
1. Episodes never cut the quiet around a line (only product videos did). Now they do. episode_join 42/42, including a slow phone and the older recorder.
2. Short lines kept all 8 seconds: room noise and clicks passed for talking.
3. The clip check swapped Ann and June and raised a false alarm. It now looks at one frame at a time, in the part that is kept, and gives a warning a second look.
4. A face comparison with no answer counted as a pass. It is asked again, then said out loud.
5. "Film 0 of 5" with four clips done; "Filming in progress" when nothing was running; the message when joining stops was off screen.

Limits: the clip check caught last night's two bad clips, but the Efua one because of Malik, not Efua. Putting an episode together only works with the page in front. Two old scene scripts (4 and 5) were corrected by hand before filming: they were written before the new script rules.
Not proved: a brand-new 8-scene story end to end, Standard with one person, the ChatGPT wait message, a real iPhone and Android.

## Correction: Malik drifts in episode 3
The faces did not hold. Compared with his approved close-up, Malik's hair is longer and curlier in scenes 1 and 2, his hair changes during clip 3, and he is grayer and looks older in scenes 4 and 5. The check passed or skipped him because it does not score hair, treats a little and a lot of gray as equal, and skips side views. **Faces: failed.** Not ready for release. See `HANDOVER-CHATGPT-FACES.md`. No credits spent on this look.

## ChatGPT's face-hold branch, reviewed and on the test site
Merged `a08af7f` into `claude/director-combined`. `studio-story` v60 on test runs commit `67ecc54`. Not on live.
- Malik's three approved angles are saved through the new button.
- Fixed in review: the yes button in the new windows was white on white; old tests now go through the look-first step; new `face_review.py` 28/28 (desktop and phone sizes, pretend service).
- New checker, as delivered: caught every wrong Malik, but also flagged Ann and June in nearly every picture. Tuned from 20 pairs read twice. After: pictures 1, 4 and 5 and all five clips flagged on Malik; Ann and June 0 flags; picture 3 (the closest one) passes. One frame of a bad clip can still pass by itself, so both frames count.
- One new picture, scene 2, HD: 12 credits, 149 to 137. Malik's hair is short and neat again. Old picture kept at `e3-s2`. **Waiting for Monica's eyes. No clip made.**
- Known cost of the change: earlier scenes with people in them no longer set the place. In the new scene 2 the porch, the season and Malik's coat differ from the other scenes. Needs an empty picture of the place (Sets) or another answer before a whole episode.
- Not tested: a clip with the new angles, the other four scenes, a real phone.

## One clip with the approved angles
- Monica looked at the new scene 2 picture and said Malik looks better.
- First two tries refused before starting: `422 Images size exceeds limit`, 0 credits. The file was no bigger than before; the link was longer (629 characters, 543 for pictures that filmed). The face-hold branch had given new pictures a long name. New pictures now get a short unique name (`<user>/s/<job>`). `studio-story` v61, commit `2ceb2b8`. Filmed on the next try.
- Clip `e3-s2-deb67b18…`: 23 credits, 137 to 114. The earlier clip is kept.
- Malik holds from 0 to 3.5 seconds: hair, gray, face, age. The checker passes everyone in both frames.
- At about 3.75 seconds the clip cuts to Ann and June alone, although the prompt says no cuts. The episode keeps 1.76 to 3.43, so the cut is trimmed out. Early in that part Malik's head is partly past the edge of the frame.
- Not checked: the spoken words by ear, the clip inside a joined episode, a new picture made with the short name.

## All five pictures with the approved angles and one porch picture
Monica watched the new scene 2 clip: looks right and sounds right.
- Empty porch made with "Your sets": 3 credits, one fix 3. Its words were edited to match the new scene 2.
- Scenes 1, 3, 4, 5 made again, HD, 12 each. All worked first time. Balance 114 to 60. Old pictures kept.
- By eye: Malik, Ann and June hold in all five; Malik's tan coat and everybody's clothes hold; same porch in 1, 3, 4, 5. Scene 2 was made before the porch picture: its door handle is on the other side and the light is cooler.
- Checker: 1, 2, 3 and 5 pass. Scene 4 says look closely at Ann, because she is in side view and has no approved angles.
- For members: nothing makes them build the place first, and without it each scene draws its own porch. Has to be solved before release.
- Waiting for Monica's yes on the pictures, and credits for four clips (about 92).

## New story, start to finish through ChatGPT: "Table Nine" (no fixing by hand)
Fixes first: a place the story goes back to is made before its first scene picture, in the Studio (in the price) and in ChatGPT (every place, later episodes too); ChatGPT draws side views for everybody without them, saved after a yes; the cast page carries them; new scene pictures get short unique names from every door. `studio-story` v62, `dreamcast` v149, `studio-make` v142.
Live, series `64d4245f`, 0 credits so far:
- Story written in one go, clear, the three saved people in it. Saved.
- FAILED, then fixed: two or three spoken lines in one scene. The Studio kept one and the rest would have been lost. Now nothing is saved and the member is asked: a scene for every line, or trim. ChatGPT asked exactly that, she picks, five lines, saved right.
- "Make my pictures" with no place yet: the diner came first by itself.
- STOPPED: ChatGPT asks permission before saving the place and shows "Suspicious Instruction", because our tool descriptions told it when to call them. Descriptions reworded to say only what each tool does. An app that is already connected may need a refresh in ChatGPT to see them. Waiting for the owner's tap.
- Seen, not fixed: a story saved without a series id took over an old unfinished set of choices (genre Faith). `dram.py` "HD changes the total" fails, and failed before today.
- Not tested yet: side views in ChatGPT, scene pictures, filming.
- Owner tapped Allow once; the diner saved.
- Side views in ChatGPT: works, saves nothing before a yes. First try put Ann and June in one picture. Now one person at a time, and a two-row picture is refused.
- "Please create the picture now" drew a diner scene instead of Ann's side views. The go-ahead line now names the picture.
- Asked by name: Ann first came with four angles, right on the second try (left panel is front facing, both profiles there); June right first time (pearls instead of a plain T-shirt). `dreamcast` v152. 0 credits. Waiting for the owner's yes on both faces.
- Honest cost: four extra messages to get two people's side views. Too many for a member. Watch it with the new wording in a fresh chat.

## Fix character appearance (test site only)
Code `e6fd98a` on `claude/character-fix`, also on the test site branch `claude/director-combined` (this brought ChatGPT's `9936e61` page changes onto the test site too). `studio-story` v64. `dreamcast` and `studio-make` were changed in code but NOT put on the test server.
- Cause found: Malik's saved side views have almost none of the gray in his approved close-up. Table Nine scenes 3 and 5 look like the side views. The checker compared turned heads with those same side views. Side views are still not compared with the close-up when they are saved.
- The fix sends only the cut-out head and the approved close-up, never the side views. Hair and face are traced on the member's device (Google MediaPipe, no charge). Only the picked part goes back in.
- Tracing by eye: Malik (scenes 3 and 5), June, Ann's ponytail: right. Not tried: braids, hats, hair touching a hand.
- Live, once, scene 3, Malik, hair: 10 credits, 60 to 50. Only 0.9% of the picture changed, all of it in his hair. Scene 3 still shows the old picture. **Waiting for Monica's yes.**
- Filming: anybody the check called wrong, wasn't sure about or never looked at needs a yes by name, on the page and on the server. All five Table Nine pictures are unchecked right now. The refusal was not tried live with a real film request, to avoid paying if it failed.
- Tests: face_review 64/64, story_faces, story_places, story_price, story_studio_handoff pass. These fail the same way on `9936e61` without this work: chatgpt_trip, story_talk, story_told, story4, drama, story_face_step.
- Not tested: saving a fix and putting the old picture back on the live test server, Face and Both with a real picture, a real phone, a clip made from a fixed picture.

### Later: saved, and scene 5
- Monica said yes to scene 3. Saved through the button. The check scored Malik 96, a match.
- FAILED, then fixed (`c9106bd`, `studio-story` v65): the way back to the older picture was lost, because the database clears picture_check when the picture changes. It is now written in a second step. For scene 3 the missing note was added by hand in the test database. Back and forward again both work live.
- Scene 5, Malik, hair: 10 credits, 50 to 40. 0.8% of the picture changed. Not saved. **Waiting for Monica's yes.**

### Scene 5 saved, filming scene 3 did not start
- Monica said yes to scene 5. Saved. The check passes Malik (92) and June (92).
- Filming stop, live: the page keeps the yes off until June and Malik are ticked; the server refuses a film request without their names and charges nothing.
- NOT FILMED: the price window said "about 23, sometimes up to 45" and "about 17 left after", then the server refused with 40 credits, because it sets aside the full 45 first. Nothing was made or charged, balance 40. A member with 23 to 44 credits hits the same wall: the window must say 45 are needed to start.

### Scene 3 filmed (test site)
- 100 test credits added (ledger note says test only, approved by Monica). Clip 23 credits, 140 to 117. Clip `e1-s3-492e3561…`.
- **Malik: holds** in the nine frames looked at, 0 to 7.9 seconds: gray, hair length, face, age. The checker matches him in both of its frames.
- **June: FAILED.** The picture shows her from behind. From about 2 to 5 seconds she turns and has a different face (older, darker, curly hair). The film prompt told her not to turn. The checker flagged her, after the money was spent.
- Cause: anybody seen from behind in a talking picture can be given an invented face. The filming stop does not say so; it only asks "is this June?".
- Idea, not built: when somebody's back is to us, say so before the price and offer a closer shot without them. Free trial on scene 3: a crop at x335 y95 581x1033 leaves Malik alone. Not saved.
- Price window fixed (`4d5eba9`): says how many credits must be free (one clip 46, five clips 184) before her yes. face_review 74/74, and seen live.
- Not checked: the words and voice by ear.
