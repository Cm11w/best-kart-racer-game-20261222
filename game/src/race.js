// Race state machine: grid -> countdown -> racing (3 laps, tide turns each
// lap) -> finished results. Cup mode chains the four tracks with points.
import { KARTS, LAPS, DIFFICULTIES, CUP_POINTS, mulberry32, clamp } from './config.js';
import { buildTrack, minimapPoints } from './tracks.js';
import { updateKart, tideForLap } from './physics.js';
import { aiInput, aiUseItem } from './ai.js';
import { checkItemPickup, updateTrapsAndGulls } from './items.js';

export function createRace({ track, difficultyIdx = 1, mode = 'single', cupPoints = null, seed = 11 }) {
  const built = buildTrack(track);
  const rng = mulberry32(seed * 977 + track.id.length);
  const difficulty = DIFFICULTIES[difficultyIdx];
  // Grid: two columns behind the start line, player in slot 5 (row 3) so
  // there is a field to chase and a comeback to make.
  const gridOrder = [1, 2, 3, 4, 0, 5, 6, 7];
  const karts = KARTS.map((def, id) => {
    const slot = gridOrder.indexOf(id);
    const row = Math.floor(slot / 2), col = slot % 2;
    return {
      id, def, isPlayer: id === 0,
      z: -1400 - row * 1150, x: col === 0 ? -0.45 : 0.45,
      speed: 0, lap: 1, position: slot + 1, finished: false, finishTime: Infinity,
      item: null, itemAge: 0, shield: false, boostT: 0, boostPower: 1.3,
      spinT: 0, spinDur: 1.15, spinAngle: 0, invulnT: 0, slowT: 0,
      drift: { active: false, dir: 0, charge: 0 }, lean: 0, wheelSpin: 0,
      offroad: false, canal: null, bestLap: Infinity, lapStart: 0,
      topSpeedMul: id === 0 ? 1 : difficulty.aiSpeed * (0.965 + rng() * 0.055),
      ai: { skill: 0.8 + rng() * 0.45, lineOffset: (rng() - 0.5) * 0.5, canalLove: rng(), itemTimer: 1 + rng() * 2 },
    };
  });
  return {
    track, built, minimap: minimapPoints(built), karts, player: karts[0],
    difficulty, difficultyIdx, mode, rng, seed,
    state: 'countdown', countT: 3.6, time: 0, events: [], traps: [], gulls: [],
    banner: '', bannerT: 0, results: null,
    cupPoints: cupPoints || KARTS.map(() => 0),
    playerLapShown: 1,
  };
}

export function sortPositions(race) {
  const sorted = [...race.karts].sort((a, b) =>
    (a.finished && b.finished) ? a.finishTime - b.finishTime
    : a.finished ? -1 : b.finished ? 1 : b.z - a.z);
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

function updateLap(race, kart) {
  const L = race.built.length;
  const lap = kart.z < 0 ? 1 : Math.floor(kart.z / L) + 1;
  if (lap !== kart.lap) {
    if (kart.lap >= 1 && race.time > 2) {
      kart.bestLap = Math.min(kart.bestLap, race.time - kart.lapStart);
      kart.lapStart = race.time;
    }
    kart.lap = lap;
    if (kart.isPlayer && lap <= LAPS) {
      const tide = tideForLap(lap);
      race.banner = lap === LAPS ? `FINAL LAP — ${tide.label} ${tide.en}!` : `LAP ${lap} — TIDE: ${tide.label} ${tide.en}`;
      race.bannerT = 2.6;
      race.events.push({ type: 'lap', lap });
    }
  }
  if (!kart.finished && kart.z >= LAPS * L) {
    kart.finished = true;
    kart.finishTime = race.time;
    if (kart.isPlayer) {
      race.state = 'finished';
      race.banner = 'FINISH!';
      race.bannerT = 4;
      race.events.push({ type: 'finish' });
      finishResults(race);
    }
  }
}

export function finishResults(race) {
  // Unfinished karts are placed by distance; points only count in cup mode.
  const order = sortPositions(race);
  race.results = order.map((k, i) => ({
    kart: k, place: i + 1,
    time: k.finished ? k.finishTime : race.time + (LAPS * race.built.length - k.z) / 4200,
    points: CUP_POINTS[i],
  }));
  if (race.mode === 'cup') for (const r of race.results) race.cupPoints[r.kart.id] += r.points;
  return race.results;
}

// playerInput: {steer, gas, brake, drift, useItem}
export function updateRace(race, playerInput, dt) {
  race.events.length = 0;
  if (race.bannerT > 0) race.bannerT -= dt;
  if (race.state === 'countdown') {
    race.countT -= dt;
    if (race.countT <= 0) { race.state = 'racing'; race.banner = 'GO!'; race.bannerT = 1.1; race.events.push({ type: 'go' }); }
    return;
  }
  if (race.state === 'finished') {
    // Let the field roll on behind the results panel.
    for (const kart of race.karts) updateKart(race, kart, { steer: 0, gas: kart.speed > 2000, brake: false, drift: false }, dt);
    return;
  }
  race.time += dt;
  for (const kart of race.karts) {
    if (kart.finished) { updateKart(race, kart, { steer: 0, gas: false, brake: false, drift: false }, dt); continue; }
    let input;
    if (kart.isPlayer) input = playerInput;
    else { input = aiInput(race, kart, dt); aiUseItem(race, kart, dt); }
    // Mild rubber-banding keeps the pack honest but beatable.
    if (!kart.isPlayer) {
      const gap = kart.z - race.player.z;
      kart.topSpeedMul = clamp(kart.topSpeedMul + (gap > 16000 ? -0.012 : gap < -16000 ? 0.012 : 0) * dt, 0.86, 1.08);
    }
    updateKart(race, kart, input, dt);
    checkItemPickup(race, kart);
    updateLap(race, kart);
  }
  // Kart-to-kart bumps: overlap pushes both apart and scrubs speed.
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    if (Math.abs(a.z - b.z) < 520 && Math.abs(a.x - b.x) < 0.34 && a.spinT <= 0 && b.spinT <= 0) {
      const push = (a.x <= b.x ? -1 : 1) * 0.5 * dt * 3;
      a.x = clamp(a.x + push, -2.3, 2.3); b.x = clamp(b.x - push, -2.3, 2.3);
      const slower = Math.min(a.speed, b.speed);
      a.speed = Math.min(a.speed, slower + 500); b.speed = Math.min(b.speed, slower + 500);
      if (a.isPlayer || b.isPlayer) race.events.push({ type: 'bump' });
    }
  }
  updateTrapsAndGulls(race, dt);
  sortPositions(race);
}
