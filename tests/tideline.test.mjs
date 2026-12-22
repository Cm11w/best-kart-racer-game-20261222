// TIDELINE GP tests: honest counts, tide flips, canal surge vs mud, the
// one-spin anchor, drift boost, comeback item weighting, a full simulated
// race to the finish, and the hand-in dossier under its caps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KARTS, ITEMS, TIDES, SEG_LEN, MUD_MAX, MAX_SPEED } from '../game/src/config.js';
import { TRACKS, buildTrack } from '../game/src/tracks.js';
import { createRace, updateRace } from '../game/src/race.js';
import { updateKart, tideForLap, canalState } from '../game/src/physics.js';
import { grantItem, useItem, applyHit, checkItemPickup } from '../game/src/items.js';
import { aiInput } from '../game/src/ai.js';

const here = dirname(fileURLToPath(import.meta.url));

test('honest counts: 4 tracks x 3 tides x 8 karts = 96 setups, 5 items', () => {
  assert.equal(TRACKS.length, 4);
  assert.equal(TIDES.length, 3);
  assert.equal(KARTS.length, 8);
  assert.equal(Object.keys(ITEMS).length, 5);
  assert.equal(TRACKS.length * TIDES.length * KARTS.length, 96);
  for (const track of TRACKS) {
    const built = buildTrack(track);
    assert.equal(built.canals.length, 2, track.name + ' has two canals');
    assert.ok(built.count > 150, track.name + ' is a real loop');
    assert.ok(built.segments.some(s => s.items.length === 5), track.name + ' has item rows');
  }
});

test('the tide flips which canal is open, lap by lap', () => {
  assert.equal(tideForLap(1).openZone, 0);
  assert.equal(tideForLap(2).openZone, 1);
  assert.equal(tideForLap(3).openZone, 0);
  assert.ok(tideForLap(3).boost > tideForLap(1).boost, 'flood surge is strongest');
});

test('open canal surges, the same canal next lap is a mud trap', () => {
  const race = createRace({ track: TRACKS[0] });
  const canal = race.built.canals[0];
  const z = (canal.start + 4) * SEG_LEN;
  const kart = race.karts[1];
  Object.assign(kart, { z, x: canal.side * 1.25, speed: 5200, lap: 1 });
  assert.equal(canalState(race, kart), 'open');
  for (let i = 0; i < 50; i++) { kart.z = z; updateKart(race, kart, { steer: 0, gas: true, brake: false, drift: false }, 1 / 30); }
  assert.ok(kart.speed > MAX_SPEED * 1.05, `surge speed ${kart.speed}`);
  Object.assign(kart, { z, x: canal.side * 1.25, speed: 5200, lap: 2 });
  assert.equal(canalState(race, kart), 'mud');
  for (let i = 0; i < 90; i++) { kart.z = z; updateKart(race, kart, { steer: 0, gas: true, brake: false, drift: false }, 1 / 30); }
  assert.ok(kart.speed <= MUD_MAX + 60, `mud cap ${kart.speed}`);
});

test('anchor hit spins exactly once; shield eats the hit instead', () => {
  const race = createRace({ track: TRACKS[0] });
  const kart = race.karts[2];
  Object.assign(kart, { z: 5000, x: 0, speed: 5000, lap: 1 });
  assert.equal(applyHit(race, kart, 'anchor'), true);
  assert.ok(kart.spinT > 0);
  assert.equal(applyHit(race, kart, 'anchor'), false, 'no double spin');
  for (let i = 0; i < 80 && kart.spinT > 0; i++) updateKart(race, kart, { steer: 0, gas: true, brake: false, drift: false }, 1 / 30);
  assert.equal(kart.spinAngle, 0, 'rotation completes and resets');
  assert.ok(kart.invulnT > 0, 'brief grace after the spin');
  kart.invulnT = 0; kart.shield = true;
  assert.equal(applyHit(race, kart, 'anchor'), false);
  assert.equal(kart.shield, false);
  assert.equal(kart.spinT, 0);
});

