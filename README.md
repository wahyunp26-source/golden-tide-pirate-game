# ⚓ GOLDEN TIDE — a pirate game of wind, trade & thunder

[![Rank](https://make.fun/badge/best-pirate-game-20261130-1000/wahyunp26-source/golden-tide-pirate-game/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)
[![Reward](https://make.fun/badge/best-pirate-game-20261130-1000/wahyunp26-source/golden-tide-pirate-game/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)
[![make.fun](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000)

A complete top-down pirate game built for the [make.fun best-pirate-game bounty](https://make.fun/bounty/best-pirate-game-20261130-1000). Captain the Golden Tide across a charted sea: read the wind, trim your sails, trade rum and silk between five ports, hire a crew, and sink the King's hunters with broadsides drawn in gold on the water.

## How to play

- **◀ ▶ / A D** — steer the helm (she answers at once, better with way on)
- **W / S** — raise / lower sail (bare poles → reefed → half → full → all canvas)
- **SPACE** — fire a starboard broadside · **Q** — aim a port broadside, **F** — fire it
- **E** — dock at a port (or press Enter) · **M** — mute · **R** — sail again after sinking

Wind matters: sailing into the wind leaves you in irons, a beam reach is the fast point, and running before it is quick but slower than a reach. Cargo weight slows you down; a full hold is a slow hold. Crew size and morale set your cannon reload and helm crispness. Wages come due every time you leave port.

## The game

- **Charted sea** — a 6000×4200 hand-drawn chart: parchment grid, depth contours, dashed trade routes, a compass rose, five named ports, six islands, reefs, and a sea serpent in the empty corner ("HERE BE SERPENTS")
- **Trade** — rum, sugar, silk, gunpowder, spices, timber; each port buys one good dear and sells one cheap, so the loop pays
- **Crew** — hire hands at port, watch morale, pay wages; crew drives sail handling and gun reload
- **Combat** — sloops, brigs and galleons with distinct silhouettes; they patrol, chase, and flee when shot through; broadsides come with a golden aiming arc, recoil, smoke, splashes and splinters; sink one for loot and notoriety
- **Upgrades** — more cannons, hull repairs, a deeper hold at the shipwright
- **Sound** — everything synthesized with WebAudio: wind, waves, cannon boom, creaks, coins

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. No network requests, no build step — all art is drawn in code and all sound is synthesized.

## Layout

- `main.ts` — the hand-in program (Node 22 stdlib only): copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via the kit's `vendor/makefun-game.ts`
- `game/src/main.js` — the game loop, input, camera, screenshot scene seeds
- `game/src/wind.js` — wind, gusts, points of sail
- `game/src/sailing.js` — ship handling, sail trim, ship silhouettes
- `game/src/world-chart.js` — the charted sea: islands, reefs, ports, routes, compass rose
- `game/src/trading.js` — cargo, prices, buy/sell
- `game/src/crew.js` — hiring, wages, morale, reload
- `game/src/cannons.js` — aiming arc, broadsides, balls, smoke & splashes
- `game/src/enemy-ai.js` — sloops, brigs, galleons: patrol, chase, flee
- `game/src/hud.js` — top bar, wind compass, mini chart, port panel, title & end cards
- `game/src/audio.js` — synthesized WebAudio sound
