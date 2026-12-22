// HUD and screens: lap/position counters, item slot, speedometer, minimap
// with kart dots and canal markers, tide gauge, menus, countdown, results.
// Everything is sized to stay readable in a small contact-sheet thumbnail.
import { VIEW_W as W, VIEW_H as H, LAPS, ITEMS, TIDES, DIFFICULTIES, clamp, fmtTime } from './config.js';
import { TRACKS } from './tracks.js';
import { tideForLap } from './physics.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(7,26,38,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(165,243,252,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, race, time) {
  const p = race.player, tide = tideForLap(p.lap);
  // --- top left: lap + clock + standings ---
  panel(ctx, 18, 16, 252, 104);
  text(ctx, `LAP ${clamp(p.lap, 1, LAPS)}/${LAPS}`, 36, 50, 44);
  text(ctx, `TIME ${fmtTime(race.time)}`, 36, 92, 20, '#a5f3fc', 'left', 800);
  panel(ctx, 18, 130, 196, 8 * 24 + 14, 0.58);
  const order = [...race.karts].sort((a, b) => a.position - b.position);
  order.forEach((k, i) => {
    const y = 130 + 19 + i * 24;
    ctx.fillStyle = k.def.color;
    ctx.beginPath(); ctx.roundRect(30, y - 8, 16, 16, 4); ctx.fill();
    text(ctx, `${k.position} ${k.def.short}`, 54, y, 16, k.isPlayer ? '#ffd94d' : '#e2e8f0', 'left', 800);
    if (k.item) text(ctx, ITEMS[k.item].icon, 196, y, 15, ITEMS[k.item].color, 'right', 900);
  });
  // --- top right: position + tide gauge ---
  panel(ctx, W - 270, 16, 252, 104);
  text(ctx, `POS ${p.position}/8`, W - 36, 50, 44, '#ffd94d', 'right');
  text(ctx, race.track.name, W - 36, 92, 18, '#a5f3fc', 'right', 800);
  panel(ctx, W - 270, 130, 252, 86, 0.66);
  text(ctx, 'TIDE THIS LAP', W - 252, 150, 15, '#a5f3fc', 'left', 800);
  TIDES.forEach((t, i) => {
    const x = W - 252 + i * 76, active = t === tide;
    ctx.fillStyle = active ? '#0ea5e9' : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(x, 164, 70, 34, 8); ctx.fill();
    text(ctx, t.label, x + 35, 182, 16, active ? '#fff' : '#94a3b8', 'center');
    if (i < 2) text(ctx, '›', x + 73, 182, 18, '#a5f3fc', 'center');
  });
  // --- bottom left: minimap with kart dots + canal markers ---
  const mx = 18, my = H - 216, ms = 196;
  panel(ctx, mx, my, ms, ms, 0.62);
  text(ctx, 'MAP', mx + 14, my + 18, 14, '#a5f3fc', 'left', 800);
  const pts = race.minimap, pad = 22, span = ms - pad * 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const X = mx + pad + px * span, Y = my + pad + py * span;
    i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
  });
  ctx.closePath(); ctx.stroke();
  // canal markers: cyan = open this lap, brown = mud
  race.built.canals.forEach((canal, ci) => {
    const [px, py] = pts[canal.start % pts.length];
    ctx.fillStyle = tide.openZone === ci ? '#22d3ee' : '#92600f';
    ctx.beginPath(); ctx.arc(mx + pad + px * span, my + pad + py * span, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  });
  for (const k of race.karts) {
    const idx = ((Math.floor(k.z / 200) % pts.length) + pts.length) % pts.length;
    const [px, py] = pts[idx];
    ctx.fillStyle = k.def.color;
    ctx.beginPath(); ctx.arc(mx + pad + px * span, my + pad + py * span, k.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = k.isPlayer ? '#ffd94d' : '#0b2233'; ctx.lineWidth = 2; ctx.stroke();
  }
  // --- bottom right: item slot + speedometer ---
  panel(ctx, W - 292, H - 150, 274, 132);
  if (p.item) {
    const item = ITEMS[p.item];
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.roundRect(W - 274, H - 132, 74, 74, 12); ctx.fill();
    text(ctx, item.icon, W - 237, H - 94, 40, item.id === 'gulls' || item.id === 'beam' ? '#713f12' : '#fff', 'center');
    text(ctx, item.name, W - 188, H - 112, item.name.length > 12 ? 19 : 23, '#fff', 'left');
    text(ctx, 'SPACE = USE', W - 188, H - 82, 16, '#a5f3fc', 'left', 800);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(W - 274, H - 132, 74, 74, 12); ctx.stroke();
    text(ctx, '?', W - 237, H - 94, 40, 'rgba(255,255,255,0.5)', 'center');
    text(ctx, 'NO ITEM', W - 188, H - 112, 23, '#cbd5e1', 'left');
    text(ctx, 'HIT A ? CRATE', W - 188, H - 82, 16, '#a5f3fc', 'left', 800);
  }
  const kmh = race.state === 'finished' ? 0 : Math.round(p.speed / 6200 * 148);
  text(ctx, `${kmh}`, W - 96, H - 44, 40, p.boostT > 0 ? '#ffd94d' : '#fff', 'right');
  text(ctx, 'km/h', W - 34, H - 36, 17, '#a5f3fc', 'right', 800);
  if (p.shield) text(ctx, '◎ SHIELD UP', W - 274, H - 40, 17, '#fda4af', 'left');
  // --- bottom centre: drift charge + canal status ---
  if (p.drift.active || p.drift.charge > 0) {
    panel(ctx, W / 2 - 150, 138, 300, 44, 0.6);
    text(ctx, 'DRIFT', W / 2 - 132, 160, 17, '#a5f3fc', 'left');
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 66, 150, 196, 20, 9); ctx.fill();
    ctx.fillStyle = p.drift.charge > 1 ? '#ffb020' : '#38bdf8';
    ctx.beginPath(); ctx.roundRect(W / 2 - 66, 150, 196 * clamp(p.drift.charge / 1.6, 0, 1), 20, 9); ctx.fill();
  }
  // --- bottom centre: title + system counts, readable in a thumbnail ---
  panel(ctx, W / 2 - 300, H - 92, 600, 78, 0.78);
  text(ctx, 'TIDELINE GP', W / 2, H - 66, 36, '#ffffff', 'center');
  text(ctx, '4 TRACKS × 3 TIDES × 8 KARTS × 5 ITEMS = 96 RACE SETUPS', W / 2, H - 32, 19, '#ffd94d', 'center');
  if (p.canal === 'open') text(ctx, '≋ SHORTCUT SURGE! ≋', W / 2, H - 122, 30, '#67e8f9', 'center');
  else if (p.canal === 'mud') text(ctx, 'MUD TRAP — GET OUT!', W / 2, H - 122, 30, '#fbbf24', 'center');
  else if (p.offroad) text(ctx, 'OFF THE PIER ROAD', W / 2, H - 122, 22, '#fca5a5', 'center');
  // --- banner + countdown ---
  if (race.state === 'countdown') {
    const n = Math.ceil(race.countT - 0.6);
    panel(ctx, W / 2 - 330, 56, 660, 92, 0.66);
    text(ctx, `${race.track.name} — 8 KARTS ON THE GRID`, W / 2, 88, 27, '#fff', 'center');
    text(ctx, `LAP 1 TIDE: ${TIDES[0].label} · ${race.built.canals[TIDES[0].openZone].name} OPEN`, W / 2, 122, 19, '#67e8f9', 'center', 800);
    if (n >= 1 && n <= 3) {
      ctx.fillStyle = 'rgba(7,26,38,0.55)';
      ctx.beginPath(); ctx.arc(W / 2, 300, 92, 0, Math.PI * 2); ctx.fill();
      text(ctx, String(n), W / 2, 304, 128, '#ffd94d', 'center');
    }
  } else if (race.bannerT > 0 && race.banner) {
    const scale = race.banner === 'FINISH!' ? 92 : 46;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    text(ctx, race.banner, W / 2, race.banner === 'FINISH!' ? 112 : 96, scale,
      race.banner === 'FINISH!' ? '#ffd94d' : '#ffffff', 'center');
    ctx.restore();
  }
  void time;
}

