# Lantern Ice — Aurora Curling Club

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/jesinahila234-tech/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/jesinahila234-tech/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling match under the aurora: you skip the amber **Ember** rink
against the teal **Frost** rink, whose skip plans guards, draws, freezes and
take-outs by simulating the ice before every delivery.

## The match

- 4 ends, 8 stones per team per end, thrown alternately. The team with the
  **hammer** throws last; score and you hand the hammer over, blank the end
  and you keep it. Tied after four? An extra end decides it.
- Stones **curl** harder as they slow. Choose the turn, set the weight, then
  **sweep** to stretch the stone and straighten its line — the brush trail
  you leave on the pebble is real, and it fades as the ice settles.
- Guards in the free-guard zone are protected early in the end, hog-line
  stones that never arrive are pulled, and only stones in the house count:
  closest stone scores, one point for every stone nearer than the other
  rink's best.

## Controls

- **Mouse** — place the skip's broom (your aim line). `←`/`→` nudge it.
- **Q / E** (or click the turn buttons) — in-turn / out-turn.
- **Hold mouse or Space, release** — charge the weight and deliver.
  The meter is marked Guard / Draw / Hit / Peel.
- **Hold or mash Space / mouse while your stone slides** — sweep.
  Harder sweeping carries the stone farther and holds its line.
- **H** help · **P** pause · **R** restart · **M** mute.
- On the title screen, **1 / 2 / 3** pick the Frost skip's strength.

## Run it

Static files, no build step, no network: serve `game/` with any static
server (`node serve.ts`, then open the printed address) or hand the entry in
with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Layout

- `game/src/config.js` — sheet geometry, teams, tuning
- `game/src/physics.js` — sliding, curl, collisions, shot simulation
- `game/src/rules.js` — house, counting, scoring, free-guard zone
- `game/src/ai.js` — the Frost skip's shot planning
- `game/src/render.js` — ice, house, stones, sweepers, scoreboard
- `game/src/main.js` — match flow and the delivery loop
- `game/src/input.js`, `audio.js`, `shots.js`, `rng.js` — input, synthesized
  sound, screenshot scenes, seeded randomness
