-- Dream Cast Installer (what a member pastes into Claude once): the way to the Director packet as the Story Room works now, and clips brought back.
-- Dec 25 2026. Run on TEST first. On the live site only together with the new Story Room page, after Monica says yes.
-- To undo: swap the two texts in each replace().
update kit_resources set updated_at=now(), body=replace(replace(body,
$a$Tap Story Room, tap Open on that series, then Open storyboard on that episode. Open the "Director packet" section and read it:$a$,
$b$Tap Story Room, tap Open on that series, and open that episode. Tap Film, open "Other ways to film and settings", tap Google Flow, then tap "Open the Google Flow steps". Open the "Director packet" section and read it:$b$),
$a$    8. Report: which shots worked, which were redone or skipped, and credits used.$a$,
$b$    8. Bring the clips into her studio: on the page the packet came from, tap Add my clip on each scene card and pick that scene's file. A clip is saved only when its card says "Clip saved in your studio". If you can't add one, tell her which clips are only on her computer. Never say a clip is in her studio when its card doesn't say so. When every scene has its clip, her studio can put the episode together free (Put my episode together).
    9. Report: which shots worked, which were redone or skipped, which clips are saved in her studio, and credits used.$b$)
where slug='dreamcast_installer';
