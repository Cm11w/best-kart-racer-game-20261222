// Kart physics: acceleration, steering, drift-with-intent, boost, spin,
// offroad, and the tide-canal effect (open water surges, mud traps).
import { ACCEL, BRAKE, MAX_SPEED, OFFROAD_MAX, MUD_MAX, SEG_LEN, TIDES, clamp } from './config.js';

export function segmentAt(race, totalZ) {
  const n = race.built.count;
  const idx = ((Math.floor(totalZ / SEG_LEN) % n) + n) % n;
  return race.built.segments[idx];
}
export function tideForLap(lap) { return TIDES[clamp(lap, 1, 3) - 1]; }

// Which canal state applies to this kart right now: 'open' | 'mud' | null.
export function canalState(race, kart) {
  const seg = segmentAt(race, kart.z);
  if (seg.canal < 0) return null;
  const canal = race.built.canals[seg.canal];
  if (Math.sign(kart.x) !== canal.side || Math.abs(kart.x) < 0.82) return null;
  return tideForLap(kart.lap).openZone === seg.canal ? 'open' : 'mud';
}

// input: {steer:-1..1, gas:bool, brake:bool, drift:bool}
export function updateKart(race, kart, input, dt) {
  const seg = segmentAt(race, kart.z);
  const speedPct = kart.speed / MAX_SPEED;
  kart.canal = canalState(race, kart);
  kart.offroad = Math.abs(kart.x) > 1.02 && !kart.canal;

  // --- spin: exactly one full rotation, then control returns ---
  if (kart.spinT > 0) {
    kart.spinT = Math.max(0, kart.spinT - dt);
    kart.spinAngle = (1 - Math.max(0, kart.spinT) / kart.spinDur) * Math.PI * 2;
    kart.speed = Math.max(900, kart.speed - 4200 * dt);
    kart.z += kart.speed * dt;
    if (kart.spinT <= 0) { kart.spinAngle = 0; kart.invulnT = 1.2; }
    return;
  }
  if (kart.invulnT > 0) kart.invulnT -= dt;
  if (kart.boostT > 0) kart.boostT -= dt;
  if (kart.slowT > 0) kart.slowT -= dt;

  // --- drift: hold drift + steer at speed to charge, release for boost ---
  const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && kart.speed > MAX_SPEED * 0.42;
  if (wantDrift && !kart.drift.active) { kart.drift.active = true; kart.drift.dir = Math.sign(input.steer); kart.drift.charge = 0; }
  if (kart.drift.active) {
    if (!input.drift || kart.speed < MAX_SPEED * 0.3) {
      // Release: charge tiers pay out as a readable boost.
      if (kart.drift.charge > 0.55) { kart.boostT = Math.max(kart.boostT, 0.7 + kart.drift.charge * 0.9); kart.boostPower = 1.28; }
      kart.drift.active = false; kart.drift.charge = 0;
    } else {
      kart.drift.charge = Math.min(1.6, kart.drift.charge + dt * (Math.abs(input.steer) > 0.6 ? 0.85 : 0.55));
    }
  }

  // --- longitudinal ---
  let cap = MAX_SPEED * kart.topSpeedMul;
  if (kart.boostT > 0) cap = MAX_SPEED * (kart.boostPower || 1.3);
  if (kart.canal === 'open') cap = Math.max(cap, MAX_SPEED * tideForLap(kart.lap).boost);
  if (kart.canal === 'mud') cap = MUD_MAX;
  else if (kart.offroad) cap = Math.min(cap, OFFROAD_MAX);
  if (kart.slowT > 0) cap = Math.min(cap, MAX_SPEED * 0.45);
  if (input.gas) kart.speed += ACCEL * dt * (kart.boostT > 0 ? 1.9 : 1);
  else kart.speed -= 1500 * dt;
  if (input.brake) kart.speed -= BRAKE * dt;
  // Curve scrub: fast + sharp curve bleeds speed unless drifting through it.
  const scrub = Math.abs(seg.curve) * speedPct * (kart.drift.active ? 60 : 210);
  kart.speed -= scrub * dt;
  kart.speed = clamp(kart.speed, 0, Math.max(cap, kart.speed - 2600 * dt));
  if (kart.speed > cap) kart.speed = Math.max(cap, kart.speed - 3000 * dt);

  // --- lateral: steering + centrifugal push from the curve ---
  const steerRate = 2.35 * (0.35 + 0.65 * speedPct) * (kart.drift.active ? 1.25 : 1);
  kart.x += input.steer * steerRate * dt;
  kart.x -= seg.curve * speedPct * 0.62 * dt; // the road throws you outward
  kart.lean = input.steer * (kart.drift.active ? 0.55 : 0.3);
  kart.x = clamp(kart.x, -2.35, 2.35);

  kart.z += kart.speed * dt;
  kart.wheelSpin += kart.speed * dt * 0.02;
}
