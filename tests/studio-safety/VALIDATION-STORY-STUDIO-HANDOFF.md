# Story Room → Studio handoff

The normal member experience starts in Dream Cast, opens ChatGPT to write and approve the story, saves the written first-episode scene cards along with the story, and returns to Studio for cast, locations, scene pictures, filming and assembly. Studio prepares recurring locations automatically, offers a picture batch with a single-picture option, and asks for one review of the selected picture versions before filming. ChatGPT picture production and character side views remain opt-in. Existing storyboard replacements require approval.

## No-credit validation
- Run `node tests/studio-safety/story_studio_handoff.cjs`: ten mocked checks passed locally, including parsing all Studio scripts, preserving approved dialogue, handoff and recovery, optional side views, automatic recurring location and five-picture batch, and exact picture-version review before filming.
- New full desktop/phone mock workflow: `python3 tests/studio-safety/story_studio_handoff.py`. Python files compile, but browser tests have not been run; the local environment lacks an executable Chromium browser. Existing browser regression suite has not been run.
- No live generation, purchase, deployment, database changes or member data edits were made.

## Before launch
Review and integrate on the existing test branch, deploy only the test frontend and Dream Cast function through the established release process, and run the desktop/phone browser tests and regression suite. Then have a first-time member take one complete five-scene drama (Table Nine is the candidate) from story initiation through downloadable episode, without operator intervention. Check face, clothes, place, clear spoken dialogue, story continuity, final playable episode and actual credits consumed, including retries. The current estimate is roughly 180 credits per episode, and only 60 test credits were reported remaining; obtain the needed test credits and approval before generation. Do not launch until the real end-to-end test passes.
