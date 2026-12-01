# Pulau Senja — a tiny island survival

[![Bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/cocik17/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/cocik17/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Bounty: https://make.fun/bounty/best-survival-game-20261130-2200

Referral: ydyxtegc — https://make.fun/r/ydyxtegc

A top-down 2D survival game that runs entirely from static files — no
library, no network, no build step. Open `game/index.html` in a desktop
browser, or serve it with `node serve.ts` and visit http://localhost:8080.

## Play

You are the lone survivor on a small island at dusk. Gather by day, build
before dark, and keep the fire between you and the wolves.

- **WASD / Arrows** — walk · **E / Space** — gather · **Click** — walk & gather
- **Q** — eat a berry · **F** — strike with the spear
- **1–4** or click the crafting panel — campfire, spear, torch, shelter
- **C** — expand the crafting panel · **P** — pause · **R** — restart

Wood comes from trees, stone from rocks, berries from bushes. Berries keep
your hunger up; an empty stomach drains your health. A campfire's light is a
safe zone at night, a torch scares wolves off, a spear fights them, and a
shelter heals you through the night. Survive until dawn — then do it again.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning, palette, crafting recipes
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — terrain, nodes, day-night cycle, wolf AI, campfire light
- `game/src/craft.js` — recipes and what building them does
- `game/src/render.js` — canvas drawing: world, survivor, HUD, crafting panel
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover|night|craft|dawn`)
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `serve.ts` — tiny static server for local play
- `shots.json` — the four screenshot scenes

## License

MIT — see `LICENSE`.
