# Dream Cast launch and safe rollback

This checklist is for Claude and Monica. It does not authorize a merge, a deployment, database writes, or extra paid work. Use the test project first. Keep Director disabled and leave Story Room to Claude.

## Confirm before changing live

- The test site passed a real Standard picture on Dec 26: 53 starting credits, 7 reserved, 4 returned, 3 charged, 50 left. Saved in My Creations. Picture ID `68f7bc39-154d-493f-b05b-fb4d3086b3f6`. Match this to one guarded job, one hold and one settle entry in the TEST database. No repeat picture needed for that proof.
- Finish the actual iPhone and Android Version 6 phone test, starting with test 5 (whole episode). Confirm Story Room face consistency with Claude. If either fails, keep this combined page off live. Do not enable Director.
- Review the exact deployed credit function definitions on both projects before running any SQL. The local fixture used shortened copies; the repo's older settle and release functions do not lock the hold row.
- Run the new `studio_credit_final_once_db.cjs` on the throwaway local Postgres ONLY. Confirm the two conflicting old calls can't create two final entries or over-credit a wallet. Also run the existing credit DB tests and free Studio/Story Room regression checks on the test build. Do not point the local test at Supabase.
- Read-only preflight in both projects. The query below should return no rows:
  
  ```sql
  select job_id, count(*) as final_entries
  from public.credit_ledger
  where job_id is not null and kind in ('settle','release')
  group by job_id having count(*) > 1;
  ```

  Review any hits manually; do not delete or change historical money entries. Verify there is no unexplained hold or wallet/ledger mismatch. Compare the actual deployed routines, preserving ACLs:

  ```sql
  select p.oid::regprocedure as routine, pg_get_functiondef(p.oid)
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in
    ('credits_hold','credits_settle','credits_release','credits_pack_use','credits_pack_back',
     'dramatina_take','dramatina_untake');
  ```

- Record the exact current live page commit (previously `a6ac654`), installer body, and the actual deployed versions of studio-make, studio-story, dreamcast, creative-plan, hq-help and credits. Retain the credit-safe version of studio-make as a recovery target. Do not rely on the old raw version of studio-make for rollback.
- Arrange a short approved maintenance window using a verified way to stop **new paid starts, including old open tabs**, while leaving existing job checks and the wallet available. Coordinate Story Room separately. Do not switch credit payment off to simulate maintenance: that may switch a member to their own key. If there is no reliable pause, do not change the live backend yet.

## Drain paid work before cutover

- Record the open jobs, pending payment holds, paid Dramatina runs and Product Video reserved slots. Check Story Room with Claude. Do not use a wallet match alone as proof that every job is settled.
- Let existing provider tasks finish and save. Continue checking the same job IDs; no automatic re-filming, no forced refund of an accepted provider task. Review any ambiguous start with support.
- Count unresolved holds:
  
  ```sql
  select l.user_id,l.job_id,-l.credits as held,l.created_at
  from public.credit_ledger l
  where l.kind='hold' and not exists (
    select 1 from public.credit_ledger f
    where f.job_id=l.job_id and f.kind in ('settle','release')
  ) order by l.created_at;
  ```

  A held credit can be legitimate while a job is cooking. Wait for active jobs, reconcile failed jobs and verify amounts before cutover; no blind bulk refund.

## Release (only after Monica's explicit live approval)

1. While new paid starts are paused, run `studio_credit_atomic_dec26.sql` with Claude's Director-column fix (version at `c1c02f0` or identical later blob). Then run `studio_credit_final_once_dec26.sql`, only after the local/test race check passes and the duplicate-final preflight is clean. The added unique index prevents both a settle and a release on one non-null job ID. A competing transaction rejected by the index rolls back its own wallet update. Stop on any SQL error or lock timeout; do not improvise a repair. Verify the new RPC grants, index validity and balance matches.
2. Deploy the approved versions of studio-make, studio-story, dreamcast, creative-plan, hq-help and credits. Do not copy the test Director flag to production. Verify status checks, wallet read, resume, ownership, and old jobs on the same IDs without starting anything new.
3. Update the Installer using `story_director_return_dec25.sql` at the page cutover, not while members are using the old Story Room directions. If it already says "Bring the clips into her studio", verify both replacements before skipping. Check the saved text and retain the original for undo.
4. Merge the approved page last. Check the live version and force a fresh load for new paid starts; old cached tabs may otherwise display older prices. Resume normal starts only after the verification gates pass.
5. With Monica's separate approval, create just one Standard live picture (max seven credits) and confirm the exact job, final charge, history and saved result. This is not authorized by the earlier TEST credit approval.

## If something breaks

1. Pause new paid starts again, without disabling existing job checks. Record open job IDs, their provider IDs, wallet holds and saved results.
2. For a page problem, restore the known-good page and restore the exact saved Installer body if it changed. Keep the additive SQL and credit-safe studio-make running so paid work begun after cutover can finish or be returned once.
3. Do not restore the raw old studio-make: its prior repeated `credits_pack_back` can increase included redos/sheets again and its old saved-result path may miss a settlement. A drained queue alone does not make old polling tabs safe. If the new payment backend itself fails, keep new starts paused and prepare/rehearse a compatible recovery backend with the same guarded returns before replacing it. Restore other functions only if their old versions understand the in-progress records.
4. Verify the same job IDs and no double final entries, compare wallet to ledger, and check that old and new tabs can safely recover. Keep the additive schema/index; never undo a payment by dropping a column or deleting a ledger entry.
5. Report the incident and unresolved jobs to Monica. Only reopen once the responsible function and free regression checks pass.

