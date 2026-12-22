# TIDELINE GP — every lap the tide floods a new shortcut: 4 harbor tracks · 3 tide states · 8 karts · 5 items · 96 race setups

[![make.fun](https://make.fun/badge.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Cm11w/best-kart-racer-game-20261222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Cm11w/best-kart-racer-game-20261222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A pseudo-3D kart racer on a tidal harbor. Eight karts on a grid, three laps,
item crates on the racing line, a finish gantry you can cross first — and one
rule that changes every lap: **the tide floods a new shortcut**.

## The tide is the track

Every track has two canals, one on each side of the road, signed at the
entrance. The tide state of the current lap decides which canal is open
water and which has drained to mud:

1. **Lap 1 — SURUT (low tide).** The first canal is a fast dry channel; the
   second is a mud trap that caps your speed if you stray in.
2. **Lap 2 — PASANG (rising).** The tide turns: last lap's shortcut is now
   mud, and the other canal floods open with a surge that shoves you forward.
3. **Lap 3 — BANJIR (flood).** The whole pier floods, the first canal opens
   again with the strongest surge of the race, and the final lap is a sprint
   through standing water.

The HUD tide gauge, the canal entrance signs (cyan `SHORTCUT OPEN`, brown
`MUD — KEEP OUT`), the flow chevrons on open water and the minimap markers
all say the same thing, so the shortcut is discovered by reading the harbor,
not by memorising it. AI drivers hunt the open canal too — and sometimes get
it wrong and bog down in the mud.

## The race

- **4 harbor tracks** — Lantern Quay, Gullwatch Cliffs, Container Yard,
  Lighthouse Loop — as a single race or a 4-race Harbor Cup with points
  (10-8-6-5-4-3-2-1) and final standings. Three AI difficulties.
- **8 karts** with original names and colours: you (the Harbormaster) against
  Capt. Brine, Mira Tidepool, Old Pierre, Sable Netmender, Gus Lantern, Wren
  Saltmarsh and Nana Barnacle. Grid start, 3-2-1-GO countdown, live standings.
- **5 items** from `?` crates, weighted by position so last place gets the
  comeback: Tide Boost, Anchor Drop (one spin, exactly once), Gull Swarm
  (mobs the kart ahead), Lighthouse Beam (huge last-place boost), Buoy Shield
  (blocks one hit).
- **Drift with intent:** hold Shift and steer to charge blue, then orange
  sparks; release for a boost sized by the charge. Boosts, canal surges and
  spins all read at a glance.
- **HUD built for thumbnails:** LAP and POS counters, item slot with icon and
  name, speedometer, minimap with kart dots and canal markers, tide gauge.
- Procedural WebAudio (engine, pickup, boost, spin, countdown, finish
  jingle), mute with M. Keyboard (WASD/arrows, Shift drift, Space item,
  P pause, R restart) and mouse (click menus; hold to accelerate, move to
  steer). Fully offline: no network requests, no external assets.

The counts are real and tested: 4 tracks × 3 tide states × 8 karts = **96
race setups**, 5 items, 2 canals per track whose open/mud state flips with
the lap.

## Play / build

- Play: `node serve.ts`, then open http://localhost:8080 (static, offline).
- Hand in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` +
  `screenshots/` and writes `dossier.json` via the vendored make.fun library.
- Tests: `node --test tests/tideline.test.mjs` — honest counts, tide flips,
  canal surge vs mud cap, one-spin anchor, drift boost, item comeback
  weighting, a full simulated race to the finish, and the dossier under cap.
- Screenshots: `?shot=cover|grid|item|finish` arrange real race state and
  render it through the normal renderer (see `shots.json`).

Structure: `game/src/config.js` (roster/items/tides), `tracks.js` (4 tracks
+ canals), `physics.js` (drift/boost/spin/canal), `ai.js` (racing line +
item use), `items.js` (5 items), `render-road.js` (pseudo-3D road),
`render-sprites.js` (procedural karts/scenery), `hud.js` (counters/minimap/
tide gauge/menus), `audio.js`, `input.js`, `race.js` (grid/lap/finish/cup),
`main.js` (wiring + screenshot presets).

MIT licensed. Original idea, names, art and sound; no external assets.
