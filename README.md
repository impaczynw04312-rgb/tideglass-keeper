[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/impaczynw04312-rgb/tideglass-keeper/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/impaczynw04312-rgb/tideglass-keeper/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

# Tideglass — The Keeper's Last Light

A complete, original point-and-click adventure for the desktop browser. No install, no network — serve `game/` with any static server and open `index.html`.

**11:47 PM. Storm tide at midnight.** The mail ship *Petrel* is feeling her way toward the rocks with the mail and somebody's wedding oranges — and your beacon is dark: salt-fogged lens, bone-dry reservoir, one rusty valve. You are **Wren**, keeper of the light. **Miso** the cat supervises from the good chair.

## The puzzle chain

Everything you need is in two painted rooms — the keeper's cottage and the lamp room — but nothing works in the wrong order:

1. **Brass key → keeper's stores → lens cloth.** Nothing else may touch the great glass (keeper's rule one).
2. **Wrench → rusty valve → fill the oil can → fill the reservoir.** Three turns widdershins, mind the drip; the tide chart and the logbook both know things.
3. **Cloth → polish the lens. Matches → light the lamp.** Clean glass, full oil, then fire — and a road of light unrolls across the black water.

Along the way: read the tide chart, the logbook and the storm; talk to Miso (translations provided); pet the cat (scored); watch the *Petrel* creep closer to the rocks as the night — and your progress — advances. Finish with a keeper grade (S/A/B/C), stars, time, moves, hints and cat pets on the win banner.

## How to play

- **Mouse:** click a hotspot and Wren walks there and uses it. Click an inventory item, then a hotspot, to use the item there ("Use Brass Key on Keeper's Stores"). Right-click an item to examine it. **Look / Use / Talk** verb chips change what a click means.
- **Keyboard:** ←/→ or A/D walk, **Tab** cycles hotspots, **Enter** interacts (or advances dialogue), **L/U/T** pick a verb, **1–5** pick items, **H** hint, **J** journal, **M** mute, **R** restart, **Esc** deselect.
- The **objective line** always tells you the next job; the **journal** keeps the nine-step checklist; **Hint** gives a contextual nudge in Wren's own voice.

## What's inside

- **Two hand-painted rooms**, drawn fresh every frame on canvas — layered gradients, seeded brush strokes, animated fire, rain on glass, a pitching ship, foam bursting over rocks, string lights, signal flags, dust motes. No image files at all.
- **A walking, lantern-carrying keeper** with a fluttering scarf, and an orange cat with strong opinions and a full dialogue tree of translations.
- **15 hotspots** with hover labels, pulsing markers and written responses for look/use/talk — including witty refusals for wrong item combinations.
- **Dialogue system** with portraits (Wren, Miso, the logbook, the *Petrel*, the narrator) and a typewriter line.
- **Synthesized sound**: rain and wind ambience, fireplace crackle, and a mechanical voice for every action — key, valve squeak, pouring oil, a struck storm match, the ship's horn. No audio files.
- Deterministic, save-free, offline: the game makes **zero network requests**.

## Files

- `game/index.html` — the page shell
- `game/src/game.js` — state, hotspots, puzzle chain, dialogue, HUD, input, screenshot staging (`?shot=cover|lamp|cat|win`)
- `game/src/art.js` — both painted rooms, Wren, Miso, item icons, portraits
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