// ---------- menu ----------
export function menuButtons(menu) {
  const btns = [];
  TRACKS.forEach((t, i) => btns.push({ id: 'track' + i, x: 70 + i * 292, y: 330, w: 272, h: 118, label: t.name, sub: t.tag, selected: menu.trackIdx === i && menu.mode === 'single' }));
  btns.push({ id: 'modeSingle', x: 70, y: 472, w: 272, h: 56, label: 'SINGLE RACE', selected: menu.mode === 'single' });
  btns.push({ id: 'modeCup', x: 362, y: 472, w: 272, h: 56, label: 'HARBOR CUP · 4 RACES', selected: menu.mode === 'cup' });
  DIFFICULTIES.forEach((d, i) => btns.push({ id: 'diff' + i, x: 654 + i * 196, y: 472, w: 182, h: 56, label: d.label, selected: menu.diffIdx === i }));
  btns.push({ id: 'start', x: W / 2 - 230, y: 552, w: 460, h: 76, label: menu.mode === 'cup' ? '▶ START THE CUP' : '▶ START RACE', big: true });
  btns.push({ id: 'mute', x: W - 190, y: 24, w: 162, h: 46, label: menu.muted ? 'SOUND: OFF' : 'SOUND: ON' });
  return btns;
}
export function drawMenu(ctx, menu, time) {
  ctx.fillStyle = 'rgba(5,24,36,0.58)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'TIDELINE GP', W / 2, 92, 96, '#ffffff', 'center');
  text(ctx, 'EVERY LAP THE TIDE FLOODS A NEW SHORTCUT', W / 2, 152, 30, '#67e8f9', 'center');
  panel(ctx, W / 2 - 470, 182, 940, 54, 0.78);
  text(ctx, '4 HARBOR TRACKS × 3 TIDE STATES × 8 KARTS × 5 ITEMS = 96 RACE SETUPS', W / 2, 210, 25, '#ffd94d', 'center');
  text(ctx, 'Lap 1 one canal runs fast, lap 2 the tide turns it to mud and floods the other, lap 3 is a flood surge.', W / 2, 272, 19, '#e2e8f0', 'center', 700);
  text(ctx, 'CHOOSE A TRACK (OR RUN THE CUP)', 70, 308, 17, '#a5f3fc', 'left', 800);
  for (const b of menuButtons(menu)) {
    ctx.fillStyle = b.big ? '#0ea5e9' : b.selected ? 'rgba(14,165,233,0.85)' : 'rgba(7,26,38,0.78)';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = b.selected || b.big ? '#ffd94d' : 'rgba(165,243,252,0.5)';
    ctx.lineWidth = b.selected || b.big ? 3.5 : 2;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.stroke();
    if (b.sub) {
      text(ctx, b.label, b.x + b.w / 2, b.y + 34, 23, '#fff', 'center');
      // wrap the tagline to two lines
      const words = b.sub.split(' '); let line = '', ly = b.y + 66;
      for (const word of words) {
        if ((line + word).length > 26) { text(ctx, line.trim(), b.x + b.w / 2, ly, 16, '#cffafe', 'center', 700); line = ''; ly += 21; }
        line += word + ' ';
      }
      if (line.trim()) text(ctx, line.trim(), b.x + b.w / 2, ly, 16, '#cffafe', 'center', 700);
    } else {
      text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.big ? 34 : 19, '#fff', 'center');
    }
  }
  text(ctx, 'DRIVE: WASD / ARROWS · DRIFT: SHIFT + STEER, RELEASE FOR BOOST · ITEM: SPACE · PAUSE: P · MUTE: M · MOUSE: HOLD TO GO, MOVE TO STEER', W / 2, 664, 17, '#e2e8f0', 'center', 700);
  const items = Object.values(ITEMS);
  items.forEach((item, i) => {
    const x = 104 + i * 240;
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.roundRect(x - 22, 692, 44, 44, 9); ctx.fill();
    text(ctx, item.icon, x, 715, 24, item.id === 'gulls' || item.id === 'beam' ? '#713f12' : '#fff', 'center');
    text(ctx, item.name, x + 32, 715, 14, '#fff', 'left', 800);
  });
  void time;
}

