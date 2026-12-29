# Creative Experience — first test-only slice (Dec 28)

Do not merge, deploy production, enable flags, migrate a database, or generate paid media without the owner's separate approval.

## Member flow
- Create Content opens three choices: Use a Template (existing Tap & Go), Explore Creative Ideas, Create My Own.
- Filter a visual idea collection or use Surprise me; a card supplies an editable still-picture concept and a matching suggested motion. The collection reads existing non-product Tap & Go activity definitions and available legacy written scenes, with eight original starter concepts. No class prompts were reused.
- Create My Own accepts a personal idea or a prompt of up to 3,000 characters, with optional existing Scene Builder destinations and saved outfit selection. Existing explicit picture pricing/approval remains. The member can bring a picture or select an already saved picture from their character album; the latter is reused, not reimported.
- Other ways to create contains the actual image/motion copy options, existing ChatGPT handoff and verified picture return. Approved My World thumbnails and actual reference downloads are available; generating a Studio picture using an approved saved room is deliberately blocked in this slice (never silently substitutes another room). This is the next backend integration.
- Existing current video engines and the old saved voice flow remain in place. The unified movement + saved voice panel, custom talking movement, saved recording reuse, and source-picture grouping in My Creations are the next slice. Do not claim they're implemented.
- Existing template, product, Story Room, and production entry routes untouched. The new entry is hard-gated to non-live sites in HQ. No database migrations or edge function changes.

## Validation
- Existing 61 Create Content checks passed.
- New creative_entry_unit.cjs exercises paired ideas, preview-only entry and original live fallback, explicit generation, long prompts, exact approved room reference in ChatGPT handoff, character/account isolation, reuse of an existing picture. All pass against mocked data; no real provider/account traffic.
- All inline JS scripts and the new catalog module passed syntax checks.
- creative_entry_preview.cjs is a complimentary phone-size browser test. Local Chromium wrapper was present, but the executable was missing; browser acceptance is still pending. Run in an environment with Playwright and a real browser. It intercepts all browser network and supplies fake records/functions. Test actual authenticated preview separately with no paid generations.
- Remaining acceptance: phone layout for actual members, actual saved outfits and approved rooms, missing room/no account, refresh/return and external import, conflict-free saved voice integration, exact pricing/failure preservation, no duplicate starts. No production deployment, live configuration changes or paid media in this slice.

## Review feedback: location and outfit (Dec 28)
- Location selector now shows existing categories in alphabetical order, then the places in that category alphabetically. Africa and Cities get a city/area level (e.g. Africa → Accra → Accra rooftop lounge); a destination with only one place selects it immediately. All prior 156 locations use the original catalog and IDs, and My World remains near the top. No provider or database changes.
- Idea cards have a fitting outfit suggestion where one exists (e.g. The Voice Note → Comfortable sleepwear). Custom prompts can leave clothes to the Studio, type an outfit, or choose a saved Closet outfit. A library suggestion fills an unspecified outfit, while an explicitly chosen/custom outfit overrides conflicting clothes. Selected outfit and location are included in both Studio and exported prompts. Incomplete selections cannot start generation. The chosen movement is visible as a short preview and carried forward; it is still editable under the picture.
- The 91-page handoff is a source brief, not an import of its reference-only class material. All 13 original activity scenes are reused; the 27 themes of the class reference can guide new original cards. The 270 image and 270 animation source prompts are not presented as Dream Cast's own commercial library.
- Added no-spend tests for category counts, alphabetization, Accra choices, single-place cities, location override, suggested/custom outfit, incomplete location safety, and exported/Studio prompts. All pass. Actual signed-in mobile testing remains pending.

## Review feedback: return from templates
- A visible **Back to Create Content** button sits above Tap & Go on the test preview, including individual template pages. It uses the existing Scene Builder route, restores scene mode, preserves the current creative/ready drafts and character selection, and starts no paid work. Production navigation remains unchanged.
- Mocked navigation tests cover entry, return from a template detail, retained character selection, and no credit/provider calls.

## Review feedback: one creative entrance
- Owner approved removing the separate Build a scene/Outfit swap/Podcast reel row from the ordinary test Create Content experience. The character picker stays; all three working create choices stay. Outfit swap and Podcast reel now open their original tools from the existing collapsed More options, alongside Customize my scene and Help me develop an idea. No duplicate tools or backend changes.
- The two specialist screens now have one clear Back to Create Content button that preserves the selected character and draft. Outfit swap displays its own heading. The older guided first-run, cartoon, product and legacy written-idea routes still use their established controls; the production site is unchanged.
- Mocked tests cover both secondary entries and returns, no generation, preserved character/draft, hidden primary duplicate row, and the old route exceptions. Actual signed-in phone acceptance remains pending.

## Review feedback: main menu is always the entry
- Older test builds saved the stage as Create My Own, which reopened that child screen on refresh. A saved prompt is now a draft, not a route. Refresh and explicit Create Content navigation show the three choices; clicking Create My Own resumes the saved prompt. The latest textarea edit is authoritative over an earlier selected card.
- A clear Back to Create Content button is now at the top of Create My Own, Explore Creative Ideas and selected-picture screens, and returns directly to the choices without losing the prompt. The same return function is used by Tap & Go and the secondary tools. A return may detach the displayed saved result but never deletes it; in-progress paid work is not reset. Legacy guided/product flows and production remain unchanged.
- Mocked tests reproduce the old saved-draft state, test refresh, return from each child screen, preservation of edited text and the selected character, and a guard against resetting a paid request. No paid calls; authenticated mobile browser testing still needs review.