test('drift charges and releases into a boost', () => {
  const race = createRace({ track: TRACKS[0] });
  const kart = race.karts[0];
  const straight = race.built.segments.find(s => Math.abs(s.curve) < 0.5);
  Object.assign(kart, { z: straight.index * SEG_LEN, x: 0, speed: 5600, lap: 1 });
  for (let i = 0; i < 40; i++) {
    kart.z = straight.index * SEG_LEN; kart.x = 0; kart.speed = Math.max(kart.speed, 5200);
    updateKart(race, kart, { steer: 1, gas: true, brake: false, drift: true }, 1 / 30);
  }
  assert.ok(kart.drift.charge > 0.55, `charge ${kart.drift.charge}`);
  updateKart(race, kart, { steer: 0, gas: true, brake: false, drift: false }, 1 / 30);
  assert.ok(kart.boostT > 0, 'release pays out as boost');
});

test('items: comeback weighting, pickup, and use', () => {
  const race = createRace({ track: TRACKS[0] });
  const last = race.karts[7]; last.position = 8;
  let beams = 0;
  for (let i = 0; i < 200; i++) if (grantItem(race, last) === 'beam') beams++;
  assert.ok(beams > 60, `last place beam rate ${beams}/200`);
  const leader = race.karts[1]; leader.position = 1;
  for (let i = 0; i < 200; i++) assert.ok(!['beam', 'gulls'].includes(grantItem(race, leader)));
  // pickup from a real crate row, then use it
  const row = race.built.segments.find(s => s.items.length === 5);
  const player = race.karts[0];
  Object.assign(player, { z: row.index * SEG_LEN + 10, x: 0, speed: 4000, item: null, finished: false });
  race.time = 10;
  assert.equal(checkItemPickup(race, player), true);
  assert.ok(player.item);
  player.item = 'anchor';
  const trapsBefore = race.traps.length;
  assert.ok(useItem(race, player).includes('ANCHOR'));
  assert.equal(race.traps.length, trapsBefore + 1);
});

test('a full simulated race runs grid to finish with sane state', () => {
  const race = createRace({ track: TRACKS[0], difficultyIdx: 1, mode: 'cup' });
  let t = 0, useTimer = 0;
  while (race.state !== 'finished' && t < 400) {
    const drive = aiInput(race, race.player, 1 / 30); // autopilot for the player seat
    updateRace(race, drive, 1 / 30);
    useTimer -= 1 / 30;
    if (race.player.item && useTimer <= 0) { useItem(race, race.player); useTimer = 2; }
    t += 1 / 30;
    for (const k of race.karts) assert.ok(Number.isFinite(k.z) && Number.isFinite(k.x) && Number.isFinite(k.speed));
  }
  assert.equal(race.state, 'finished', `finished at t=${t.toFixed(1)}`);
  assert.ok(t > 30 && t < 240, `race duration ${t.toFixed(1)}s`);
  assert.equal(race.results.length, 8);
  assert.ok(race.player.position >= 1 && race.player.position <= 8);
  assert.equal(race.cupPoints.reduce((a, b) => a + b, 0), 39, 'cup points 10+8+6+5+4+3+2+1');
});

test('every track can be raced to the finish by the AI field', () => {
  for (const track of TRACKS) {
    const race = createRace({ track, difficultyIdx: 2 });
    let t = 0;
    while (race.state !== 'finished' && t < 400) {
      updateRace(race, aiInput(race, race.player, 1 / 30), 1 / 30);
      t += 1 / 30;
    }
    assert.equal(race.state, 'finished', track.name);
  }
});

test('hand-in dossier builds under the caps', () => {
  const out = mkdtempSync(join(tmpdir(), 'tideline-out-'));
  execFileSync(process.execPath, [join(here, '..', 'main.ts')], {
    env: { ...process.env, MAKEFUN_OUTPUT_DIR: out }, stdio: 'pipe',
  });
  const dossierPath = join(out, 'dossier.json');
  assert.ok(existsSync(dossierPath));
  const dossier = JSON.parse(readFileSync(dossierPath, 'utf8'));
  assert.ok(JSON.stringify(dossier).length > 1000);
  assert.ok(existsSync(join(out, 'game', 'index.html')));
  assert.ok(existsSync(join(out, 'screenshots', '1-cover.jpg')));
});
