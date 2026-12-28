# Review follow-up: two Ann pilot blockers

Draft only, not deployed. This follow-up is deliberately scoped to the two critical review findings. Apply the existing four integration patches in order, then `hq/world/critical-review-integration.patch` (all five applied cleanly against the local baseline). Reapply the revised character_voice_projects.sql and character_influencer_projects.sql in that order in the isolated test database; these drafts include the new nullable audio_retry_from column and updated RPC bodies. Redeploy both draft edge functions to the test environment only when authorized.

## Saved voice
- Tap & Go and podcast projections request the existing voice. No-project status is authoritative even when the client payload lacks it.
- A saved profile is used without asking for another selection or silently writing a new profile. Missing local provider key setup is separate from voice selection. Explicitly choosing a different voice remains a user action.
- Review against a saved voice, no saved voice, missing key and another member's character.

## Keep the paid picture
- A failed/cancelled linked recording or film does not complete/discard its project. The paid portrait remains the project's exact owned album image and the original approved voice snapshot remains fixed.
- Member may explicitly keep the picture and record a revised script, or reuse the exact saved recording. New attempts get fresh IDs, quotes and consent; replaying the retry does not make another run. Reused recording is copied and verified in private storage without a new paid speech request. Member listens and approves again before a new film quote. No automatic provider retry. Terminate the old uncertain attempt explicitly before retrying, with the existing charge warning.
- Finish explicitly to return to activities while keeping the paid portrait in the album. Missing private copies block filming and can be recovered; they do not trigger a paid portrait replacement.
- Review: overlong recording, failed/refused film, copy failure, retries/reloads, alternate account and payment approval. Confirm a resumed run is usable on actual test Storage/edge/browser before real paid work.

## Local findings
- 62 connected influencer PostgreSQL fixture checks passed (previous 43 plus 19 new recovery checks).
- 29 voice PostgreSQL fixture checks passed; 19 voice and 19 connected-provider mock checks passed.
- 8 new mocked UI contract checks passed. Five patch applications checked and JS syntax passed. No external paid provider calls, actual test/cloud SQL deployment, or browser end-to-end verification.
- Remaining release gates from Claude: nonblocking Tap & Go catalog, credit hold lifecycle on deletion/stalled film, fewer taps retaining consent, Google legacy voice migration before the earliest cutoff reported by Claude (January 30, 2027), plus the other report items not supplied here. Two older Studio tests remain unresolved in Claude's setup. No merge, production deployment, or real spend authorized.
