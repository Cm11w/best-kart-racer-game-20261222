// Four harbor tracks. Each is a loop of road segments built from pieces
// (straight / curve / hill). Every track has TWO shortcut canals, one on
// each side; the tide state of the current lap decides which canal is open
// water (fast) and which has drained to mud (a trap). See TIDES in config.js.
import { SEG_LEN, mulberry32 } from './config.js';

// piece: [segments, curve, hill]  curve -6..6 (sign = direction), hill = rise per segment
export const TRACKS = [
  {
    id: 'lantern-quay', name: 'LANTERN QUAY', tag: 'The home pier. Learn the tide here.',
    sky: ['#79c7e3', '#e8f6f9'], sun: '#fff3b0', ground: ['#8a6f4d', '#7d6444'],
    pieces: [[26,0,0],[18,2,6],[16,-3,10],[20,0,-8],[14,4,4],[18,-2,-6],[16,3,12],[20,0,-10],[14,-4,0],[18,2,6],[16,0,-6],[22,-1,0]],
    canals: [{ side: -1, at: 0.30, len: 20, name: 'WEST CANAL' }, { side: 1, at: 0.68, len: 20, name: 'EAST CANAL' }],
    decor: ['lamp', 'crate', 'barrel', 'buoy', 'flag'],
  },
  {
    id: 'gullwatch-cliffs', name: 'GULLWATCH CLIFFS', tag: 'High road, long drops, gulls everywhere.',
    sky: ['#6fb7dd', '#fdf0d5'], sun: '#ffe9a8', ground: ['#7f7a5e', '#726c52'],
    pieces: [[20,0,14],[16,3,10],[14,-5,0],[18,0,-16],[16,4,-6],[14,-3,8],[18,2,14],[14,-4,-12],[20,0,-4],[16,5,6],[14,-2,-10],[20,1,2]],
    canals: [{ side: 1, at: 0.24, len: 18, name: 'CLIFF CUT' }, { side: -1, at: 0.62, len: 22, name: 'GULL GUTTER' }],
    decor: ['rock', 'lamp', 'flag', 'crate', 'buoy'],
  },
  {
    id: 'container-yard', name: 'CONTAINER YARD', tag: 'Tight corners between stacked boxes.',
    sky: ['#8fd0e8', '#e6f4ea'], sun: '#fff7cc', ground: ['#6b7280', '#5f6773'],
    pieces: [[18,0,0],[12,5,0],[12,-5,4],[16,0,-4],[12,6,0],[14,-4,6],[12,4,-6],[16,0,0],[12,-6,4],[14,3,-4],[12,-3,0],[20,1,0]],
    canals: [{ side: -1, at: 0.36, len: 16, name: 'DOCK DRAIN' }, { side: 1, at: 0.74, len: 16, name: 'CRANE CUT' }],
    decor: ['container', 'crate', 'barrel', 'lamp', 'container'],
  },
  {
    id: 'lighthouse-loop', name: 'LIGHTHOUSE LOOP', tag: 'Sunset final. The beam watches the finish.',
    sky: ['#f2a65a', '#ffe3b3'], sun: '#ffdf8e', ground: ['#7a6248', '#6d563d'],
    pieces: [[24,0,8],[16,-3,12],[18,3,-6],[14,-5,-10],[20,0,10],[14,4,4],[16,-2,-14],[18,2,8],[14,-4,0],[18,3,-8],[16,0,6],[20,-1,-4]],
    canals: [{ side: 1, at: 0.28, len: 22, name: 'BEAM CHANNEL' }, { side: -1, at: 0.70, len: 18, name: 'ROCK POOL RUN' }],
    decor: ['lamp', 'rock', 'buoy', 'flag', 'barrel'],
  },
];

const ITEM_ROW_EVERY = 34; // segments between item-box rows

