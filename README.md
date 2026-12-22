# EMBER CUP GP

![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mizuseii/best-kart-racer-game-20261222-1600/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mizuseii/best-kart-racer-game-20261222-1600/reward.svg)

Entry for [best-kart-racer-game-20261222-1600](https://make.fun/c/best-kart-racer-game-20261222-1600) on make.fun.

**3 tracks · 8 racers · 6 items · 3 laps · drift-boost + slipstream.**

A top-down kart grand prix drawn entirely in Canvas 2D: Lantern Harbor's
docks and lighthouse hairpin, Ember Canyon's red-rock switchbacks, and the
midnight Neon Dockside circuit. You start last on the grid against seven AI
rivals who take racing lines, drift the fast corners, dodge your oil peels
and fire items back — with gentle rubber-banding so the pack never fully
escapes. Hold a drift to charge blue, then orange sparks; tail a rival to
build a slipstream tow; grab glowing ? boxes and spin the roulette.

## How to play

- **Track select:** click a card (or `1`/`2`/`3`, arrows), then **START RACE** / `Enter`.
- **WASD / arrows** drive, **Shift / Space** (hold while steering) drifts —
  release for a boost, longer drift = bigger boost.
- **E / F / click the item slot** uses your item. **Esc / P** pause, **R** restart, **M** mute.
- Grass, sand and water edges slow you down; barriers bounce; wrong way is flagged.
- HUD: position, lap, race clock + best lap, live standings, minimap with all
  8 karts, speedometer, item slot, drift-charge bar, slipstream indicator.
- Procedural WebAudio: engine pitch follows speed, countdown beeps, pickup /
  roulette / boost / hit / thunder / lap and finish jingles.

## The six items

| Item | Effect |
| --- | --- |
| 🌶 Ember Pepper | Instant flame boost |
| 🌰 Seeker Acorn | Homes in on the racer ahead, spins them out |
| 🍌 Oil Peel | Slippery trap dropped behind you |
| 🫧 Bubble Shield | Blocks one hit |
| 🔔 Storm Bell | Lightning slows everyone ahead of you |
| ☄ Comet Cloak | Invincible, very fast, barges rivals aside |

Roulette odds follow your position: leaders draw defence, trailers draw
comebacks. AI racers use every item too.

## Run it

```sh
node serve.ts            # play game/ locally
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

## Structure

- `game/index.html` — page shell (offline, no external assets)
- `game/src/config.js` — racers, items, roulette weights, tuning
- `game/src/tracks.js` — 3 themed waypoint loops, spline centerlines
- `game/src/kart.js` — kart state, start grid, spin-outs, boosts
- `game/src/physics.js` — grip model, drift-boost, slipstream, collisions
- `game/src/ai.js` — racing lines, corner braking, overtaking, rubber-banding
- `game/src/items.js` — item boxes, roulette, all six item effects
- `game/src/render.js` — pre-rendered track art, karts, particles
- `game/src/hud.js` — race HUD, minimap, speedo, menus, podium
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — procedural WebAudio
- `game/src/shots.js` — deterministic screenshot poses (`?shot=cover|race|chaos|finish`)
- `game/src/main.js` — game loop, race flow, camera
- `main.ts` / `serve.ts` — dossier hand-in and local server
- `screenshots/` — 1280×720 captures of the real game
