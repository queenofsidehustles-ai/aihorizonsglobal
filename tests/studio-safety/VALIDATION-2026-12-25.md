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

## Still open
- Live proof of the shot planner, then one Director film (filming is still off).
- Tap & Go pilots Everything Shower and Easy Pasta Night, and one with a real product.
- HD pictures are quoted at 8 credits and charged 9 to 12. `KIE_EST.gpt` is 10; kie.ai charged 12 to 15.
- A story is capped at 14 credits, but the two newest cost 27 and 40 kie credits (about 13 and 20 cents). At 40 the studio loses about 6 cents a story.
- Front door changed from white to black in one retake. Clothes can still change between episodes when the next one follows directly.
- "Just a Friend" episode 2, scenes 7 and 8: Malik's keys and watch change hands.
- iPhone and Android retest of the new code.

## Credits
383 test credits in this session, about $2.45 at kie.ai including picture checks. Balance 948 to 565.
