[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/impaczynw04312-rgb/tideglass-keeper/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/impaczynw04312-rgb/tideglass-keeper/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

# Tideglass — The Keeper's Last Light

A complete, original point-and-click adventure for the desktop browser. No install, no network — serve `game/` with any static server and open `index.html`.

**11:47 PM. Storm tide at midnight.** The mail ship *Petrel* is feeling her way toward the rocks with the mail and somebody's wedding oranges — and your beacon is dark: salt-fogged lens, bone-dry reservoir, one rusty valve, and a channel buoy whose rope is frayed to a whisper. You are **Wren**, keeper of the light. **Miso** the cat supervises from the good chair.

## The puzzle chain

Everything you need is in four painted scenes — the keeper's cottage, the lamp room, the storm jetty, and the boathouse chart room off the jetty annex — but nothing works in the wrong order:

1. **Brass key → keeper's stores → lens cloth.** Nothing else may touch the great glass (keeper's rule one).
2. **Wrench → rusty valve → fill the oil can → fill the reservoir.** Three turns widdershins, mind the drip; the tide chart and the logbook both know things.
3. **Wireless → talk to Capt. Mara aboard the Petrel.** A branching radio conversation (three ways to answer her first call) agrees the plan: her compass is spinning and the channel buoys have torn loose.
4. **Boathouse → tarred twine → splice the buoy rope.** Through the green annex door: the hanging rowboat *Miso*, the channel chart table, the great tide clock, and a fat spool of tarred twine on the stores shelf. The buoy cannot be launched until her frayed rope is spliced.
5. **Jetty → launch the channel buoy → fire the signal flare.** Heave the spliced buoy into the safe water, take the one dry flare from the crate, and fire it red over the channel so Mara can steer for it.
6. **Cloth → polish the lens. Matches → light the lamp.** Buoy, flare, beam — clean glass, full oil, then fire, and a road of light unrolls across the black water.

Along the way: read the tide chart, the logbook, the channel chart and the storm; talk to Miso (translations provided); pet the cat (scored); shout at the *Petrel* from the jetty (the wireless carries better); watch her creep closer to the rocks as the night — and your progress — advances. Finish with a keeper grade (S/A/B/C), stars, time, moves, hints, cat pets and keepsakes on the win banner, plus an ending variant for your grade.

## Systems around the chain

- **Tide clock.** Flood, high water, storm tide: the phase in the top bar (and the hand on the boathouse tide clock) tracks your progress toward the red midnight mark.
- **Four hidden keepsakes** — a cowrie shell, a prism shard, a gull feather and a brass compass, one glinting in each scene. Optional, scored (+25 each), tracked in the journal.
- **Ten achievements** with toast banners: Tools of the Trade, Voice in the Static, Four Rooms One Storm, Splice the Mainbrace, Mark the Channel, Red Over the Channel, The Cat Approves, Keepsake Hunter, Keeper of Small Things, The Beacon Is Lit.
- **Scene map with fast-travel** (Map button or **G**): click any visited room on the keeper's map to hurry there.
- **Save / load** (top buttons, **V** / **B**): one save slot in `localStorage`, restoring scene, inventory, flags, keepsakes, achievements and score state. Still zero network requests.
- **Ending variants** by keeper grade, from "Keeper of the First Order" (S) to "Alive and Lit" (C).

## How to play

- **Mouse:** click a hotspot and Wren walks there and uses it. Click an inventory item, then a hotspot, to use the item there ("Use Tarred Twine on Rope & Channel Buoy"). Right-click an item to examine it. **Look / Use / Talk** verb chips change what a click means. Top buttons: Hint, Journal, Map, Save, Load, Sound.
- **Keyboard:** ←/→ or A/D walk, **Tab** cycles hotspots, **Enter** interacts (or advances dialogue), **L/U/T** pick a verb, **1–7** pick items — or a dialogue choice while one is open — **H** hint, **J** journal, **G** map, **V** save, **B** load, **M** mute, **R** restart, **Esc** deselect/close.
- The **objective line** always tells you the next job; the **journal** keeps the thirteen-step checklist plus keepsakes, achievements and the tide phase; **Hint** gives a contextual nudge in Wren's own voice.

## What's inside

- **Four hand-painted scenes**, drawn fresh every frame on canvas — layered gradients, seeded brush strokes, animated fire, rain on glass, forked lightning, a pitching ship, foam bursting over rocks, string lights, signal flags, dust motes, storm gulls, a striped tower streaming with rain, and a boathouse with a hanging rowboat, chart table and tide clock. No image files at all.
- **A walking, lantern-carrying keeper** with a fluttering scarf, and an orange cat with strong opinions and a full dialogue tree of translations.
- **33 hotspots** with hover labels, pulsing markers and written responses for look/use/talk — including witty refusals for wrong item combinations — and **7 inventory items** (brass key, oil can, wrench, lens cloth, storm matches, signal flare, tarred twine).
- **Dialogue system** with portraits (Wren, Miso, Capt. Mara, the logbook, the *Petrel*, the narrator), a typewriter line, and **branching choices**: answer the Petrel's distress call three ways, each with its own exchange.
- **Synthesized sound**: rain and wind ambience, fireplace crackle, and a mechanical voice for every action — key, valve squeak, pouring oil, wireless static, the buoy's bell, a flare whooshing skyward, a struck storm match, the ship's horn. No audio files.
- Deterministic and offline: the game makes **zero network requests** (the save slot lives in `localStorage`).

## Files

- `game/index.html` — the page shell
- `game/src/game.js` — state, hotspots, puzzle chain, dialogue, tide clock, keepsakes, achievements, map, save/load, HUD, input, screenshot staging (`?shot=cover|lamp|cat|win`)
- `game/src/art.js` — all four painted scenes, Wren, Miso, item icons, portraits
- `game/src/audio.js` — WebAudio synth ambience and effects
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — tiny static server for local play

## Play offline

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`.

## License

MIT — see `LICENSE`.
