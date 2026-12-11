# Houseplant Havoc: notes

Chosen as the next game by the owner on Dec 9, 2026. First MemoryLeak game that saves.
Save plan (approved as written): https://claude.ai/artifact/EEmosGptaPg5aST1i84o9f
Roadmap: https://claude.ai/artifact/1ckift5h2b1xWPRotyCcZw

Status: **first playable built Dec 9, 2026** (local git repo, not pushed; no GitHub repo yet: ask before creating
or pushing). Not yet checked on a real phone. Not on the home page.

## Build log

- Dec 9, 2026: first playable. Riso windowsill drawn in code (works without Gemini art), 9 code-drawn species with
  growth and per-plant reactions, real-time sim with one-step catch-up (growth capped at 3 weeks, nobody dies),
  first-visit unboxing story, gifts (one per visit, 2h then 10h apart) until every species has arrived, window shelf
  at 5 plants and hanging hook at 7, repot / cuttings in jars / give away / moisture meter, welcome-back notes in
  5 tiers (note, diary or group chat, family-meeting minutes, will), care card (code + .txt file, load with preview),
  plant shelfie share image, plant journal, mute and bigger text in their own keys, portrait and sideways layouts,
  icons and link-preview card. Save helper master copied to `site/brand/save.js` (not committed there).
- Tested in the in-app browser at 800x450, 1200x675, 390x844 portrait and 700x260: intro, watering, revive line,
  time away (2 h to 40 days), gifts, unlocks, potting a jar, repotting, cuttings with a full sill, care card round
  trip, storage scratch fields not saved. Only console errors: Cloudflare analytics refusing localhost.
- Dec 9-10, 2026, owner feedback rounds:
  - Look: foreground and background were hard to separate. The building across the street is now one pale ink
    (`S.look.quiet`), and plants, and the can, are laid on as paper cut-outs with a white edge and a small shadow
    (`cutout()` in game.js). Monstera splits are real holes. `?look=old|quiet|halo|both` compares (both is the default).
  - The window shelf is a wood plank across the whole window, on cleats screwed into the casing. A floor strip
    grounds the can and the plant stand.
  - Watering: dragging the can watered whatever it passed and the stream went sideways. Now: tap the can to pick it
    up, then press and hold on a plant. The can glides over the pot, tips, and pours straight down from the rose;
    water starts only after 180 ms of holding, so a tap pours nothing. Tap the can or press Esc to put it down.
