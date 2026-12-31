# Molu Studio — original Showrunner candidate (TEST only)
Base: draft PR #384 at 668f2aa53bbacb0d30b63b6d6e3285eceaacb3ac, parent #383 at 90fd27e82fece6f67046103698c4537b5d27ed9b. Both were open/draft at inspection. No merge or deploy.
 
## Scope
- New default Create in Chat route starts a member-owned Microdrama draft in the existing test Story Room. The prompt carries only its UUID, not a member key. The member must have the existing **TEST** Dream Cast connection selected. Existing live connection must never be used as fallback.
- Separate original Showrunner instruction, not the previous forced injustice formula. Old paid writer and paste workflow remain only as test comparison/fallback. No new provider/credit path.
- TEST MCP tools: showrunner_brief, showrunner_save, showrunner_readback. Explicit approval of complete prose and exact scripts is required. The brief gives current choices, saved cast identity and the required contract; unapproved changes and undo happen conversationally in Chat (not yet a cross-chat revision history).
- Full approved package, canon, cast snapshot/ref paths, version 1, and timeline persist in the existing owned story_series row (JSONB + full prose text). Current existing director receives an exact episode script, not a new writing prompt. One series of 1–8 episodes; each episode uses the current supported 35/45/60/90-second runtime and one set/location; additional episodes are opened from the saved series package using retry-safe derived IDs. Existing director card remains episode 1 internally for each physical project.
- Approved story lock is separate from existing media approval. Legacy editing/saving and ordinary storyboard paths cannot replace a Showrunner draft or approved story. A scoped optional migration adds a DB-level version lock; apply it in TEST before sign-in testing. The media path only adds a check against the approved saved cast snapshot before provider work; pricing, media generation, joining and ordinary Story Room behavior are otherwise unchanged.
- Existing shot limits (4–15 second clips, up to three people in each) are read from the existing director's contract. More flexible multi-set shots and model-specific routes require a future director update; no fabricated support. Saved location choices currently are text, not a managed location-reference-ID picker.
- Public app tool discovery remains cached until the test MCP connection is deployed/refreshed. Create in Chat uses a prefilled ChatGPT link, not a hardcoded claim the plugin is already installed or selected.
 
## Evidence so far (no generation credits)
Read-only Supabase query on project bmxlqgnutzwjaphqxrak confirms story_series id/user_id/status/choices/story/episodes/cast_list/picture_engine/updated_at and character id/name/face_path/sheet_path/voice/bio columns used by the contract. Existing is_member() checks admin or email allowlist. New MCP tools recheck current membership as well as member-key ownership.
 
Executed with Node 24 using the real application handlers and in-memory database:
- `node tests/studio-safety/showrunner.mjs`: PASS. Authenticated draft → read exact Studio choices → approve complete package → save/readback exact lengthy prose and script → refuse unsafe legacy overwrite → plan cards only after approval → open the next exact episode. Parallel/repeated saves one record, wrong account/environment, revoked membership, changed cast/ref, missing/invalid payload, locked revision, incomplete shot file, zero provider and wallet calls.
- `node tests/studio-safety/microstory.mjs`: PASS. Existing Microdrama writer, revision/undo, timings, approvals and refunds, duplicate request, next part, Chat files.
- `node tests/studio-safety/microdrama_quality.mjs`: PASS. Existing cast/props and uncertain quality checks.
- `node tests/studio-safety/castfilm.mjs`: PASS (26 checks).
- `node supabase-functions/dreamcast/safety.test.mjs`, `savenew.test.mjs`, `product-pick.test.mjs`: PASS (offline plugin regressions).
- `node --check hq/microdrama.js`: PASS.
- Extended desktop/phone Playwright test in microstory_page.py; could not run in this workspace: /usr/bin/chromium launches a missing executable, and /usr/bin/google-chrome is absent. Run on an environment with Chrome.
- SQL lock migration authored but not applied or verified against an actual database. Live signed-in plugin round trip, actual browser preview, real director/provider shots and paid generation remain unverified. Do not recommend release.
 
## Five fixed creative evaluation premises (for a blind comparison)
Use the same premise, cast, duration, genre, culture and ending with both the old writer and the new Showrunner. Each reviewer should see two anonymized outputs in rotated order and answer: “Which would you keep watching? What specific moment makes you care?” Do not infer preferences from scores. The short candidate scenes below are original text examples authored for review, **not** outputs from an executed paid model comparison. The real old-vs-new paired runs require explicit approval for the old writer's model cost (or existing matching archived outputs). No result has been invented.
 