// ---------- results / pause ----------
export function resultsButtons(race, cupDone) {
  const btns = [];
  if (race.mode === 'cup' && !cupDone) btns.push({ id: 'next', x: W / 2 - 330, y: 648, w: 310, h: 62, label: 'NEXT RACE ▶', big: true });
  else btns.push({ id: 'again', x: W / 2 - 330, y: 648, w: 310, h: 62, label: 'RACE AGAIN', big: true });
  btns.push({ id: 'menu', x: W / 2 + 20, y: 648, w: 310, h: 62, label: 'MAIN MENU' });
  return btns;
}
export function drawResults(ctx, race, cupRaceIdx, cupDone) {
  ctx.fillStyle = 'rgba(5,24,36,0.45)'; ctx.fillRect(0, 0, W, H);
  const place = race.player.position;
  const headline = cupDone ? 'HARBOR CUP — FINAL STANDINGS'
    : place === 1 ? '🏆 YOU WIN THE RACE!' : `FINISH — P${place} OF 8`;
  panel(ctx, W / 2 - 360, 196, 720, 424, 0.86);
  text(ctx, headline, W / 2, 238, 38, '#ffd94d', 'center');
  text(ctx, `${race.track.name} · 3 LAPS · BEST LAP ${fmtTime(race.player.bestLap)}`, W / 2, 274, 18, '#a5f3fc', 'center', 800);
  const rows = cupDone
    ? [...race.karts].map(k => ({ kart: k, points: race.cupPoints[k.id] })).sort((a, b) => b.points - a.points)
    : race.results;
  rows.forEach((r, i) => {
    const y = 312 + i * 40;
    if (r.kart.isPlayer) { ctx.fillStyle = 'rgba(255,217,77,0.20)'; ctx.beginPath(); ctx.roundRect(W / 2 - 330, y - 19, 660, 38, 9); ctx.fill(); }
    ctx.fillStyle = r.kart.def.color;
    ctx.beginPath(); ctx.roundRect(W / 2 - 312, y - 11, 22, 22, 5); ctx.fill();
    text(ctx, `${i + 1}.`, W / 2 - 276, y, 22, '#fff', 'left');
    text(ctx, r.kart.def.name, W / 2 - 238, y, 21, r.kart.isPlayer ? '#ffd94d' : '#e2e8f0', 'left', 800);
    const right = cupDone ? `${r.points} PTS` : `${fmtTime(r.time)}${race.mode === 'cup' ? `  +${r.points} PTS` : ''}`;
    text(ctx, right, W / 2 + 312, y, 21, '#a5f3fc', 'right', 800);
  });
  if (race.mode === 'cup' && !cupDone) {
    text(ctx, `CUP RACE ${cupRaceIdx + 1} OF 4 — NEXT: ${TRACKS[cupRaceIdx + 1].name}`, W / 2, 612, 18, '#67e8f9', 'center', 800);
  }
  for (const b of resultsButtons(race, cupDone)) {
    ctx.fillStyle = b.big ? '#0ea5e9' : 'rgba(7,26,38,0.85)';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = b.big ? '#ffd94d' : 'rgba(165,243,252,0.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 25, '#fff', 'center');
  }
}
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5,24,36,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 260, 270, 520, 240, 0.88);
  text(ctx, 'PAUSED', W / 2, 330, 54, '#fff', 'center');
  text(ctx, 'P / ESC — RESUME', W / 2, 392, 22, '#a5f3fc', 'center', 800);
  text(ctx, 'R — RESTART RACE', W / 2, 430, 22, '#a5f3fc', 'center', 800);
  text(ctx, 'M — SOUND ON/OFF', W / 2, 468, 22, '#a5f3fc', 'center', 800);
}