- Dec 10, 2026, phone playtest (owner, private artifact https://claude.ai/artifact/QbC1Axt9pwgoJwiYDAF3z5):
  - Holding on the canvas brought up iOS's long-press menu: fixed with -webkit-touch-callout/user-select none and
    preventDefault on the canvas's touchstart/touchmove/contextmenu. Audio also unlocks on pointerup.
  - Your finger hid the plant being watered. Now, on touch, tapping a plant only aims the can (it hovers over the
    pot, blue ring), and a "Hold to pour on <name>" button pours. Its bar shows soil moisture, with a green
    "enough" band and pink when soggy. It sits under the sill, or on the empty wall to the right when a sideways
    phone has no room there. A mouse still holds on the plant itself; keyboard and controller hold confirm.
    Turning the phone keeps the can in hand.
- Dec 10, 2026: studio controls standard (CLAUDE.md "Controls, TV and two-player"). `js/input.js` is a copy of
  `site/brand/input.js` v2 (site commit 644811e, not pushed yet), loaded locally. v2 counts a key tapped between
  two frames as pressed (v1 dropped it).
  - Arrows/WASD/stick/D-pad choose the can or a plant (pink ring). Confirm picks up or puts down the can, opens a
    plant, or with the can held pours while held. Back (Esc, right button) puts the can down. Pause (Esc, P, Start)
    opens the menu: Resume, How to play, Settings, care card, shelfie, journal, Quit to title, Start over.
    H or Select opens How to play (controls table from the helper); M toggles sound.
  - Plant panel has a Move button (spot picker: arrows or tap a spot, confirm, back cancels) so moving pots doesn't
    need a drag. Dragging still works with mouse and touch.
  - Settings are the shared panel (sound, volume, text size, motion, swap confirm and back, rumble) in `ml.settings`.
    They replace HH's own `hh.muted` and `hh.text` keys. Text scales with `--ml-text-scale`; HUD and sheets keep
    `--ml-safe` from the edges; the can moves inside the TV safe area. Reduced motion stops the can's hop.
  - Tab hidden or window blurred stops any pour and saves (the plants live in real time, so there's nothing to freeze).
  - Tested in the browser with real keys, dispatched keys and a simulated Xbox-layout pad: choosing, pick up, hold to
    pour, Back, Esc order (can first, then menu), menu focus, help, mute, Move, Start menu, TV text, 700x260 title.
    Not tested with a real controller or on a TV.

- Dec 10, 2026: more care, more words (owner picked "trim + split + writing top-up"; pests can come in v1.1 if wanted,
  feeding skipped). Rule kept: **watering is the only need.** The rest are optional things you can see on the plant,
  never a to-do list, never a penalty for skipping.
  - **Trim:** old leaves tire out as a plant grows (one per ~0.9 stage, up to 3, never on the starter). They're drawn
    yellow with brown edges, flopped over the pot rim. "Trim old leaves" in the panel snips them: snip sound, a line
    from the plant, and 12 hours of growth at 1.25x. Fields `P.tired`, `P.tiredAcc`, `P.boostUntil`; `records.trims`.
  - **Split:** fern, calathea, snake plant and succulent split in two once full for their pot (medium or big pot);
    the starter "splits off a jar" from stage 3. The original keeps its pot at about half size, the new one goes in
    the next pot down at the best free spot and gets named. No room: the other half goes to a friend. `records.splits`.
    This gives the fern and calathea (no cuttings) a way to make more plants.
  - Writing: 5 more everyday lines per plant (8 to 9 each now), trim lines for 8 plants, split lines for 5.
  - Species names keep "Boston" capitalized mid-sentence (`HH.P.lower`).
  - Fix (owner spotted on the sheet): monstera split cuts reached past their leaf and sliced neighbors and stems.
    Each leaf is now cut on its own small sheet (cut-out look) or clipped to its outline (old look).
  - `tools/plants.html`: the plant design sheet. Every species at 6 growth stages, then each mood, tired leaves,
    root-bound, leaning, hanging and jar cuttings, drawn live by `js/plants.js`. Private copy for the owner:
    https://claude.ai/artifact/A3djCwdghdE1o2AjgBYB81 (staged from the notes folder `hh-sheet/`).
  - Tested in the browser at 800x450 and 700x260: trim, split (fern and starter), naming, save and reload, tired leaves
    accruing over 120 hours away. Not tested on a phone.

- Dec 10, 2026: **Gemini backgrounds, now the default look.** Made in the owner's Gemini (Chrome, chat "Risograph
  Apartment Print") from the prompt below, with extra asks: keep it pale like an underprint; a wide double window
  with a full-width sill (sideways); then "the same apartment as a tall 9:16 picture" with the sill about 62% down
  (upright). Gemini kept its inked outlines even when asked for flat riso shapes; owner and I judged it in-game and
  went with it.
  - `art/bg-day.webp` (sideways, 1920x1046, ~540 KB) and `art/bg-day-tall.webp` (upright, 1080x1952, ~570 KB),
    each cropped of its paper border. Each loads the first time its orientation is needed. Source downloads stay
    out of the repo (Downloads, `Gemini_Generated_Image_zgv9ee...` and `..._gnnirk...`).
  - `ART.wide` / `ART.tall` in `js/scene.js` hold each painting's sill (where pots stand, back and front edges) and
    window opening. `paintedLayout` covers the screen with the picture, puts its sill near where ours would be,
    and moves the spots, shelf, hook and (upright) plant stand onto it. A paper wash (0.3) pushes it back; dawn,
    dusk and night tint it in code. The floor strip and the upright plant stand are still drawn over it.
  - Looks: default `painted`; `?look=drawn` or `#drawn` (playtest link) for the code-drawn window, which is also what
    shows until a painting loads. Older comparisons: `?look=old|quiet|halo`.
  - Tested at 800x450, 700x260, 1280x720 and 390x844, day and night, plus rotating. Not seen on a phone yet.
- Dec 10, 2026: **Painted dusk and night.** `art/bg-dusk.webp`, `art/bg-night.webp`, `art/bg-dusk-tall.webp` and
  `art/bg-night-tall.webp` (same sizes as the day files, ~530-555 KB each). Made with the paid Gemini API
  (`gemini-nano-banana-3`, $0.05 each) by relighting each day picture: the day file padded to exact 16:9 or 9:16,
  sent with "same picture at dusk / at night, every line in the same place, change only the light", then scaled
  and cropped back. Line overlap with the day picture is 92-95% at zero offset, so `ART.wide` / `ART.tall` positions
  still hold. `ART.<k>.phase` lists them; `phaseArt()` loads each the first time its phase comes up and `S.background`
  draws it instead of tinting the day one. Dawn, and dusk or night until their picture loads, still tint the day
  picture. Tested at 800x450 and 390x844, dusk and night (forced via `HH.S.phase`). Scratch work and the API
  recipe: side-session notes `gemini-capability-test.md`.
- Dec 10, 2026: **The loop: "all good", goals and a faster first day.** The owner asked what to do once everyone's
  watered. Answer: tell them they're done for now, show what's coming, and give them things to aim for.
  - **All good.** A new top button reads *Goals*, or *All good* (yellow, one wiggle and one toast) when nobody has a
    note, nobody's thirsty or soggy, and no box or rooted cutting is waiting. Either opens one sheet: *What's
    coming*, soonest first (next new leaves, cuttings rooting, a gift on the way, one "ready whenever you are" line
    for cuttings, splits, bigger pots and trims, who gets thirsty first, plants until the shelf or hook), then the
    goals. Never a count of anything missed. Also in the menu as "Goals and what's coming". Hidden during the intro.
  - **Goals** (`js/goals.js`, 13 of them, in rough order of reaching them): water, grow a leaf, pot a rooted cutting,
    three kinds, turn a plant, take a cutting, the shelf, trim, repot, hang a plant, split, full size, all nine
    kinds. Nothing expires. Nine unlock **pot styles** (speckled, sky glaze, "plant lady" mug, striped, grape,
    polka dot, two-tone, little face, gold), picked from a plant's panel ("Pot: …" cycles them); four unlock
    **window decor** (sun catcher, string lights that glow at dusk and night, a disco ball, a pigeon on the rail by
    day), each switchable on or off in the sheet. Decor shows in shelfies too.
  - New save fields, all optional: `goals {done, unseen, fresh}`, `decorOff`, `records.waters|turns|potted`,
    plant `potStyle`. Older saves tick what they've already done quietly and get one toast; anyone past the intro
    is credited with watering, and a potted pothos with potting a cutting.
  - **Faster first day:** growth is 10x below stage 1, 8x below stage 2 and 3x below stage 3 (`earlyMul` in
    `js/sim.js`), and the intro fig starts at 1.6. First evening: roots at about 1 hour, a gift at 2 hours, the
    fig's first new leaf at about 2.5 hours. `Sim.hoursToLeaf` and `Sim.hoursToThirst` feed the list.
  - Wide sheets now clear the arcade link: below the top bar on upright phones, right-aligned on short sideways
    screens.
  - Tested at 800x450, 700x260 and 390x844: a fresh game through watering to "all good", an old save picking up
    goals, the pot picker, and all four decor pieces. Not yet on a phone.
- Dec 10, 2026: **Housewarming, the short mode** (owner: "a version that plays through some arc in a few
  minutes … long term mode should be separate"). The title screen now leads with *Housewarming · 5 minutes*;
  *My windowsill · real time* is the long game, unchanged apart from clearer real-hours wording.
  - One week, Sunday to Saturday. Time stands still during a day; **Next day** jumps the plants 24 hours with the
    same sim (`clock()` in `js/game.js` is the run's clock in this mode, `Date.now()` otherwise). No timers.
  - Sunday: the fig arrives boxed in the dim corner (unbox, name, water, move it to the light), plus the coworker's
    pothos cutting, which roots by Tuesday. Monday to Friday: one gift a day, shuffled from the other seven kinds.
    Each morning a letter with overnight news (new leaves, roots, thirst, newly outgrown pots, new leaning, feuds).
  - **Neighbors** (`js/week.js`, this mode only): each kind likes or can't stand certain others (fern vs. snake
    plant, calathea vs. starter …). Neighbors are plants next to each other in the same row on screen. A plant next
    to one it can't stand grows at half speed and leaves a note; next to one it likes, 1.35x. Shown as chips.
  - **Saturday night party:** dusk, a burst on every plant, then stars (1 to 5), a title, and guest reactions
    in the chat style, with Play again, a plant shelfie, and "Try the real-time windowsill". Only the best stars
    are saved (`ml.hh.week.best`); a run itself isn't saved. Your real-time windowsill is kept aside, untouched.
  - Long mode wording: the end-of-intro letter and the "all good" toast now say outright that it runs on real
    hours, not game hours, and when the next thing happens.
  - Tested in the browser: a full week by script (gifts, rooting, feuds, party), the party screen, switching back
    to the real-time save, title at 700x260, upright phone HUD. Not played by hand start to finish yet; balance
    (stars, how often plants hit their pot size) is a first guess.
- Dec 10, 2026: **Louder plants, and the salty-plants cheat** (owner: over-the-top anthropomorphism; uncensoring
  as a cheat "is funny"). Every plant's lines were rewritten bigger and in character: the pothos swears and
  apologizes, the fig catastrophizes in caps, the fern swears grandly, the snake plant barely swears but lands it,
  the succulent is serene about it, the calathea writes one perfect swear per note, the starter only burps.
  - Swears are written in the text as `[word]` (`js/words.js`, `js/week.js`). `W.salt()` prints them as comic
    grawlix (#@$%!) by default, or as the real word with the cheat on. Only a fixed word list counts. Every
    toast, letter and plant quote passes through it.
  - The cheat: up, up, down, down, left, right, left, right, B, A on a keyboard or a controller, anywhere. On
    touch, tap the game's name on the title screen five times for a code pad. Entering it again turns it off;
    after the first unlock, Settings has a "Salty plants" switch. Stored in `ml.hh.salty`. How to play hints at it.
  - Mild to medium words only, always aimed at the plant's situation or each other, never at the player.
- Dec 10, 2026: **Today's sill, the daily puzzle** (owner: "go for it"; the answer to "what do you get for
  checking in?"). Real-time windowsill only, from three potted plants. `js/daily.js`.
  - Each calendar day: one social twist (an ex visiting, an audition for the sunniest spot, two plants who made
    up, someone in a mood) and, most days, weather on top (heatwave: only desert plants in the sunny middle; gray
    day: only tough plants in the dim corners). Light needs and the standing likes and dislikes always count.
  - Every puzzle is checked solvable with the player's own plants and spots (a capped backtracking solver).
    The day is seeded from the date and the save, so it doesn't change on reload; it's stored in `world.daily`.
  - On screen: the top button reads "Today's sill" until it's solved, the sheet has the day's group chat and who's
    unhappy and why, and every plant gets a green smile or pink frown by its pot. Moves are counted.
  - Solved: a letter, every plant grows 25% faster until midnight, a "Days solved" count (not a streak; skipping
    costs nothing) and a share button: an emoji grid of the sill before and after, plus the move count.
  - Also: `Sim.fixSpots` moves a plant off a spot another plant already holds, for old test saves that had it.
- Dec 10, 2026: **Plants hint at the cheat** (owner: plants should complain about being censored now and then).
  While salty plants is off, about 1 in 6 happy lines is a gripe about censorship (`W.CENSORED` in
  `js/words.js`), some giving part of the code or the touch trick (tap the title five times). The away group chat
  sometimes gets one too. They stop once the cheat is on.
- Dec 10, 2026: **Tool caddy: pruners and trowel** (owner: the can shouldn't be the only hands-on tool; tools should
  work like the can: pick up, use on as many plants as you like, put away).
  - Pruners and a trowel stand on the floor beside the can. Tap one to pick it up (it puts the can or the other
    tool down), tap plants, tap it again (or Back/Esc) to put it away. A held tool never opens the plant panel.
  - Pruners: trim tired leaves (leaves flutter down), or, with nothing to trim, take a cutting (a sprig flies to
    the new jar). Trowel: repot a rootbound plant (it hops, soil flies), or pot up a rooted cutting.
  - Wrong job: a short, in-character reason ("I'm FINE in this pot"). A tool at home hops when a plant needs it;
    while held, plants it can work on get a yellow ring.
  - Keyboard/controller: the tools are targets next to the can; confirm picks up, confirm on a plant uses it,
    Back puts it away. The plant panel still has every action as a button.
- Dec 10, 2026: **No move tool; dragging made easier to find** (owner agreed: dragging is already the direct way).
  A pressed-and-held plant lifts a little with a shadow before you drag. Today's sill says how to move plants
  (drag, or the panel's Move with keys or a controller), and the first time you close an unsolved puzzle a tip says
  "Drag a plant to move it. Drop it on another plant to swap them." (once, `flags.dragTip`).
- Dec 10, 2026: **Polish pass; Housewarming is now the training week** (owner: keep real hours for the long
  mode; the short mode should double as training).
  - One lesson a day, set up so it always happens: Sunday water and light; Monday the trowel (the bottle cutting
    roots overnight); Tuesday the pruners (the fig gets a tired leaf); Wednesday neighbors (a monstera moves in
    next to the fig, which can't stand it); Thursday repotting (the fig, or whoever's still in a small pot, outgrows
    it); Friday cuttings (a coworker's overgrown pothos arrives); Saturday party prep, including turning pots.
  - The lesson is boxed in each morning letter; the day chip up top is now a button that shows it again; a
    "Lesson done" toast confirms it. Random gifts are Monday, Tuesday and Thursday only.
  - Morning news and toasts now name the tools ("Repot it with the trowel"). The party letter calls it the
    training week and points to the real-time windowsill and its daily puzzle.
  - Share card re-rendered in the painted look (`tools/social.html` now loads the painted window and draws paper
    cut-outs; same Edge command).
  - Checked at 700x260: title, settings, menu, every Housewarming letter and the top bar. Manifest, icons and the
    404 page were already in place and current.
- Dec 10, 2026: **Needs show on the sill** (owner: you can't tell a plant is rootbound without opening it).
  A row of chips above each plant (`needsOf`/`drawNeeds` in `js/game.js`), drawn as the tool for the job: drop =
  water, crossed-out drop = soggy (stop), sun = wrong light, pruners = tired leaf, trowel = rootbound or a jar with
  roots, curved arrow = leaning (turn the pot). Up to three; the sticky note moves aside. Rootbound pots also show
  pale roots climbing over the rim. Explained in the first Housewarming letter, the long mode's first letter and
  How to play.
- Dec 10, 2026: **One way per job** (owner: tools didn't feel unified; some jobs had two ways, some one; tapping
  empty space should put a tool down).
  - Tools do care: can = water, pruners = trim or take a cutting, trowel = repot or pot up a cutting. The plant's
    card does the plant itself: turn, move, split, pot color, moisture meter, give away.
  - The card no longer does tool jobs; its care buttons ("Trim: grab the pruners") pick up that tool already
    aimed at the plant, so keyboard and controller players and the curious find the tools.
  - Tapping empty space puts down whatever you're holding, can included. The pruners and trowel stand in a
    small wooden crate next to the can.
- Dec 10, 2026: **Speech bubbles** (owner: yes to bubbles, for everyone, with the cheat changing them).
  Every 30-60 s (18-33 s with salty plants on) one plant says a short line (72 characters max) in a comic bubble
  above it, favoring plants with a reason to talk (thirsty, soggy, wrong light). Grawlix by default, real words
  with the cheat; without it, an occasional censorship gripe. With the cheat on, feuding neighbors sometimes
  argue in two bubbles (`W.ARGUE`). One bubble at a time; none while holding a tool or the can, dragging, moving,
  a toast or any sheet is up; tap a bubble to dismiss it. `updateBubbles`/`drawBubble` in `js/game.js`.
- Dec 10, 2026: **QA pass before launch.** Checked: syntax, leftovers, American spelling, brands; a headless
  logic check (`test/logic-check.js`: long absences, gifts, 240 daily puzzles all solvable, every dialogue line,
  a simulated week); in the browser a fresh first run, reload, care card round trip and a damaged code, an old
  save, 700x260 menus, phone, tablet, TV text, keyboard and a simulated controller. Fixed:
  - The sourdough (the ninth kind) could never arrive when the hook was the only free spot, so "Have all nine
    kinds" could stall. A trailing plant now moves up to the hook to make room. Goals says giving a plant away
    makes room when the sill is full.
  - The hanging hook sat off the top of the screen with the upright painted window, and behind the top-right
    buttons on short sideways screens. It now stays on screen.
  - Speech bubbles: TV and large text sizes, the TV safe margin, and clear of the top-right buttons.
  - A party guest was "on FaceTime" (a brand); now "on a video call".
  Not checked: a real phone, tablet, iPhone Safari, Xbox, a real controller.
- Dec 10, 2026: **Launched.** Repo `memoryleakgames/houseplant-havoc` (public, branch `main`, Pages from `/`),
  live at https://memoryleakgames.com/houseplant-havoc/. Home page spotlight (Skyfield moved to the first tile),
  sitemap entry, and the save helper's master copy committed at `site/brand/save.js`. Home picture:
  `tools/social.html#home` → `images/home-card.png` → `site/images/houseplant-havoc.webp`. The playtest artifact
  is no longer needed for testing; play the live site.
- Dec 10, 2026: **Desktop fixes** (owner, testing on desktop):
  - With a mouse the held can (and a held tool) follows the cursor, so every click landed on the can and
    toggled it; you couldn't click a plant. Now while held, only its empty spot on the floor (or in the crate)
    counts as clicking it (`hitCan`, `hitTool`).
  - Big sideways screens (at least 960x560): the plant card opens beside its plant, flipping to the left near
    the right edge (`placePanel`, `#panel.near`). Phones and upright screens keep the corner or top card.
- Dec 10, 2026: **Typing dots in speech bubbles** (owner: bubbles vanished before you could read them).
  A bubble first shows three bobbing dots for 1.1-1.8 s, like a messaging app (they only pulse with reduced
  motion), then the line, which now stays twice as long as before: 5.2 s plus 90 ms a character, up to 14 s.
- Dec 11, 2026: **Save fix** (found while building Millennial Trail): when a save couldn't be read, `load()` (and the
  next `write()`) copied it over the good backup. Now it goes to `ml.hh.save.broken`, `.bak` is left alone, and the
  game picks up from `.bak` (status `"recovered"`). `check` in game.js turns away saves with pieces missing. Save
  helper is now version 2, master copy updated. Tests: `node test/save-check.js`.
- Untested by hand: Today's sill on a phone, how hard days feel over a real week.

## Next / open

- Owner: play the loop. Pot styles aren't on the design sheet (`tools/plants.html`) yet.
- Real iPhone: run `test/storage.html` checks from the save doc; feel of pick-up-then-hold watering with a thumb.
- Real controller and TV checks (laptop on HDMI first) once `input.js` is pushed with the site.
- If `site/brand/input.js` changes before launch, re-copy it (the site's `tools/check_copies.py` compares copies).
- Brand `home-screen-tip.js` text is generic; the save doc suggested "Add it to your Home Screen and your plants
  stay put." That needs a site change (an optional data attribute), so it's left for the launch.
- Launch tasks (ask first): GitHub repo + Pages, home page card (1200x675 WebP), sitemap, studio CLAUDE.md line.
- v1.1: plant-sitting weekend mode (untimed, you advance Friday to Sunday yourself).

## Owner decisions (Dec 9, 2026)

- Look: **risograph print** (recommended option).
- Weekend plant-sitting mode: **right after v1**, not in it.
- Phone: **both sideways and upright.**
- Overwatering / care mistakes: owner doesn't know houseplants well and wants it researched. Asked for each plant to
  react to the *same* mistake in its own way (some get ornery, some get sloppy drunk...), with other millennial
  tropes layered onto the plants' personalities. See "Cast and reactions" below.

## Pitch

Your apartment windowsill, in real time. A handful of dramatic houseplants live there. Drop in for two minutes,
read the sticky notes they've left you, water whoever's thirsty, nudge the sun-lover into the light, and leave.
Come back in a day or a month: nobody has died. They've grown, and they have *feelings* about your absence.

## Core loop (one visit, 2 to 5 minutes)

1. **Welcome back.** The game works out time since `lastSeen` in one step. A note on the sill sums it up, and the
   joke scales with the absence (a few hours: nothing; a day: a sigh; a week: a group-chat transcript; a month: a
   family meeting and a drafted will). Never a bill, never a count of what you "missed."
2. **Look and tend.** Each plant shows its state through its drawing (droop, curled leaves, new growth) and a
   sticky note when it has something to say. Actions, all by hand, all touch-friendly:
   - **Water:** drag the watering can over a pot and hold to pour. Soil darkens as it fills.
     Overwatering is possible and is the classic plant-parent mistake: the plant gets "soggy and passive-aggressive"
     and stops growing until it dries out (hours, not days). No damage beyond that.
   - **Move:** drag pots between spots. Spots differ in light (bright middle, softer edges, a dim shelf). Each
     species has a preferred light; a plant in the wrong light grows slower and complains.
   - **Turn:** tap a plant's pot to turn it. Plants lean toward the window over time; a leaning plant is a joke,
     not a penalty.
   - **Talk:** tap the plant to read its note or get a line of dialogue. Personality lives here.
   - **Repot:** when a plant is root-bound (roots out of the drainage hole), drag it onto a bigger pot.
   - **Take a cutting:** grown plants can give a cutting. It goes in a jar of water on the sill, roots over a
     day or two, and becomes a new plant (or a gift: "You gave a pothos to your coworker. They now have 14.").
3. **Leave.** Saves after every action and when the tab hides. Nothing asks you to come back.

First visit has its own small story so it's fun right away: a delivery box (an $80 fiddle-leaf fig, impulse buy at
1 a.m.) and a pothos cutting from a coworker in an old kombucha bottle. Unbox, pot, name, water, place. The cutting
roots within the hour, so a second visit the same day shows something.

## Plants for v1 (8 species, one "not a plant")

| Plant | Personality | Thirst | Light | Note |
|---|---|---|---|---|
| Pothos | Chill, grows everywhere, unkillable, a little smug | 4 days | Any | Starter plant; cuttings make more |
| Fiddle-leaf fig | Anxious, expensive, drops a leaf if moved | 5 days | Bright | The impulse buy |
| Fern | Theatrical, writes wills | 1.5 days | Soft | The drama queen |
| Snake plant | Thrives on neglect, proud of it | 14 days | Any | Gets *worse* lines if fussed over |
| Succulent | Begs you to stop watering it | 12 days | Bright | Overwatering joke lives here |
| Monstera | Influencer, wants a photo of every new leaf | 5 days | Bright | New-leaf moment triggers a "post" |
| Calathea (prayer plant) | Moody, folds leaves up at night (real behavior) | 2 days | Soft | Moves with the time of day |
| Spider plant | Parent of many babies, overwhelmed | 3 days | Medium | Free cuttings ("babies") |
| Sourdough starter | Not a plant, lives on the sill anyway | 1 day | n/a | Needs "feeding"; gets sentient, never dies |

Thirst numbers are real hours/days from full to dry. Growth: about 6 visible stages, maturity in 2 to 3 weeks of
real time. The sill holds 6 spots; a small shelf above (2 spots, dim) and a hanging hook (1 spot) unlock as the
collection grows. Unlocking more space is the long-term goal, along with a plant journal of species you've had.

## Time away (with the approved save plan)

- One-step catch-up from `lastSeen`; negative time counts as zero; moving the clock forward is a free cheat.
- **Nobody dies.** Per plant, moisture falls to a floor of "dramatic" (droopy, sulking, will drafted). One watering
  brings any plant back the same visit.
- **Time away is a gift.** Growth keeps accruing while away, capped at about 3 weeks. Neglect slows growth (down to
  about half speed while dry), never to zero, so a long absence still means bigger plants.
- No streaks, reminders or notifications. Window light follows the real time of day, for looks only. The calathea
  folds up at night, also looks only.
- Save: `ml.hh.save` + `.bak`, envelope `{v, game:"hh", savedAt, build, data}`. Master helper at
  `site/brand/save.js`, copied to `houseplant-havoc/js/save.js`. Care card = save code `MLHH1-...` plus `.txt` file;
  offered from the menu and once after the first week, never pushed again. Title screen always has "Have a care card?"
- Ask `navigator.storage.persist()` once the player has a save worth keeping (after the first cutting roots).
- A small `test/storage.html` page for the iPhone checks listed in the save doc, before relying on them.

## Satire

The target is plant-parent culture, never the player:
- The plants are the dramatic ones: wills, group chats, passive-aggressive notes, the monstera's "content."
- The gear: a moisture meter you bought and never use, a grow light that makes the apartment look like a crime
  scene, the plant-ID app that says everything is "probably a pothos," a $40 "self-watering" pot.
- The culture: naming plants, a "plant shelfie" share card, plant-swap meetups, buying plants instead of therapy,
  the coworker with 14 pothos.
- Welcome-back notes always land on the plants overreacting, never on "you neglected them."

## Look (proposal)

Every live play screen: pixel world (Block Lobbers), '98 desktop (Click-o-Mania), icon grid (Subscription Snake),
fake quiz site (kitchen quiz), corner shop (Then vs Now), dial-up mail client (Inbox Zero Hero), flat plan-view
icons (Cheat Day), calendar puzzle (Some Me-Time), boxed action figures (Throwback Attack), painted storybook
magazine (Dad Sports), floating realm (Skyfield).

Proposal: **a risograph print.** The whole play screen looks like a two-to-three-ink riso poster of an apartment
window: grainy cream paper, flat ink shapes, halftone shading, slight misregistration where inks overlap. It fits
the satire (the plant-shop zine, the Etsy print on the wall) and nothing live looks like it. It is flat and grainy,
not painterly, so it doesn't read like Dad Sports' paintings.

- **Painted in Gemini:** the background only: wall, window, view outside, the empty sill and radiator, in day,
  dusk and night (dawn is the day picture tinted in code).
- **Drawn in code:** everything that changes: plants (drawn procedurally, so every growth stage, droop and lean
  matches exactly and plants can grow smoothly), pots, soil, the watering can, jars, sticky notes, sun patches.
  Code draws in the same riso inks with a grain overlay and a 1 to 2 px offset second ink, so the plants sit in the
  print.
- Inks: fluorescent pink, green (teal-leaning), sunflower yellow and blue on cream paper.
- Menus, buttons and the arcade bar stay on the studio frame (Rubik, outlines). Sticky notes are in-world.

### Gemini prompt (day; paste into the Gemini app)

> A risograph print, 16:9 landscape, of the inside of a small, slightly worn city rental apartment, looking straight
> at one big old double-hung window. Straight-on, eye level with the windowsill, symmetrical, no perspective tilt.
> A deep, painted wooden windowsill runs across the full width of the picture; its front edge is one perfectly
> straight horizontal line about one quarter of the way up from the bottom. The sill top is completely empty: no
> plants, no pots, no objects. Below the sill, an old radiator. Through the glass: a brick apartment building across
> a narrow street, a fire escape, a rooftop water tower and a strip of sky. Leave the middle of the sill and the
> lower half of the window panes calm and uncluttered. Keep the window centered so the middle third of the picture also works on its own as a tall crop. Printed in only four inks: fluorescent pink, teal green,
> sunflower yellow and medium blue, on warm cream paper, with visible grain, halftone dots for shading and slight
> misregistration where inks overlap. Flat shapes, no outlines, no gradients other than halftone. Cozy, a little
> funny, like a print sold at a plant shop. Late-morning daylight. No people, no text, no logos, no curtains.

Then, in the same Gemini chat, ask for the same picture at dusk and at night:

> Same picture, with exactly the same composition and every object in the same place. Change only the light: dusk,
> the sky in pink and yellow inks, long shadows, a few windows across the street lit.

> Same picture, with exactly the same composition and every object in the same place. Change only the light: night,
> the sky deep blue ink, most windows across the street lit in yellow, the room lit softly from the left by a lamp.

Export each at the largest size Gemini gives. If the three don't line up exactly, the day picture alone is enough:
code can tint it for dusk and night.

## Scope for v1

In:
- Sill (6 spots), shelf (2) and hook (1) unlocks; 8 species + sourdough starter; 6 growth stages each.
- Water, move, turn, talk, repot (3 pot sizes), cuttings in jars.
- First-visit story; welcome-back notes in about 6 absence tiers; about 12 lines per species.
- Save helper (`site/brand/save.js` master + copy), care card code and file, storage-off notice, persist() ask.
- Plant shelfie share card (a picture of your sill).
- Synth sound (soft pours, leaf rustles), mute and text size in their own keys. Touch, mouse, keyboard.
- Sideways and upright phones (portrait crops the window and adds a plant stand row); the 700x260 check; installable (manifest, icons); arcade bar, home-screen tip adapted
  ("Add it to your Home Screen and your plants stay put"), analytics.
- `test/storage.html` for the iPhone storage checks.

Later (v1.1+):
- Plant-sitting weekend mode (the approved doc puts it in the first version; proposed to follow, see questions).
- More species, pests as comedy ("fungus gnats have formed a band"), plant-swap events, seasons.

## Cast and reactions (researched Dec 9, 2026)

Real care facts drive each plant's needs and the *look* of its trouble; the personality decides how it acts it out.
Mistakes: too dry, too wet (overwatered), wrong light, and being moved or fussed over. Nothing is permanent: one
round of the right care fixes it the same visit (too-wet dries out in a few hours on its own).

| Plant | Real behavior (research) | Personality / trope | Too dry | Too wet | Wrong light | Moved / fussed |
|---|---|---|---|---|---|---|
| Pothos | Forgiving, droops when thirsty, perks up | Golden-retriever friend, says yes to everything | Flops, "it's fine!!" | **Sloppy drunk**: sways, hiccups, texts its ex | Gets leggy, "vibes are off" | Loves it |
| Fiddle-leaf fig | Hates being moved, drops leaves; overwatering = brown spots, lower leaves drop | Anxious overachiever in therapy | Curled edges, catastrophizing | **Spiral**: trembles, drops a leaf, books a therapist | Drops a leaf, journals | **Spiral**: drops a leaf, "we need to talk about the move" |
| Fern | Crisps fast when dry, likes humidity | Theater kid | **Faints**, drafts a will | Soggy, "I'm drowning (literally) (figuratively)" | Wilts at the bright spot, needs shade | Enjoys the audience |
| Snake plant | Thrives on neglect; overwatering = soft yellow leaves, root rot | Stoic, sets boundaries, "I'm good, actually" | Thrives, smug | **Ornery**: shakes, "I said I was FINE" | Fine anywhere | Ornery if watered while still damp |
| Succulent | Overwatered = mushy, translucent leaves; low light = etiolation (stretches) | Desert wellness minimalist | Loves it ("cleansing") | **Bloated**: puffy, "brunch mimosa regret" | **Stretches** toward light, "doing sun salutations" | Unbothered |
| Monstera | Low light = no leaf splits; overwatering = yellow leaves | Influencer | Droops, posts a sad selfie | **Vaguepost**: turns away, "some people..." | No splits = "no content," pivots to a podcast | Asks for a photo of the new angle |
| Calathea | Crispy edges from dry air or tap water; folds up at night (prayer plant) | High-maintenance, filtered-water-only, sensitive | **Crispy**: curled brown edges, passive-aggressive notes | Limp, cancels plans | Fades in the bright spot | Folds up, needs "a minute" |
| Spider plant | Brown tips from fluoride or dry soil; makes "babies" on runners | Overwhelmed millennial parent | Brown tips, "mommy needs juice" | Brown tips, naps | Pale | Babies cry |
| Sourdough starter | Needs feeding; hooch on top when hungry | Pandemic hobby, now sentient | Hungry: hooch, broods | Overfed: overflows the jar | n/a | n/a |

Layered tropes: therapy-speak, group chats, vagueposting, "self-care," the side hustle, brunch, influencers,
oversharing, setting boundaries, pandemic hobbies.

Research sources: [Leon & George on fiddle-leaf watering](https://www.leonandgeorge.com/pages/dry-vs-overwatered-fiddle-leaf-fig-plant),
[Epic Gardening on overwatered snake plants](https://www.epicgardening.com/overwatered-snake-plant/),
[Haws on crispy calatheas](https://haws.co.uk/blogs/thewonderfulworldofhaws/6-reasons-why-your-calathea-is-crispy-and-how-to-fix-it),
[RHS calathea guide](https://www.rhs.org.uk/plants/calathea/growing-guide),
[Epic Gardening on spider plant tips](https://www.epicgardening.com/spider-plant-brown-tips/),
[UC IPM houseplant problems](https://ipm.ucanr.edu/home-and-landscape/houseplant-problems/),
[Bloomberg: the one thing millennials haven't killed](https://www.bloomberg.com/news/features/2019-04-11/the-one-thing-millennials-haven-t-killed-is-houseplants),
[The Ringer on plants on Instagram](https://www.theringer.com/2017/7/3/16043212/plants-on-instagram-54498d39bc01).
Subculture details used: "plant parent," #plantshelfie, rare-plant hype (variegated cuttings selling for thousands),
plant swaps, propagation jars, plant-ID apps, grow lights, moisture meters, "new leaf!" celebrations.
