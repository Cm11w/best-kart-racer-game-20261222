// The five harbor items. Pickup rows sit on the track; what you get depends
// on your position, so last place gets the comeback Lighthouse Beam and the
// leader mostly gets a shield or an anchor to defend with.
import { ITEMS, clamp } from './config.js';
import { segmentAt } from './physics.js';

export function grantItem(race, kart) {
  const pos = kart.position, rng = race.rng;
  let pool;
  if (pos <= 2) pool = ['shield', 'anchor', 'boost', 'shield'];
  else if (pos <= 5) pool = ['boost', 'anchor', 'gulls', 'shield', 'boost'];
  else if (pos === 6) pool = ['boost', 'gulls', 'beam', 'boost'];
  else pool = ['beam', 'beam', 'boost', 'gulls']; // 7th/8th: comeback territory
  kart.item = pool[Math.floor(rng() * pool.length)];
  kart.itemAge = 0;
  return kart.item;
}

// Check the kart against the item boxes on its current segment.
export function checkItemPickup(race, kart) {
  if (kart.item || kart.finished) return false;
  const seg = segmentAt(race, kart.z);
  for (const box of seg.items) {
    if (box.taken > race.time) continue;
    if (Math.abs(kart.x - box.x) < 0.34 && kart.speed > 400) {
      box.taken = race.time + 6; // respawns after 6 seconds
      grantItem(race, kart);
      if (kart.isPlayer) race.events.push({ type: 'pickup', item: kart.item });
      return true;
    }
  }
  return false;
}

// Use the held item. Returns a short banner text for the player, or null.
export function useItem(race, kart) {
  if (!kart.item || kart.spinT > 0 || kart.finished) return null;
  const id = kart.item; kart.item = null;
  if (id === 'boost') { kart.boostT = 1.6; kart.boostPower = 1.34; }
  else if (id === 'beam') { kart.boostT = 3.2; kart.boostPower = 1.55; kart.invulnT = Math.max(kart.invulnT, 3.2); }
  else if (id === 'shield') { kart.shield = true; }
  else if (id === 'anchor') {
    race.traps.push({ z: kart.z - 500, x: kart.x, owner: kart.id, age: 0 });
  } else if (id === 'gulls') {
    const ahead = race.karts.filter(k => !k.finished && k.z > kart.z + 200)
      .sort((a, b) => a.z - b.z)[0];
    if (ahead) race.gulls.push({ from: kart.id, target: ahead.id, t: 0, z: kart.z, x: kart.x });
    else { kart.boostT = 1.2; kart.boostPower = 1.3; } // nobody ahead: small surge instead
  }
  if (kart.isPlayer) race.events.push({ type: 'use', item: id });
  return ITEMS[id].name + '!';
}

// One hit, exactly one spin — unless a buoy shield eats it.
export function applyHit(race, kart, source) {
  if (kart.spinT > 0 || kart.invulnT > 0 || kart.finished) return false;
  if (kart.shield) {
    kart.shield = false; kart.invulnT = 1.0;
    if (kart.isPlayer) race.events.push({ type: 'shieldBlock' });
    return false;
  }
  kart.spinT = kart.spinDur = 1.15;
  kart.spinAngle = 0;
  kart.drift.active = false; kart.drift.charge = 0;
  if (kart.isPlayer) race.events.push({ type: 'spin', source });
  return true;
}

export function updateTrapsAndGulls(race, dt) {
  for (const trap of race.traps) {
    trap.age += dt;
    for (const kart of race.karts) {
      if (kart.id === trap.owner && trap.age < 1.5) continue;
      if (Math.abs(kart.z - trap.z) < 260 && Math.abs(kart.x - trap.x) < 0.36 && kart.speed > 600) {
        if (applyHit(race, kart, 'anchor')) trap.age = 999; // consumed by the hit
      }
    }
  }
  race.traps = race.traps.filter(t => t.age < 25);
  for (const gull of race.gulls) {
    gull.t += dt;
    const target = race.karts[gull.target];
    gull.z += (target.z - gull.z) * Math.min(1, dt * 2.6);
    gull.x += (target.x - gull.x) * Math.min(1, dt * 3.2);
    if (gull.t > 0.9 && Math.abs(target.z - gull.z) < 700) {
      if (!target.shield && target.invulnT <= 0) target.slowT = Math.max(target.slowT, 1.6);
      else applyHit(race, target, 'gulls'); // shield pops instead of slowing
      gull.t = 999;
      if (target.isPlayer) race.events.push({ type: 'gullsHit' });
    }
  }
  race.gulls = race.gulls.filter(g => g.t < 6);
}
export { clamp };
