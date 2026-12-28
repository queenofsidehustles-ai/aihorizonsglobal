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
