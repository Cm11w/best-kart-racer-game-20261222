// TIDELINE GP — shared constants: roster, items, tide states, difficulties.
// 4 harbor tracks x 3 tide states x 8 karts x 5 items = 96 race setups.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const SEG_LEN = 200;          // world units per road segment
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // 1 / tan(fov/2), fov ~100 degrees
export const DRAW_DIST = 96;         // segments drawn ahead of the camera
export const LAPS = 3;
export const MAX_SPEED = 6200;       // world units per second, flat out
export const ACCEL = 2600;
export const BRAKE = 5200;
export const OFFROAD_MAX = 2100;     // pier planks / gravel cap
export const MUD_MAX = 1300;         // a shortcut gone muddy is a trap

export const TIDES = [
  { id: 'low',   label: 'SURUT',  en: 'LOW TIDE',  openZone: 0, boost: 1.35, water: '#1d6f8e', sky: ['#7ec8e3', '#dff3f7'] },
  { id: 'rising',label: 'PASANG', en: 'RISING',    openZone: 1, boost: 1.5,  water: '#12809f', sky: ['#5fb6d9', '#ffe9c4'] },
  { id: 'flood', label: 'BANJIR', en: 'FLOOD',     openZone: 0, boost: 1.7,  water: '#0b6e99', sky: ['#f2a65a', '#ffe3b3'] },
];

// Eight original harbor karts. The player is always slot 0 (you pick the
// track and difficulty; your kart is the teal harbour-master kart).
export const KARTS = [
  { name: 'YOU · HARBORMASTER', short: 'YOU',     color: '#12b5a5', accent: '#083f3a', helmet: '#ffd94d' },
  { name: 'CAPT. BRINE',        short: 'BRINE',   color: '#e64545', accent: '#7c1d1d', helmet: '#ffffff' },
  { name: 'MIRA TIDEPOOL',      short: 'MIRA',    color: '#f59e0b', accent: '#8a5410', helmet: '#1d4ed8' },
  { name: 'OLD PIERRE',         short: 'PIERRE',  color: '#7c5cd6', accent: '#3d2a73', helmet: '#fde68a' },
  { name: 'SABLE NETMENDER',    short: 'SABLE',   color: '#ec4899', accent: '#831843', helmet: '#111827' },
  { name: 'GUS LANTERN',        short: 'GUS',     color: '#22c55e', accent: '#14532d', helmet: '#fef08a' },
  { name: 'WREN SALTMARSH',     short: 'WREN',    color: '#3b82f6', accent: '#1e3a8a', helmet: '#fca5a5' },
  { name: 'NANA BARNACLE',      short: 'NANA',    color: '#f8fafc', accent: '#334155', helmet: '#e64545' },
];

export const ITEMS = {
  boost:  { id: 'boost',  name: 'TIDE BOOST',     icon: '»»', color: '#0ea5e9', blurb: 'A surge of water shoves you forward.' },
  anchor: { id: 'anchor', name: 'ANCHOR DROP',    icon: '⚓', color: '#475569', blurb: 'Drop an anchor behind you. One spin, exactly once.' },
  gulls:  { id: 'gulls',  name: 'GULL SWARM',     icon: '≋',  color: '#f8fafc', blurb: 'Gulls mob the kart ahead and slow it down.' },
  beam:   { id: 'beam',   name: 'LIGHTHOUSE BEAM',icon: '✦',  color: '#facc15', blurb: 'Comeback beam: a huge boost for last place.' },
  shield: { id: 'shield', name: 'BUOY SHIELD',    icon: '◎',  color: '#fb7185', blurb: 'A buoy bubble that blocks one hit.' },
};
export const ITEM_IDS = Object.keys(ITEMS);

export const DIFFICULTIES = [
  { id: 'calm',   label: 'CALM WATER',  aiSpeed: 0.90, aiSkill: 0.7 },
  { id: 'chop',   label: 'CHOPPY',      aiSpeed: 0.97, aiSkill: 1.0 },
  { id: 'storm',  label: 'STORM SURGE', aiSpeed: 1.03, aiSkill: 1.25 },
];

export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
// Deterministic RNG so screenshot presets and tests are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function fmtTime(sec) {
  if (!isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
