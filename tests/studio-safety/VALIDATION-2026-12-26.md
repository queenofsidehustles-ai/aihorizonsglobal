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