### 1. Family thriller · 45 seconds · cliffhanger
Premise: A Ghanaian family, a mother and adult daughter, a locked storage room, and an unexpected witness.
 
**The Suitcase.** Auntie June shoves a chair against the storage-room door while Ann raises her phone to call for help. “Don't call him. He's already inside.” Ann hears a knock from inside the room. Her mother slides a suitcase toward her: one old passport, one fresh airline ticket, both with Ann's name. “I didn't buy these.” June's hand shakes. “Your father did.” Ann stares. “Dad's been dead for ten years.” The chair scrapes back from the door. A man's hand passes a second passport through the gap—June's. Cut. The sequel must identify the person and explain the passports before a new choice arises; no random secret parent.
 
### 2. Romance · 60 seconds · complete
Premise: Two adults, a job offer, one last coffee before a planned long-distance relationship.
 
**Coffee for Two.** Ann places two train tickets on a café table. Malik pushes his ticket back. “I can't come with you.” She thinks he is ending things and slides his coffee away. Then he turns his phone toward her: the acceptance email for the apprenticeship he has quietly pursued for two years. She reads the start date. It is the same day she leaves. Neither can go without giving up the life they worked for. She takes a receipt and writes their first reunion date on the back. “Not one of us has to lose.” He folds it carefully into his wallet. They clink coffee cups, both scared and smiling. Mutual choice, not betrayal.
 
### 3. Injustice/reversal · 45 seconds · complete
Premise: A market stall owner is publicly accused of owing rent; a receipt turns the accusation around.
 
**Paid in Full.** June's landlord lifts the cash tin off her counter in front of Ann, calling it his rent. June doesn't snatch it back. She lays the bank receipt beside the till. He calls it fake. Ann notices the account number on his printed demand; it matches the receipt. June asks him to read the account holder aloud. He refuses, then reaches for the receipt. Ann blocks his hand. June turns his demand around, lets him see his own signature, and says, “Take your hand off my money.” He puts the tin back. June opens it and pays Ann her wages first.
 
### 4. Comedy · 45 seconds · complete
Premise: An aunt pretends to be a gourmet cook when a friend visits; the deception spirals, no revenge.
 
**Chef for a Day.** June answers the door holding a steaming saucepan. Ann slips a delivery bag behind her back. June promises she cooked everything from scratch. Malik takes a bite and calls it exactly like his favorite takeaway. June nods, invents a secret spice. Ann's phone loudly announces the second delivery is arriving. June stares at her, then says, “That'll be my assistant chef.” Malik opens his own identical delivery bag. He came ready to pretend he cooked too. Ann puts both bags on the table. “Next time, can we just order together?” They laugh; June wears the delivery receipt tucked into her apron like a chef's badge.
 
### 5. Inspiration · 60 seconds · complete
Premise: A woman in her 50s nearly abandons her first digital class; her niece gives her space to choose courage.
 
**The Empty Chair.** June pushes her laptop shut moments before the class goes live. “Nobody's paying to watch me make mistakes.” Ann sits on the other side of the desk and turns her own laptop off. “Then teach me like you taught me to sew.” June opens the laptop again, slowly demonstrates how she makes an image, and makes a mistake. Instead of hiding it, she corrects it in front of the waiting class. Ann holds up a handwritten note: “They understood.” June smiles and pulls an empty chair beside her. “Now you try.” The win is a concrete choice and visible action, not a motivational speech.
 
## Release gates
1. Monica selects the stronger genuinely generated story on matched blind tests, and gives creative feedback.
2. Approve TEST deployment: apply scoped lock SQL, deploy only test microdrama-story, test dreamcast and studio-story-microdrama with shared modules, build test preview. Confirm no production domains/keys. Refresh the existing TEST plugin tool catalog.
3. Sign in to TEST; choose saved characters and premise; tap Create in Chat; confirm exact draft and environment via real brief; revise and undo; approve prose and scripts; save/readback with real returned IDs; reload Story Room and check exact story and zero credit change. Open next part, compare canonical facts; no image/clip generation. Exercise concurrent retry and wrong-account access with designated fixtures.
4. Only after passing the above, with explicit credit approval, test real shot plan/visual/audio/filming as appropriate. No live merge/release without separate Monica approval.
