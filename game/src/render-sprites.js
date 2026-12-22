// Procedural sprites, all drawn with canvas paths (no image files): karts
// with drivers, item crates, anchors, gulls and harbor scenery.
import { clamp } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A kart seen from behind-three-quarter. w = width in px, (x, y) = ground
// centre under the kart. opts: lean, spinAngle, boost, driftCharge, shield.
export function drawKart(ctx, kart, x, y, w, opts = {}) {
  const h = w * 0.72;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spinAngle) ctx.rotate(Math.sin(opts.spinAngle) * 0.5);
  ctx.rotate((opts.lean || 0) * 0.16);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  // boost flames
  if (opts.boost) {
    const fl = w * (0.34 + 0.10 * Math.sin((opts.time || 0) * 40));
    for (const sx of [-0.24, 0.24]) {
      const g = ctx.createLinearGradient(0, -h * 0.22, 0, -h * 0.22 + fl);
      g.addColorStop(0, '#fff7cc'); g.addColorStop(0.4, '#ffb020'); g.addColorStop(1, 'rgba(255,80,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w * sx - w * 0.09, -h * 0.24); ctx.lineTo(w * sx + w * 0.09, -h * 0.24);
      ctx.lineTo(w * sx, -h * 0.24 + fl); ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels
  ctx.fillStyle = '#15181d';
  for (const sx of [-0.46, 0.46]) { rr(ctx, w * sx - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.05); ctx.fill(); }
  ctx.fillStyle = '#3a4150';
  for (const sx of [-0.46, 0.46]) { rr(ctx, w * sx - w * 0.06, -h * 0.27, w * 0.12, h * 0.20, w * 0.03); ctx.fill(); }
  // body
  ctx.fillStyle = kart.def.color;
  rr(ctx, -w * 0.42, -h * 0.52, w * 0.84, h * 0.34, w * 0.10); ctx.fill();
  ctx.fillStyle = kart.def.accent;
  rr(ctx, -w * 0.42, -h * 0.30, w * 0.84, h * 0.12, w * 0.05); ctx.fill();
  // nose cone peeking ahead + front wheels
  ctx.fillStyle = kart.def.color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.20, -h * 0.52); ctx.lineTo(w * 0.20, -h * 0.52);
  ctx.lineTo(w * 0.10, -h * 0.78); ctx.lineTo(-w * 0.10, -h * 0.78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#15181d';
  for (const sx of [-0.30, 0.30]) { rr(ctx, w * sx - w * 0.07, -h * 0.80, w * 0.14, h * 0.24, w * 0.04); ctx.fill(); }
  // seat + driver torso
  ctx.fillStyle = '#20242c'; rr(ctx, -w * 0.22, -h * 0.78, w * 0.44, h * 0.34, w * 0.08); ctx.fill();
  ctx.fillStyle = kart.def.accent; rr(ctx, -w * 0.17, -h * 0.86, w * 0.34, h * 0.30, w * 0.09); ctx.fill();
  // arms to the wheel
  ctx.strokeStyle = kart.def.accent; ctx.lineWidth = Math.max(2, w * 0.07); ctx.lineCap = 'round';
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(w * 0.15 * sx, -h * 0.80); ctx.lineTo(w * 0.26 * sx, -h * 0.62); ctx.stroke();
  }
  // helmet with visor stripe
  ctx.fillStyle = kart.def.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.98, w * 0.185, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.def.color;
  ctx.beginPath(); ctx.arc(0, -h * 0.98, w * 0.185, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  rr(ctx, -w * 0.15, -h * 1.02, w * 0.30, h * 0.09, w * 0.04); ctx.fill();
  // spoiler on struts, below the helmet so the driver reads clearly
  ctx.fillStyle = '#20242c';
  for (const sx of [-0.26, 0.26]) ctx.fillRect(w * sx - w * 0.025, -h * 0.72, w * 0.05, h * 0.24);
  ctx.fillStyle = kart.def.accent;
  rr(ctx, -w * 0.48, -h * 0.80, w * 0.96, h * 0.11, w * 0.04); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(8, w * 0.11)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.id + 1), 0, -h * 0.745);
  // exhausts
  ctx.fillStyle = '#9aa5b1';
  for (const sx of [-0.24, 0.24]) { ctx.beginPath(); ctx.arc(w * sx, -h * 0.22, w * 0.055, 0, Math.PI * 2); ctx.fill(); }
  // drift sparks
  if (opts.driftCharge > 0.05) {
    ctx.fillStyle = opts.driftCharge > 1 ? '#ffb020' : '#38bdf8';
    for (let i = 0; i < 7; i++) {
      const a = (opts.time || 0) * 22 + i * 2.4;
      const sx = (i % 2 ? 0.46 : -0.46) * w + Math.cos(a) * w * 0.10;
      ctx.beginPath(); ctx.arc(sx, -h * 0.05 + Math.sin(a) * h * 0.05, Math.max(1.5, w * 0.022), 0, Math.PI * 2); ctx.fill();
    }
  }
  // spin stars circling the helmet
  if (opts.spinAngle) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = `900 ${Math.max(10, w * 0.16)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const a = opts.spinAngle * 2 + i * (Math.PI * 2 / 3);
      ctx.fillText('✦', Math.cos(a) * w * 0.34, -h * 1.16 + Math.sin(a) * h * 0.10);
    }
  }
  // buoy shield bubble
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(251,113,133,0.9)'; ctx.lineWidth = Math.max(2, w * 0.03);
    ctx.fillStyle = 'rgba(251,113,133,0.13)';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.55, w * 0.60, h * 0.68, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// Floating item crate: bright, bobbing, readable before you reach it.
export function drawItemBox(ctx, x, y, w, time, seedPhase = 0) {
  const bob = Math.sin(time * 3 + seedPhase) * w * 0.10;
  const s = w;
  ctx.save(); ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.85 - bob, s * 0.42, s * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, '#fde68a'); g.addColorStop(0.5, '#f59e0b'); g.addColorStop(1, '#d97706');
  ctx.fillStyle = g; rr(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.fill();
  ctx.strokeStyle = '#fff7cc'; ctx.lineWidth = Math.max(2, s * 0.07);
  rr(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.stroke();
  ctx.fillStyle = '#7c2d12';
  ctx.font = `900 ${s * 0.72}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, s * 0.04);
  ctx.restore();
}

