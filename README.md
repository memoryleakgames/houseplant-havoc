# Houseplant Havoc

A cozy windowsill of dramatic houseplants that grow in real time. Water, move, turn, repot and take cuttings.
Nobody dies while you're away; they just get dramatic about it. A MemoryLeak Games game, served at
https://memoryleakgames.com/houseplant-havoc/.

The first MemoryLeak game that saves. Plain HTML, CSS and JavaScript with a canvas; no build step.

## Run locally

```
python -m http.server 8000
```

then open http://localhost:8000/. Opening `index.html` from disk also works.

## Files

- `index.html`, `css/game.css`: the page and the studio frame (menus, panels, notes).
- `js/save.js`: the studio save helper (copy of `site/brand/save.js`; never load it from `/brand/`).
- `js/riso.js`: riso-print inks, halftone and grain. `js/scene.js`: the window, sill and spot layout.
- `js/plants.js`: species data and the code-drawn plants. `js/sim.js`: moisture, growth, catch-up, gifts.
- `js/words.js`: everything the plants say. `js/sound.js`: synth sounds. `js/game.js`: input, UI, saving.
- `test/gallery.html`: every plant at every stage and mood. `test/storage.html`: the iPhone storage checks.
- `test/logic-check.js`: a headless check of the simulation, puzzles and dialogue: `node test/logic-check.js .`
- `test/save-check.js`: checks that a broken save never costs the backup: `node test/save-check.js`
- `tools/icon.html`, `tools/icons.py`, `tools/social.html`: sources for the icons and the link-preview card.
- Painted backgrounds from Gemini go in `art/` and get listed in `ART.files` in `js/scene.js`.

Testing tip: in the browser console, `HH.debug.away(48)` pretends you were gone 48 hours.
