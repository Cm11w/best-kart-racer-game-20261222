// Pseudo-3D road renderer: projects road segments ahead of the camera,
// paints sky/harbor, road bands, rumble strips, tide canals, the start/
// finish gantry, then sprites and karts back-to-front with hill clipping.
import { VIEW_W as W, VIEW_H as H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, clamp, lerp } from './config.js';
import { tideForLap } from './physics.js';
import { drawKart, drawItemBox, drawAnchor, drawGull, drawScenery, drawCanalSign } from './render-sprites.js';

let frameId = 0;
const SCENERY_W = { lamp: 430, crate: 620, barrel: 480, buoy: 520, flag: 430, rock: 900, container: 1250, lighthouse: 1500, crane: 1700, boat: 1500, bannerPole: 430 };

function project(p, camX, camY, camZ) {
  const dz = Math.max(1, p.wz - camZ);
  p.scale = CAM_DEPTH / dz;
  p.x = W / 2 + p.scale * (0 - camX) * (W / 2);
  p.y = H / 2 - p.scale * (p.wy - camY) * (H / 2);
  p.w = p.scale * ROAD_W * (W / 2);
}
function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function segQuad(ctx, p1, p2, off1, off2, color) {
  // Horizontal strip between lateral offsets off1..off2 (in road half-widths).
  quad(ctx, p1.x + p1.w * off1, p1.y, p1.x + p1.w * off2, p1.y,
            p2.x + p2.w * off2, p2.y, p2.x + p2.w * off1, p2.y, color);
}

function drawSky(ctx, race, time, skyShift) {
  const [top, horizon] = race.track.sky;
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  g.addColorStop(0, top); g.addColorStop(1, horizon);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun + clouds drifting against the curve
  ctx.fillStyle = race.track.sun;
  ctx.beginPath(); ctx.arc(W * 0.78 - skyShift * 0.4, H * 0.16, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 - skyShift * (0.6 + i * 0.08)) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 46 + (i % 3) * 52;
    for (const [ox, oy, r] of [[0, 0, 34], [38, 6, 26], [-38, 8, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r * 1.5, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // distant harbor silhouette: cranes, sheds, masts along the horizon
  ctx.fillStyle = 'rgba(38,64,84,0.55)';
  const base = H * 0.485;
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 197 - skyShift * 1.4) % (W + 260) + W + 260) % (W + 260) - 130;
    const bh = 34 + (i % 4) * 17;
    ctx.fillRect(bx, base - bh, 74, bh);
    if (i % 3 === 0) { ctx.fillRect(bx + 30, base - bh - 52, 7, 52); ctx.fillRect(bx + 30, base - bh - 52, 66, 6); }
    if (i % 3 === 1) { ctx.beginPath(); ctx.moveTo(bx + 8, base - bh); ctx.lineTo(bx + 37, base - bh - 30); ctx.lineTo(bx + 66, base - bh); ctx.fill(); }
  }
  for (let i = 0; i < 5; i++) drawGull(ctx, 140 + i * 250 + Math.sin(time * 0.7 + i) * 26, 96 + (i % 2) * 44, 30, time, i * 1.7);
}

