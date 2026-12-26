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

## Still open
- One Director film. Filming is still off (`DIRECTOR_RUN_TEST`) and needs the owner's yes.
- The 20-credit story cap is tested in code, not yet by a real story that reached it.
- Clothes carrying over from an episode whose words name every color: built, not yet seen in finished pictures.
- "The Box on the Step" episode 3 still holds the older scenes. Plan it again before making pictures.
- "Just a Friend" episode 2, scenes 7 and 8: Malik's keys and watch change hands.
- iPhone and Android check of the new code. Then production needs the same functions, with the owner's yes.

## Credits
First round 383, second round 308. Balance 948 to 257. About $4.50 at kie.ai in all.