export function drawAnchor(ctx, x, y, w) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#1f2937'; ctx.lineWidth = Math.max(2, w * 0.10); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -w * 0.85); ctx.lineTo(0, -w * 0.12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-w * 0.34, -w * 0.62); ctx.lineTo(w * 0.34, -w * 0.62); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -w * 0.95, w * 0.13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -w * 0.42, w * 0.42, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.fillStyle = '#1f2937';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * w * 0.42, -w * 0.30); ctx.lineTo(sx * w * 0.58, -w * 0.52); ctx.lineTo(sx * w * 0.26, -w * 0.52);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawGull(ctx, x, y, w, time, phase = 0) {
  const flap = Math.sin(time * 14 + phase) * w * 0.34;
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = Math.max(2, w * 0.13); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.55, -flap); ctx.quadraticCurveTo(-w * 0.2, w * 0.08, 0, 0);
  ctx.quadraticCurveTo(w * 0.2, w * 0.08, w * 0.55, -flap); ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath(); ctx.ellipse(0, w * 0.05, w * 0.20, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.moveTo(w * 0.18, 0); ctx.lineTo(w * 0.34, w * 0.05); ctx.lineTo(w * 0.18, w * 0.10); ctx.fill();
  ctx.restore();
}

const CONTAINER_COLORS = ['#c2410c', '#0369a1', '#15803d', '#b45309', '#6d28d9'];