// Build the segment loop for a track. Segments carry their curve, height,
// scenery, item boxes and canal membership; the renderer projects them.
export function buildTrack(track, seed = 7) {
  const rng = mulberry32(seed + track.id.length * 131);
  const segments = [];
  let y = 0;
  for (const [pieceLen, curve, hill] of track.pieces) {
    const len = Math.round(pieceLen * 1.55); // ~12s laps, ~40s races
    for (let i = 0; i < len; i++) {
      const t = len === 1 ? 1 : i / (len - 1);
      const easedCurve = curve * Math.sin(t * Math.PI * 0.5 + (i === 0 ? 0 : 0)) * (i < 3 ? (i + 1) / 3 : 1);
      segments.push({
        index: segments.length,
        curve: i < 2 || i >= len - 1 ? curve * 0.45 : curve,
        y1: y, y2: y + hill,
        band: Math.floor(segments.length / 3) % 2,
        sprites: [], items: [], canal: -1,
      });
      y += hill;
      void easedCurve;
    }
  }
  // Close the loop vertically: ease the last stretch back to y=0.
  const n = segments.length, drift = y;
  for (let i = 0; i < n; i++) {
    const fix = drift * (i / n), fix2 = drift * ((i + 1) / n);
    segments[i].y1 -= fix; segments[i].y2 -= fix2;
  }
  // Canals: mark segment ranges and put a sign sprite at each entrance.
  const canals = track.canals.map((c, ci) => {
    const start = Math.floor(c.at * n);
    for (let i = 0; i < c.len; i++) segments[(start + i) % n].canal = ci;
    segments[start].sprites.push({ kind: 'canalSign', side: c.side, canal: ci });
    segments[(start + c.len - 1) % n].sprites.push({ kind: 'buoy', side: c.side, off: 1.7 });
    return { ...c, start, end: start + c.len };
  });
  // Scenery on both sides, denser near the start/finish straight.
  for (let i = 0; i < n; i++) {
    if (i % 4 === 0) segments[i].sprites.push({ kind: track.decor[Math.floor(rng() * track.decor.length)], side: -1, off: 1.9 + rng() * 1.6 });
    if (i % 4 === 2) segments[i].sprites.push({ kind: track.decor[Math.floor(rng() * track.decor.length)], side: 1, off: 1.9 + rng() * 1.6 });
    if (i % 17 === 0) segments[i].sprites.push({ kind: 'bannerPole', side: i % 34 === 0 ? -1 : 1, off: 1.55 });
  }
  segments[26].sprites.push({ kind: 'lighthouse', side: -1, off: 5.0 });
  segments[Math.floor(n * 0.55)].sprites.push({ kind: 'crane', side: 1, off: 3.4 });
  segments[Math.floor(n * 0.82)].sprites.push({ kind: 'boat', side: -1, off: 4.6 });
  // Item-box rows: five boxes across the road, readable from far away.
  for (let i = 30; i < n; i += ITEM_ROW_EVERY) {
    for (const x of [-0.72, -0.36, 0, 0.36, 0.72]) segments[i].items.push({ x, taken: 0 });
  }
  return { track, segments, canals, length: n * SEG_LEN, count: n };
}

// Minimap outline: integrate heading from segment curves into a closed-ish
// loop, normalised to a unit box. Good enough to read kart dots against.
export function minimapPoints(built) {
  const pts = []; let x = 0, y = 0, heading = -Math.PI / 2;
  for (const seg of built.segments) {
    // A full 2π of heading over the lap (it is a loop) plus curve wiggle.
    heading += (Math.PI * 2) / built.count + seg.curve * 0.0035;
    x += Math.cos(heading); y += Math.sin(heading);
    pts.push([x, y]);
  }
  // Force the loop closed by distributing the endpoint error along the lap.
  const [ex, ey] = pts[pts.length - 1];
  for (let i = 0; i < pts.length; i++) {
    const t = (i + 1) / pts.length;
    pts[i][0] -= ex * t; pts[i][1] -= ey * t;
  }
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const s = 1 / Math.max(maxX - minX, maxY - minY, 1);
  return pts.map(([px, py]) => [(px - minX) * s, (py - minY) * s]);
}