## Owner's short phone check

On a real iPhone and real Android, open the test page:
https://claude-director-combined.aihorizonsglobal.pages.dev/hq/phone-test/?v=6
Start at test 5, the whole episode. Note whether each phone can play the result with sound, save it and reopen it. Send Claude the results. No new picture/video generation is needed for that phone test.

## ChatGPT follow-up — December 26

**Credit safeguard — partial pass, real concurrency still required.** I ran the actual `studio_credit_final_once_dec26.sql` twice on a disposable PostgreSQL 17.12 database with the repository's older settle/release definitions. With fake balances of 100, a 7-credit hold followed by settlement at 3 left 97; a 7-credit hold followed by release left 100. Opposite final ledger inserts were rejected even after a simulated wallet update, that update rolled back, repeat checks made no change, and both wallets matched their ledgers with one final entry each. In a separate disposable database, two historical opposing finals made the migration abort, preserving both rows and not creating the index. No Supabase was changed. The environment denied creating the server socket, so these were single-user PostgreSQL tests, NOT the simultaneous two-connection race. Claude must still run `tests/studio-safety/studio_credit_final_once_db.cjs` locally and compare deployed routines before release.

**Story Room — gate and detection pass; generation not proved.** I ran `tests/studio-safety/story_faces.cjs` at the test branch `c1c02f0`: 17 face verdicts and wiring passed. On the actual TEST site, *The Box on the Step*, episode 2, blocked making more pictures until Malik Grant's face is supplied; the sheet's selected face was too small to save sharply and offered a 12-credit close-up or a free existing photo. It did not charge me. In *Sold Behind My Back*, episode 1, scenes 1 and 5, the existing checks specifically flagged Malik's wider/heavier face and missing gray hair; scene 1 flagged Efua too. This demonstrates warnings, not consistent new generation. Before launch, Claude must prove two new scenes using the same approved close-up and compare the results to that face. Use a test continuation with owner-approved spending only; do not overwrite Monica's saved pictures or film. No Story Room code, cast, pictures, credits, or live site were changed in this follow-up.

## Monica-approved paid face check — December 26

**MUST FIX — the Standard Story Room picture test failed.** Actual test-site run, not a code-only review. Test page on `claude/director-combined` (`c1c02f0`), *The Box on the Step*, episode 3 (*The First Letter*). Started with 50 test credits, 0 of 5 pictures. Approved cap 38; actual 16 spent; 34 left after reload.

- Ann: selected and tightened a clear face crop from her sheet and saved it for free. Wallet stayed at 50. Malik Grant: selected his front-facing portrait, which the page correctly refused to save as too small. The sharp close-up showed 12 credits; actual charge was 10 (50 → 40). The new close-up visually resembled the original front portrait previously seen on the sheet, including gray at the temples, and I approved it for this test. **BUG:** the side-by-side approval screen displayed Malik's SHOES on the "From the sheet" side instead of the selected face. The selected preview before starting had shown the correct portrait. Investigate the mutable crop/display state in `hq/index.html` lines 3140–3164 (`rfCard`, `draw`, `make`, `yes`). Save/freeze the exact source crop through payment, polling and approval; don't claim the cause is proved yet. A member must see the actual reference before agreeing.
- Scene 1: Standard, 3 credits (40 → 37), saved. Persisted check: Malik's face too slim; June not visible; Ann hands Malik the envelope rather than June pressing it against his chest. This is a failed scene, not a successful face match.
- Scene 2: Standard, 3 credits (37 → 34), saved. Used the existing batch button solely to start the second scene, then immediately tapped Stop. It correctly completed one picture of four, left scenes 3–5 empty, and made no further charge. The persisted check flagged Ann as older and asked the member to look closely at Malik because the gray hair was gone. It also said Ann was absent, even while judging Ann's age. Both pictures show a man and a woman, with visibly changed outfits despite the same porch scene continuity. The checker did not prove a consistent face.
- Both pictures and their warnings persisted on reload. The second warning was not visible when the run first finished, but appeared on reload. Investigate fresh UI check display. Do not count an absent verdict as a pass.
- The server code in `supabase-functions/studio-story/index.ts` lines 465–524 reads the saved face and sheet and adds signed reference images to the Standard/HD generation request; I read this code, but did not inspect the provider's actual attached images or generation logs. Investigate whether each required reference really arrives (line 471–474 silently omits a missing signed URL), reference prioritization, scene composition/identity, and contradictory verdicts (lines 686–699). Rerun on a clean test episode with two scenes showing the same approved face, visually compare both, and ensure the checker is honest. HD was not tested; a successful HD test would not establish that Standard is reliable.
- No film generated, no previous picture replaced, no extra paid requests after scene 2. I left the two failed test pictures for Claude's diagnosis. Only TEST cast references and the empty scene slots were updated through ordinary test UI; no code changed in Story Room, no merge or deployment, no live database touched.

**Release decision:** the combined release remains blocked. Detection worked, but actual continuity did not. Don't put unfinished Story Room in front of members until the failure is resolved and independently tested. Preserve the remaining 34 test credits until the next approved work.
