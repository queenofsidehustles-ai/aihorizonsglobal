# Studio safety tests
A pretend database (`stub.js`) and pretend picture and video service. Nothing reaches kie.ai or Supabase, so no credits are ever used.
Needs Python, Playwright and Chrome at /usr/bin/google-chrome. Set SITE to test another copy of the code.

    python3 money.py      # pause before paid work, unsure jobs, whole cast, totals (desktop and phone)
    python3 journey.py    # drafts, way back, steps, episode states, lessons, Tap & Go (desktop and phone)
    python3 drama.py      # AI drama steps: Back button, changing a story safely, a storyboard that fails, one picture first, prices, too few credits, filming to Watch, older series (desktop and phone)
    python3 failures.py   # lost connection, hidden tab, batches, no key
    python3 tapgo.py      # every Tap & Go template: prompt fills in, her character and outfit, changes every tap, examples, old link
    python3 goal.py       # the one question on Home, free first pictures, answers in the Host panel (desktop and phone)
    python3 menu.py       # menu order everywhere, Connect ChatGPT & Claude page (desktop and phone)
    python3 create.py     # Create under the character card, words for everyone, Dramatina in Tap & Go (desktop and phone)
    python3 keys.py       # keys saved per member: unassigned legacy keys are discarded (desktop and phone)
    python3 wear.py       # My product in Make pictures and UGC Brief: outfits get worn, other products get held, UGC product carries over
    python3 ideas.py      # smart "Where is she?" ideas: Outfit swap, Build a scene with My product, UGC Brief, free ideas when off
    python3 fixes.py      # plus-size kept for a headshot start, curly hair for men, gym Closet for men
    python3 sbbg.py       # storyboards keep going after she leaves the page (all episodes and one episode)
    python3 srdel.py      # delete a Story Room series (asks first; Cancel keeps it)
    python3 sbfix.py      # fix scene words, remove/add a scene, plan again, sample picture first, quick start
    python3 postit.py     # 📲 Post it: video to the share menu or Downloads, caption copied and kept (desktop and phone)
    node trim_short.cjs      # short lines: the quiet is cut, words never are
    node story_faces.cjs     # who must show a face first, and when a lookalike is refused
    python3 story_face_step.py # the face step before any picture: cut from the sheet, a sharp new one, her yes (desktop and phone)
    python3 place_first.py # a place the story goes back to is made first and is in the price; side views on the cast page (desktop and phone)
    python3 face_review.py # every scene picture is looked at before a clip is paid for, and three approved angles (desktop and phone)
    python3 docu.py       # Story Room Documentary: facts box, locked choices, no supporting characters, facts saved in full (desktop and phone)
    python3 guide.py      # the four-step guide: opens only when she asks (Home or Classroom), the tour never opens by itself, 4 steps to the finish, free pictures and keys, bar, failures, two members (desktop and phone)
    python3 lockin.py     # product read-back (My Products and ideas), TikTok-safe switch sent and remembered, concept card before Create (desktop and phone)
    python3 trailers.py   # Movie Trailers: stories, shuffle, with/without a product, words and sound added after filming, changing the words, coming back later (desktop and phone)
    python3 castdel.py    # My cast: tick and delete many, older sheets (desktop and phone)
    python3 podcast.py    # UGC starts with the product, talk + show (a real joined video is checked), scenes with or without a product, Podcast Reel from a topic or her own words (desktop and phone)
    python3 home_journeys.py # Home for every kind of member: one suggestion shared with Dramatina, credits vs own key, picture-only and product makers, finished talking ads, first visit, Make this one move, Profile, dismissing, podcast reuse, lists that can't load, layout at 9 widths (desktop and phone)
    python3 mp4_export.py    # the finished lip combo is a real MP4 (checked by its bytes), with and without a video encoder
    python3 joining.py       # every joined video on a slowed-down phone: no freezes, right voices, right length
    python3 phone_sound.py   # joined talking clips play one voice at a time, and the phone test page can tell
    python3 product_keep_edit.py # a script edit is never replaced by an older account copy
    node lip_combo.cjs       # the lip combo recipe on the real SQL (needs PGLITE)
    node shot_check.cjs      # the rules behind the automatic picture check
    python3 repairs.py       # Phase 1 repairs: products with no picture, product facts to the writer, prices in credits, viral feed put away
    node writer_facts.cjs    # what the script writer is told about a product, no browser
    node product_finish.cjs  # product video: paid clips are kept, only missing ones are made again, no double charge
    node product_guided.cjs  # the four steps, three ideas, plan approval
    node product_flow.cjs    # drafts per product, character and member
    node product_writer.cjs  # the planner's limits, backup and spoken length
    node story_stranger.cjs  # Story Room: ages that fit, somebody says who they are, a stranger can tell
    node story_places.cjs    # Story Room: which scenes share a place, whose clothes carry over
    node home_next.cjs      # the rules behind that suggestion (hq/home-next.js), no browser

- `joining_hard.py`: joining on the slowest phones, a first try that dies halfway, and a backup recording that must be refused. `ONLY=skip|die|refuse` runs one part.
- `product_two_devices.py`: one Product Video changed on two devices. Unsent edits and paid records are both kept.
- `shot_check_seen.json`: the picture check's real answers on 26 existing test pictures (Dec 23 2026), re-scored by `shot_check.cjs` at no cost.
- `safari_sound.py`: talking clips with a sound encoder that copies Safari's wrong label, checked in the saved file second by second, then damaged sound that must be refused.
- `podcast_retry.py`: Podcast Reel takes are never paid for twice: a join that fails, a refresh, a page closed while filming, no connection, one failed take.
- `trim_talk.py`: the three-clip Product Video leaves out the quiet before and after her words and the flash at the end of a clip. Her words are never cut, and every other video joins as before.
- `story4.py`: the four Story Room stages (Imagine, Approve, Create, Watch): whole-episode price, ChatGPT as the second choice, no picture without a face, swapping a character (every word that should change and nothing else, put back if it can't be saved), each new face checked, voices only where they are needed, filmed elsewhere vs saved here, and saving that never loses the old video (desktop and phone).
- `episode_join.py`: whole episodes of 8 and 12 scenes really joined by the studio's code, on a normal and a slowed-down phone, then opened with ffmpeg: length, picture order, every voice whole and in its place, words on screen, title and ending, nothing frozen. Also leaving halfway, a silent clip, a missing clip, moving pictures, an ad, and the older way. Needs ffmpeg and numpy.
- `voice_keys.py`: ElevenLabs and Google voices with pretend keys: list, hear, save, use, plain errors. Her keys go only to the company they belong to.
- `product_reopen.py`: paid Product Video clips are never charged twice after a refresh or on another device. The pretend account in `t.py` now gives drafts back in another order, as the real one does.
- `story_told.cjs`, `story_told.py`: telling a whole story in Story Room (kept word for word, spoken, rewritten, swapped), feelings that carry over, camera angles and clean cuts. Checks instructions and screens, not how good a written story is.
- `studio_credit_db.cjs`: really runs the Dec 26 credit SQL on a local database shaped like live and like test: many taps at once, refunds, free redos, Dramatina, dropped connections. Setup is at the top of the file.
