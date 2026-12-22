// AI drivers: follow a racing line (apex the curve ahead), dodge anchors,
// hunt the open canal when it is on their side, and use items with intent.
import { MAX_SPEED, SEG_LEN, clamp } from './config.js';
import { segmentAt, tideForLap } from './physics.js';
import { useItem } from './items.js';

export function aiInput(race, kart, dt) {
  const skill = race.difficulty.aiSkill * kart.ai.skill;
  // Racing line: aim inside the curve a few segments ahead.
  let curveAhead = 0;
  for (let i = 4; i < 16; i += 4) curveAhead += segmentAt(race, kart.z + i * SEG_LEN).curve;
  let targetX = clamp(-curveAhead * 0.055, -0.78, 0.78) + kart.ai.lineOffset;

  // Canal hunting: if the open canal entrance is near, swing toward it;
  // if the mud canal is near on our side, get off that edge.
  const segIdx = segmentAt(race, kart.z).index;
  for (const [ci, canal] of race.built.canals.entries()) {
    let dist = canal.start - segIdx;
    if (dist < -canal.len) dist += race.built.count;
    const isOpen = tideForLap(kart.lap).openZone === ci;
    if (dist > -4 && dist < 26 && skill > 0.75) {
      if (isOpen && kart.ai.canalLove > 0.35) targetX = canal.side * 1.18;
      if (!isOpen && Math.sign(kart.x) === canal.side) targetX = -canal.side * 0.4;
    }
  }
  // Dodge anchors sitting on our line.
  for (const trap of race.traps) {
    const dz = trap.z - kart.z;
    if (dz > 300 && dz < 2600 && Math.abs(trap.x - kart.x) < 0.5) {
      targetX = clamp(trap.x + (kart.x >= trap.x ? 0.85 : -0.85), -0.9, 0.9);
    }
  }
  // Avoid rear-ending the kart directly ahead: lift and swing out.
  let brake = false;
  for (const other of race.karts) {
    if (other === kart) continue;
    const dz = other.z - kart.z;
    if (dz > 0 && dz < 900 && Math.abs(other.x - kart.x) < 0.42) {
      targetX = clamp(kart.x + (kart.x >= other.x ? 0.7 : -0.7), -0.95, 0.95);
      if (dz < 420 && kart.speed > other.speed + 500) brake = true;
    }
  }
  const steer = clamp((targetX - kart.x) * 2.4, -1, 1);
  const sharpCurve = Math.abs(segmentAt(race, kart.z + 10 * SEG_LEN).curve) > 4.2;
  const drift = sharpCurve && kart.speed > MAX_SPEED * 0.62 && skill > 0.8;
  return { steer, gas: !brake, brake, drift };
}

// AI item timing: anchors when someone is close behind, boosts on straights,
// gulls/beam as soon as they are useful, shield immediately.
export function aiUseItem(race, kart, dt) {
  if (!kart.item) return;
  kart.ai.itemTimer -= dt;
  if (kart.ai.itemTimer > 0) return;
  const behind = race.karts.some(k => k !== kart && kart.z - k.z > 0 && kart.z - k.z < 3800);
  const ahead = race.karts.some(k => k !== kart && k.z - kart.z > 0 && k.z - kart.z < 9000);
  const straight = Math.abs(segmentAt(race, kart.z + 8 * SEG_LEN).curve) < 2;
  const id = kart.item;
  const fire =
    id === 'shield' || id === 'beam' ||
    (id === 'anchor' && behind) ||
    (id === 'gulls' && ahead) ||
    (id === 'boost' && straight);
  if (fire) { useItem(race, kart); kart.ai.itemTimer = 1 + race.rng() * 2; }
  else kart.ai.itemTimer = 0.4;
}
