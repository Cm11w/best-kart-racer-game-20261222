// TIDELINE GP — wiring: screens (menu / race / results), cup flow, the game
// loop, sound triggers, and deterministic screenshot presets (?shot=...)
// that arrange real race state and render it through the normal renderer.
import { VIEW_W as W, VIEW_H as H, LAPS, SEG_LEN } from './config.js';
import { TRACKS } from './tracks.js';
import { createRace, updateRace, sortPositions, finishResults } from './race.js';
import { useItem } from './items.js';
import { renderRace } from './render-road.js';
import { drawHud, drawMenu, menuButtons, drawResults, resultsButtons, drawPause } from './hud.js';
import { createInput } from './input.js';
import { initAudio, engineSound, setMuted, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const menu = { trackIdx: 0, mode: 'single', diffIdx: 1, muted: false };
let screen = 'menu';           // menu | race | results
let race = createRace({ track: TRACKS[0], difficultyIdx: 1 }); // menu backdrop: the grid
let cupRaceIdx = 0, cupPointsBefore = null, paused = false, finishTimer = 0, lastCount = 4;

function startRace(trackIdx, mode, diffIdx, cupPoints) {
  race = createRace({ track: TRACKS[trackIdx], difficultyIdx: diffIdx, mode, cupPoints, seed: 11 + trackIdx * 3 + cupRaceIdx });
  cupPointsBefore = [...race.cupPoints];
  screen = 'race'; paused = false; finishTimer = 0; lastCount = 4;
}
function startFromMenu() {
  initAudio(); sfx.click();
  if (menu.mode === 'cup') { cupRaceIdx = 0; startRace(0, 'cup', menu.diffIdx, null); }
  else startRace(menu.trackIdx, 'single', menu.diffIdx, null);
}
function cupDone() { return race.mode === 'cup' && cupRaceIdx >= 3; }

const input = createInput(canvas, (action) => {
  if (shot) return;
  if (action === 'anyKey' || action === 'click') initAudio();
  if (action === 'mute') { menu.muted = setMuted(!isMuted()); return; }
  if (screen === 'menu') {
    if (action === 'confirm') startFromMenu();
    if (action === 'menuLeft') menu.trackIdx = (menu.trackIdx + 3) % 4;
    if (action === 'menuRight') menu.trackIdx = (menu.trackIdx + 1) % 4;
    if (action === 'menuUp') menu.diffIdx = (menu.diffIdx + 2) % 3;
    if (action === 'menuDown') menu.diffIdx = (menu.diffIdx + 1) % 3;
    if (action === 'click') handleClick(menuButtons(menu), menuAction);
  } else if (screen === 'race') {
    if (action === 'pause') paused = !paused;
    if (action === 'restart') startRace(TRACKS.indexOf(race.track), race.mode, race.difficultyIdx, cupPointsBefore);
    if (action === 'useItem' && !paused && race.state === 'racing') {
      const banner = useItem(race, race.player);
      if (banner) { race.banner = banner; race.bannerT = 1.4; }
    }
  } else if (screen === 'results') {
    if (action === 'confirm') resultsAction(cupDone() || race.mode !== 'cup' ? 'again' : 'next');
    if (action === 'click') handleClick(resultsButtons(race, cupDone()), resultsAction);
  }
});
function handleClick(buttons, fn) {
  const c = input.takeClick();
  if (!c) return;
  const x = c.x * W, y = c.y * H;
  const hit = buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (hit) fn(hit.id);
}
function menuAction(id) {
  initAudio(); sfx.click();
  if (id.startsWith('track')) { menu.trackIdx = Number(id.slice(5)); menu.mode = 'single'; }
  else if (id === 'modeSingle') menu.mode = 'single';
  else if (id === 'modeCup') menu.mode = 'cup';
  else if (id.startsWith('diff')) menu.diffIdx = Number(id.slice(4));
  else if (id === 'mute') menu.muted = setMuted(!isMuted());
  else if (id === 'start') startFromMenu();
}
function resultsAction(id) {
  initAudio(); sfx.click();
  if (id === 'next') { cupRaceIdx++; startRace(cupRaceIdx, 'cup', race.difficultyIdx, race.cupPoints); }
  else if (id === 'again') {
    if (race.mode === 'cup') { cupRaceIdx = 0; startRace(0, 'cup', race.difficultyIdx, null); }
    else startRace(TRACKS.indexOf(race.track), 'single', race.difficultyIdx, null);
  } else if (id === 'menu') {
    screen = 'menu';
    race = createRace({ track: TRACKS[menu.trackIdx], difficultyIdx: menu.diffIdx });
  }
}

function handleEvents() {
  for (const ev of race.events) {
    if (ev.type === 'pickup') { sfx.pickup(); race.banner = ''; }
    else if (ev.type === 'use') { sfx.use(); if (ev.item === 'boost' || ev.item === 'beam') sfx.boost(); if (ev.item === 'gulls') sfx.gulls(); }
    else if (ev.type === 'spin') { sfx.spin(); race.banner = 'ANCHOR HIT — SPIN!'; race.bannerT = 1.6; }
    else if (ev.type === 'shieldBlock') { sfx.shield(); race.banner = 'BUOY SHIELD BLOCKED IT!'; race.bannerT = 1.6; }
    else if (ev.type === 'gullsHit') { sfx.gulls(); race.banner = 'GULL SWARM!'; race.bannerT = 1.4; }
    else if (ev.type === 'bump') sfx.bump();
    else if (ev.type === 'lap') sfx.lap();
    else if (ev.type === 'go') sfx.count(true);
    else if (ev.type === 'finish') sfx.finish();
  }
  if (race.state === 'countdown') {
    const n = Math.ceil(race.countT - 0.6);
    if (n !== lastCount && n >= 1 && n <= 3) { sfx.count(false); lastCount = n; }
  }
}

// ---------- screenshot presets: real state, frozen, normal renderer ----------
function placeKart(kart, z, x, speed, lap) { kart.z = z; kart.x = x; kart.speed = speed; kart.lap = lap; }
function setupShot(name) {
  // Item shot runs the sunset Lighthouse Loop so the set proves a second
  // track palette and a curving road, not only Lantern Quay straights.
  race = createRace({ track: name === 'item' ? TRACKS[3] : TRACKS[0], difficultyIdx: 1, mode: 'single', seed: 11 });
  const L = race.built.length, k = race.karts;
  screen = 'race';
  if (name === 'grid') {
    race.state = 'countdown'; race.countT = 3.4;
    sortPositions(race);
  } else if (name === 'cover') {
    // Lap 2, PASANG tide: east canal flooded open ahead, chasing P1.
    const canal = race.built.canals[1];
    const base = L + canal.start * SEG_LEN;
    race.state = 'racing'; race.time = 19.8;
    placeKart(k[0], base - 2700, 0.52, 5650, 2);
    k[0].item = 'boost'; k[0].boostT = 1.2; k[0].drift.active = true; k[0].drift.dir = 1; k[0].drift.charge = 1.15; k[0].lean = 0.5;
    placeKart(k[1], base - 1050, 0.05, 5450, 2);            // leader, just ahead
    placeKart(k[2], base - 2100, -0.08, 5550, 2);           // rival pack ahead left
    placeKart(k[3], base - 2250, 0.68, 5300, 2);            // rival pack ahead right
    placeKart(k[4], base - 7000, -0.3, 5200, 2);
    placeKart(k[5], base - 9000, 0.55, 5100, 2);
    placeKart(k[6], base - 11200, -0.5, 5000, 2);
    placeKart(k[7], base - 13600, 0.1, 4900, 2);
    k[1].item = 'shield'; k[1].shield = true; k[2].item = 'gulls';
    race.banner = 'LAP 2 — TIDE: PASANG RISING'; race.bannerT = 3;
    sortPositions(race);
  } else if (name === 'item') {
    // Anchor just dropped: the kart ahead spins exactly once, crates ahead.
    const rowZ = 64 * SEG_LEN; // an item-crate row segment
    race.state = 'racing'; race.time = 9.6;
    placeKart(k[0], rowZ - 3600, -0.12, 5400, 1);
    k[0].item = 'boost';
    placeKart(k[4], rowZ - 1500, 0.42, 1500, 1);
    k[4].spinT = 0.62; k[4].spinDur = 1.15; k[4].spinAngle = Math.PI / 2;
    race.traps.push({ z: rowZ - 1800, x: 0.62, owner: 0, age: 2 });
    placeKart(k[1], rowZ + 2600, -0.3, 5600, 1);
    placeKart(k[2], rowZ + 900, 0.25, 5500, 1);
    placeKart(k[3], rowZ - 800, -0.62, 5450, 1);
    placeKart(k[5], rowZ - 5600, 0.4, 5250, 1);
    placeKart(k[6], rowZ - 7600, -0.4, 5150, 1);
    placeKart(k[7], rowZ - 9800, 0.15, 5050, 1);
    race.banner = 'ANCHOR HIT — SABLE SPINS!'; race.bannerT = 3;
    sortPositions(race);
  } else if (name === 'finish') {
    race.state = 'finished'; race.time = 41.6;
    placeKart(k[0], LAPS * L - 2500, 0.08, 5850, 3);
    k[0].finished = true; k[0].finishTime = 41.6; k[0].bestLap = 13.4; k[0].boostT = 1;
    placeKart(k[1], LAPS * L - 4800, -0.4, 5600, 3);
    placeKart(k[2], LAPS * L - 6500, 0.45, 5500, 3);
    placeKart(k[3], LAPS * L - 8700, -0.2, 5400, 3);
    placeKart(k[4], LAPS * L - 10900, 0.3, 5300, 3);
    placeKart(k[5], LAPS * L - 13400, -0.5, 5200, 3);
    placeKart(k[6], LAPS * L - 15900, 0.2, 5100, 3);
    placeKart(k[7], LAPS * L - 18700, -0.15, 5000, 3);
    race.banner = 'FINISH!'; race.bannerT = 4;
    sortPositions(race); finishResults(race);
    screen = 'results';
  }
}
if (shot) setupShot(shot);

// ---------- loop ----------
let last = performance.now(), simTime = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (shot) { // frozen deterministic frame for screenshots
    renderRace(ctx, race, 12.34);
    if (screen === 'results') drawResults(ctx, race, cupRaceIdx, cupDone());
    drawHud(ctx, race, 12.34);
    return;
  }
  simTime += dt;
  if (screen === 'race' && !paused) {
    const drive = input.drive();
    updateRace(race, drive, dt / 2);
    updateRace(race, drive, dt / 2);
    handleEvents();
    engineSound(race.player.speed / 6200, race.state === 'racing');
    if (race.state === 'finished') {
      finishTimer += dt;
      if (finishTimer > 1.9) screen = 'results';
    }
  } else engineSound(0, false);
  renderRace(ctx, race, simTime);
  if (screen === 'menu') drawMenu(ctx, menu, simTime);
  else {
    if (screen === 'results') drawResults(ctx, race, cupRaceIdx, cupDone());
    drawHud(ctx, race, simTime);
    if (paused) drawPause(ctx);
  }
}
requestAnimationFrame(frame);

// Test/debug handle (also lets the maker verify state headlessly).
window.__tideline = { get race() { return race; }, get screen() { return screen; }, menu, startFromMenu, setupShot };