export function renderRace(ctx, race, time) {
  frameId++;
  const built = race.built, L = built.length, player = race.player;
  const gridCam = race.state === 'countdown';
  const camBack = gridCam ? 4300 : CAM_H * CAM_DEPTH;
  const camHeight = gridCam ? 1950 : CAM_H;
  const camLateral = gridCam ? 0 : player.x; // grid camera centres the road
  const camPosRaw = player.z - camBack;
  const camPos = ((camPosRaw % L) + L) % L;
  const baseIdx = Math.floor(camPos / SEG_LEN) % built.count;
  const playerSeg = built.segments[((Math.floor(player.z / SEG_LEN) % built.count) + built.count) % built.count];
  const playerPct = (((player.z % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.y1, playerSeg.y2, playerPct);
  const tide = tideForLap(player.lap);

  drawSky(ctx, race, time, (player.z * 0.004) % W);
  // ground base (pier / water by tide)
  ctx.fillStyle = tide.id === 'flood' ? '#0d5f80' : race.track.ground[1];
  ctx.fillRect(0, H * 0.485, W, H * 0.515);

  // --- project + paint segments front to back, clipping behind hills ---
  let maxy = H, x = 0, dx = -(playerSeg.curve * playerPct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = built.segments[(baseIdx + n) % built.count];
    const looped = seg.index < baseIdx;
    if (!seg.p1) { seg.p1 = {}; seg.p2 = {}; }
    seg.p1.wy = seg.y1; seg.p1.wz = seg.index * SEG_LEN + (looped ? L : 0);
    seg.p2.wy = seg.y2; seg.p2.wz = (seg.index + 1) * SEG_LEN + (looped ? L : 0);
    project(seg.p1, camLateral * ROAD_W - x, playerY + camHeight, camPos);
    project(seg.p2, camLateral * ROAD_W - x - dx, playerY + camHeight, camPos);
    x += dx; dx += seg.curve;
    seg.clip = maxy; seg.frame = frameId;
    if (seg.p1.wz - camPos <= CAM_DEPTH * 40 || seg.p2.y >= seg.p1.y || seg.p2.y >= maxy) continue;
    const p1 = seg.p1, p2 = seg.p2, band = seg.band;
    // ground band
    const ground = tide.id === 'flood' ? (band ? '#0e6a8f' : '#0b5d7d')
      : tide.id === 'rising' ? (band ? '#7d7460' : '#716855')
      : race.track.ground[band];
    ctx.fillStyle = ground; ctx.fillRect(0, p2.y, W, p1.y - p2.y + 1);
    // tide canal strip beside the road
    if (seg.canal >= 0) {
      const canal = built.canals[seg.canal];
      const open = tide.openZone === seg.canal;
      const a = canal.side * 1.04, b = canal.side * 1.92;
      segQuad(ctx, p1, p2, Math.min(a, b), Math.max(a, b), open ? (band ? '#14a3c7' : '#0e8fb5') : (band ? '#7a5a36' : '#6d4f2e'));
      if (open && seg.index % 6 === 0) { // flow chevrons pointing forward
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        const cx = (p1.x + p1.w * canal.side * 1.48), cy = p1.y, s = Math.max(2, p1.w * 0.16);
        ctx.beginPath(); ctx.moveTo(cx - s, cy); ctx.lineTo(cx, cy - s * 0.9); ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx, cy - s * 0.35); ctx.closePath(); ctx.fill();
      }
      if (!open && seg.index % 5 === 0) { // mud blotches
        ctx.fillStyle = 'rgba(60,40,20,0.55)';
        ctx.beginPath(); ctx.ellipse(p1.x + p1.w * canal.side * 1.48, p1.y, Math.max(2, p1.w * 0.3), Math.max(1, p1.w * 0.07), 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    // rumble strips + road + edge lines + lane dashes
    segQuad(ctx, p1, p2, -1.14, -1.0, band ? '#e64545' : '#f8fafc');
    segQuad(ctx, p1, p2, 1.0, 1.14, band ? '#e64545' : '#f8fafc');
    segQuad(ctx, p1, p2, -1, 1, band ? '#4b5563' : '#535e6c');
    segQuad(ctx, p1, p2, -1, -0.965, '#f8fafc');
    segQuad(ctx, p1, p2, 0.965, 1, '#f8fafc');
    if (band) for (const lx of [-0.34, 0.34]) segQuad(ctx, p1, p2, lx - 0.018, lx + 0.018, 'rgba(255,255,255,0.75)');
    // start/finish checker across segment 0
    if (seg.index === 0) {
      for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
        if ((i + j) % 2) continue;
        const t0 = j / 2, t1 = (j + 1) / 2;
        const yA = lerp(p1.y, p2.y, t0), yB = lerp(p1.y, p2.y, t1);
        const xA = lerp(p1.x, p2.x, t0), xB = lerp(p1.x, p2.x, t1);
        const wA = lerp(p1.w, p2.w, t0), wB = lerp(p1.w, p2.w, t1);
        const o0 = -1 + i * 0.2, o1 = o0 + 0.2;
        quad(ctx, xA + wA * o0, yA, xA + wA * o1, yA, xB + wB * o1, yB, xB + wB * o0, yB, '#111827');
      }
      segQuad(ctx, p1, p2, -1, 1, 'rgba(255,255,255,0)');
    }
    // distance fog
    const fog = Math.pow(n / DRAW_DIST, 2) * 0.5;
    if (fog > 0.03) { ctx.fillStyle = `rgba(223,243,247,${fog})`; ctx.fillRect(0, p2.y, W, p1.y - p2.y + 1); }
    maxy = p1.y;
    drawn.push(seg);
  }

  // --- sprites, items, traps, karts: far to near ---
  const spriteAt = (totalZ, lateralX) => {
    const idx = ((Math.floor(totalZ / SEG_LEN) % built.count) + built.count) % built.count;
    const seg = built.segments[idx];
    if (seg.frame !== frameId || !seg.p1) return null;
    const pct = (((totalZ % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
    const scale = lerp(seg.p1.scale, seg.p2.scale, pct);
    return {
      seg, scale,
      x: lerp(seg.p1.x, seg.p2.x, pct) + scale * lateralX * ROAD_W * (W / 2),
      y: lerp(seg.p1.y, seg.p2.y, pct),
    };
  };
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
    for (const spr of seg.sprites) {
      const scale = seg.p1.scale;
      if (spr.kind === 'canalSign') {
        const canal = built.canals[spr.canal];
        const open = tide.openZone === spr.canal;
        const sx = seg.p1.x + scale * spr.side * 1.62 * ROAD_W * (W / 2);
        drawCanalSign(ctx, sx, seg.p1.y, 560 * scale * (W / 2), open, spr.side, canal.name);
      } else {
        const sx = seg.p1.x + scale * spr.side * (spr.off || 2) * ROAD_W * (W / 2);
        drawScenery(ctx, spr.kind, sx, seg.p1.y, (SCENERY_W[spr.kind] || 600) * scale * (W / 2), time, seg.index);
      }
    }
    for (const box of seg.items) {
      if (box.taken > race.time) continue;
      const scale = seg.p1.scale;
      const bx = seg.p1.x + scale * box.x * ROAD_W * (W / 2);
      drawItemBox(ctx, bx, seg.p1.y - 280 * scale * (H / 2), 335 * scale * (W / 2), time, seg.index + box.x * 5);
    }
    ctx.restore();
  }
  // finish gantry over segment 0
  const startSeg = built.segments[0];
  if (startSeg.frame === frameId && startSeg.p1 && startSeg.p1.y < H + 200 && startSeg.p1.w > 30) {
    const p = startSeg.p1, poleH = p.w * 1.05;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, startSeg.clip); ctx.clip();
    ctx.fillStyle = '#26303c';
    ctx.fillRect(p.x - p.w * 1.22 - 4, p.y - poleH, Math.max(4, p.w * 0.05), poleH);
    ctx.fillRect(p.x + p.w * 1.22 - 4, p.y - poleH, Math.max(4, p.w * 0.05), poleH);
    const bw = p.w * 2.5, bh = Math.max(16, p.w * 0.30);
    ctx.fillStyle = '#0f766e'; ctx.fillRect(p.x - bw / 2, p.y - poleH, bw, bh);
    for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? '#111827' : '#f8fafc'; ctx.fillRect(p.x - bw / 2 + i * bw / 16, p.y - poleH + bh, bw / 16, bh * 0.28); }
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.max(11, bh * 0.58)}px system-ui, sans-serif`;
    ctx.fillText('TIDELINE GP · FINISH', p.x, p.y - poleH + bh * 0.52);
    ctx.restore();
  }
  // anchor traps + gull swarms
  for (const trap of race.traps) {
    const s = spriteAt(trap.z, trap.x);
    if (s && trap.z - player.z > -1600) drawAnchor(ctx, s.x, s.y, 380 * s.scale * (W / 2));
  }
  for (const gull of race.gulls) {
    const s = spriteAt(gull.z, gull.x);
    if (s) for (let i = 0; i < 5; i++) {
      drawGull(ctx, s.x + Math.sin(time * 6 + i * 2.1) * 46, s.y - 120 * s.scale * (H / 2) - i * 9, 90 * s.scale * (W / 2) + 14, time, i * 1.3);
    }
  }
  // karts far to near (player handled as foreground except on the grid)
  const visible = race.karts
    .filter(k => (gridCam || !k.isPlayer) && k.z - player.z > (gridCam ? -4200 : -1500) && k.z - player.z < DRAW_DIST * SEG_LEN)
    .sort((a, b) => b.z - a.z);
  for (const kart of visible) {
    const s = spriteAt(kart.z, kart.x);
    if (!s) continue;
    const kw = clamp(640 * s.scale * (W / 2), 6, 420);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, s.seg.clip + kw * 0.2); ctx.clip();
    drawKart(ctx, kart, s.x, s.y, kw, {
      lean: kart.lean, spinAngle: kart.spinAngle, boost: kart.boostT > 0,
      driftCharge: kart.drift.active ? kart.drift.charge : 0, shield: kart.shield, time,
    });
    ctx.restore();
    if (kw > 58) { // name plate, readable before contact (staggered on the grid)
      ctx.font = `800 ${clamp(kw * 0.17, 11, 19)}px system-ui, sans-serif`;
      const label = `${kart.position} ${kart.def.short}`;
      const tw = ctx.measureText(label).width + 14;
      const ly = s.y - kw * 1.32 - (gridCam ? (kart.id % 2 ? 38 : 6) : 0);
      ctx.fillStyle = 'rgba(8,25,35,0.72)';
      ctx.beginPath(); ctx.roundRect(s.x - tw / 2, ly, tw, clamp(kw * 0.24, 16, 26), 6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, s.x, ly + clamp(kw * 0.24, 16, 26) / 2 + 1);
    }
  }
  // player foreground kart
  if (!gridCam) {
    const bounce = Math.sin(time * 26) * clamp(player.speed / 6200, 0, 1) * 2.2;
    const slide = player.drift.active ? player.drift.dir * 34 : player.lean * 46;
    // canal splash / offroad dust at the wheels
    if (player.canal === 'open' && player.speed > 1500) {
      ctx.fillStyle = 'rgba(190,242,255,0.85)';
      for (let i = 0; i < 14; i++) {
        const a = time * 18 + i * 2.7;
        ctx.beginPath();
        ctx.arc(W / 2 + slide + (i % 2 ? 150 : -150) + Math.cos(a) * 42, H - 46 + Math.sin(a) * 20, 5 + (i % 3) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawKart(ctx, player, W / 2 + slide, H - 26 + bounce, 302, {
      lean: player.lean, spinAngle: player.spinAngle, boost: player.boostT > 0 || player.canal === 'open',
      driftCharge: player.drift.active ? player.drift.charge : 0, shield: player.shield, time,
    });
    if (player.boostT > 0) { // speed lines
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
      for (let i = 0; i < 10; i++) {
        const y = 90 + ((i * 149 + time * 900) % (H - 180));
        const side = i % 2 ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(W / 2 + side * (330 + (i % 3) * 70), y);
        ctx.lineTo(W / 2 + side * (430 + (i % 3) * 70), y + 26); ctx.stroke();
      }
    }
  }
}