// Harbor scenery. w = projected width scale; drawn standing on (x, y).
export function drawScenery(ctx, kind, x, y, w, time, variant = 0) {
  ctx.save(); ctx.translate(x, y);
  if (kind === 'lamp') {
    ctx.strokeStyle = '#26303c'; ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -w * 1.5); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, -w * 1.58, w * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.25)'; ctx.beginPath(); ctx.arc(0, -w * 1.58, w * 0.30, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'crate') {
    ctx.fillStyle = '#a97c50'; ctx.fillRect(-w * 0.4, -w * 0.8, w * 0.8, w * 0.8);
    ctx.strokeStyle = '#7c5a38'; ctx.lineWidth = Math.max(1.5, w * 0.05);
    ctx.strokeRect(-w * 0.4, -w * 0.8, w * 0.8, w * 0.8);
    ctx.beginPath(); ctx.moveTo(-w * 0.4, -w * 0.8); ctx.lineTo(w * 0.4, 0);
    ctx.moveTo(w * 0.4, -w * 0.8); ctx.lineTo(-w * 0.4, 0); ctx.stroke();
  } else if (kind === 'barrel') {
    ctx.fillStyle = variant % 2 ? '#0369a1' : '#b91c1c';
    rr(ctx, -w * 0.28, -w * 0.85, w * 0.56, w * 0.85, w * 0.08); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-w * 0.28, -w * 0.55, w * 0.56, w * 0.14);
  } else if (kind === 'buoy') {
    ctx.fillStyle = '#e64545';
    ctx.beginPath(); ctx.moveTo(-w * 0.32, 0); ctx.lineTo(w * 0.32, 0); ctx.lineTo(w * 0.16, -w * 0.7); ctx.lineTo(-w * 0.16, -w * 0.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-w * 0.24, -w * 0.42, w * 0.48, w * 0.16);
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(0, -w * 0.82, w * 0.10, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'flag') {
    ctx.strokeStyle = '#26303c'; ctx.lineWidth = Math.max(2, w * 0.045);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -w * 1.7); ctx.stroke();
    const wave = Math.sin(time * 5 + variant) * w * 0.06;
    ctx.fillStyle = ['#12b5a5', '#e64545', '#f59e0b'][variant % 3];
    ctx.beginPath(); ctx.moveTo(0, -w * 1.7); ctx.lineTo(w * 0.72, -w * 1.52 + wave); ctx.lineTo(0, -w * 1.34); ctx.closePath(); ctx.fill();
  } else if (kind === 'rock') {
    ctx.fillStyle = '#6b7280';
    ctx.beginPath(); ctx.moveTo(-w * 0.55, 0); ctx.lineTo(-w * 0.3, -w * 0.75); ctx.lineTo(w * 0.15, -w * 0.95);
    ctx.lineTo(w * 0.55, -w * 0.4); ctx.lineTo(w * 0.5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath(); ctx.moveTo(-w * 0.3, -w * 0.75); ctx.lineTo(w * 0.15, -w * 0.95); ctx.lineTo(w * 0.2, -w * 0.4); ctx.lineTo(-w * 0.15, -w * 0.35); ctx.closePath(); ctx.fill();
  } else if (kind === 'container') {
    const c = CONTAINER_COLORS[variant % CONTAINER_COLORS.length];
    ctx.fillStyle = c; ctx.fillRect(-w * 0.85, -w * 0.95, w * 1.7, w * 0.95);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(1.5, w * 0.04);
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.85 + i * w * 0.283, -w * 0.95); ctx.lineTo(-w * 0.85 + i * w * 0.283, 0); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `800 ${Math.max(7, w * 0.2)}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('TIDE LINE', 0, -w * 0.42);
  } else if (kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f8fafc' : '#e64545';
      const bw = w * (0.62 - i * 0.055);
      ctx.fillRect(-bw / 2, -w * (0.62 * (i + 1)), bw, w * 0.62);
    }
    ctx.fillStyle = '#26303c'; ctx.fillRect(-w * 0.24, -w * 3.45, w * 0.48, w * 0.35);
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, -w * 3.28, w * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.20)';
    ctx.beginPath(); ctx.moveTo(0, -w * 3.28); ctx.lineTo(w * 2.6, -w * 3.9); ctx.lineTo(w * 2.6, -w * 2.7); ctx.closePath(); ctx.fill();
  } else if (kind === 'crane') {
    ctx.strokeStyle = '#374151'; ctx.lineWidth = Math.max(2, w * 0.09);
    ctx.beginPath(); ctx.moveTo(-w * 0.5, 0); ctx.lineTo(-w * 0.5, -w * 2.2); ctx.lineTo(w * 1.3, -w * 2.2); ctx.stroke();
    ctx.lineWidth = Math.max(1.5, w * 0.04);
    ctx.beginPath(); ctx.moveTo(w * 1.0, -w * 2.2); ctx.lineTo(w * 1.0, -w * 1.2); ctx.stroke();
    ctx.fillStyle = '#b45309'; ctx.fillRect(w * 0.62, -w * 1.2, w * 0.76, w * 0.5);
  } else if (kind === 'boat') {
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath(); ctx.moveTo(-w * 0.9, -w * 0.25); ctx.lineTo(w * 0.9, -w * 0.25); ctx.lineTo(w * 0.6, w * 0.05); ctx.lineTo(-w * 0.6, w * 0.05); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#26303c'; ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath(); ctx.moveTo(0, -w * 0.25); ctx.lineTo(0, -w * 1.7); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(0, -w * 1.7); ctx.lineTo(w * 0.65, -w * 0.35); ctx.lineTo(0, -w * 0.35); ctx.closePath(); ctx.fill();
  } else if (kind === 'bannerPole') {
    ctx.strokeStyle = '#26303c'; ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -w * 1.9); ctx.stroke();
    ctx.fillStyle = '#0f766e'; ctx.fillRect(-w * 0.05, -w * 1.9, w * 0.55, w * 0.85);
    ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(7, w * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText('≋', w * 0.22, -w * 1.32);
  }
  ctx.restore();
}

// Canal entrance sign: the most important readable object in the game.
// Open water = cyan SHORTCUT OPEN with an arrow; mud = brown MUD warning.
export function drawCanalSign(ctx, x, y, w, open, side, name) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#26303c'; ctx.lineWidth = Math.max(2, w * 0.06);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -w * 1.15); ctx.stroke();
  const bw = w * 3.1, bh = w * 0.92;
  ctx.fillStyle = open ? '#0b6e99' : '#6b4a2a';
  rr(ctx, -bw / 2, -w * 1.15 - bh, bw, bh, w * 0.1); ctx.fill();
  ctx.strokeStyle = open ? '#a5f3fc' : '#d6b292'; ctx.lineWidth = Math.max(2, w * 0.06);
  rr(ctx, -bw / 2, -w * 1.15 - bh, bw, bh, w * 0.1); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = `900 ${Math.max(9, w * 0.27)}px system-ui, sans-serif`;
  ctx.fillText(open ? 'SHORTCUT OPEN' : 'MUD — KEEP OUT', 0, -w * 1.15 - bh * 0.58);
  ctx.font = `800 ${Math.max(8, w * 0.27)}px system-ui, sans-serif`;
  ctx.fillStyle = open ? '#a5f3fc' : '#e7c9a3';
  ctx.fillText(`${name} ${side < 0 ? '◀◀' : '▶▶'}`, 0, -w * 1.15 - bh * 0.22);
  ctx.restore();
}
export { clamp };
