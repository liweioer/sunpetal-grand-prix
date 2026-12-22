// Sunpetal Circuit: a closed spline track with a dirt shortcut, boost pads,
// item-box rows and sun-coin arcs. Everything is derived from control points,
// so the racing line, surfaces and decorations stay in agreement.

export const WORLD = { w: 2600, h: 1900 };
export const ROAD_HALF = 96;

// Control points, counter-clockwise from the start straight (bottom).
const CONTROL = [
  [520, 1520], [1080, 1570], [1660, 1510], [2080, 1320], [2260, 930],
  [1980, 660], [2130, 380], [1700, 240], [1240, 430], [880, 240],
  [470, 330], [300, 730], [560, 1040], [360, 1310],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sampled centreline: [{x, y, angle, curve}] roughly every 12 px.
export const CENTER = (() => {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < 56; s++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / 56);
      pts.push({ x, y, angle: 0, curve: 0 });
    }
  }
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const a = pts[(i - 3 + m) % m], b = pts[(i + 3) % m];
    pts[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < m; i++) {
    let d = pts[(i + 14) % m].angle - pts[(i - 14 + m) % m].angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    pts[i].curve = d;
  }
  return pts;
})();

export const TRACK_LEN = CENTER.length;
export const START_IDX = 8; // just past the first control point, on the straight

export function pointAt(idx, lane = 0) {
  const p = CENTER[((Math.round(idx) % TRACK_LEN) + TRACK_LEN) % TRACK_LEN];
  return {
    x: p.x + Math.cos(p.angle + Math.PI / 2) * lane,
    y: p.y + Math.sin(p.angle + Math.PI / 2) * lane,
    angle: p.angle,
  };
}

// The dirt shortcut: a chord across the infield below the top hairpin.
// Shorter than the road, narrower, and a touch slower — worth it clean.
export const SHORTCUT = [[2060, 520], [1760, 470], [1480, 445], [1260, 435]];
const SHORTCUT_HALF = 46;

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}

// Nearest centreline sample, searched in a window around the kart's last index.
export function nearestIdx(x, y, hint = -1) {
  let best = 0, bestD = Infinity;
  if (hint >= 0) {
    for (let o = -46; o <= 46; o++) {
      const i = ((hint + o) % TRACK_LEN + TRACK_LEN) % TRACK_LEN;
      const d = (CENTER[i].x - x) ** 2 + (CENTER[i].y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (bestD < 340 * 340) return { idx: best, dist: Math.sqrt(bestD) };
  }
  for (let i = 0; i < TRACK_LEN; i++) {
    const d = (CENTER[i].x - x) ** 2 + (CENTER[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

// 'road' | 'dirt' | 'grass' — grass drags hard, dirt drags a little.
export function surfaceAt(x, y, hint = -1) {
  const near = nearestIdx(x, y, hint);
  if (near.dist <= ROAD_HALF) return { kind: 'road', idx: near.idx, dist: near.dist };
  for (let i = 0; i < SHORTCUT.length - 1; i++) {
    const [ax, ay] = SHORTCUT[i], [bx, by] = SHORTCUT[i + 1];
    if (distToSegment(x, y, ax, ay, bx, by) <= SHORTCUT_HALF) {
      return { kind: 'dirt', idx: near.idx, dist: near.dist };
    }
  }
  return { kind: 'grass', idx: near.idx, dist: near.dist };
}

// Item-box rows: centreline fraction + lanes across the road.
export const ITEM_ROWS = [
  { at: 0.10, lanes: [-56, 0, 56] },
  { at: 0.30, lanes: [-56, 0, 56] },
  { at: 0.52, lanes: [-56, 0, 56] },
  { at: 0.74, lanes: [-56, 0, 56] },
  { at: 0.92, lanes: [-56, 0, 56] },
];

// Boost pads on corner exits, where a good line is rewarded.
export const BOOST_PADS = [
  { at: 0.205, lane: -30 }, { at: 0.415, lane: 34 },
  { at: 0.635, lane: -34 }, { at: 0.845, lane: 28 },
];

// Sun-coin arcs: collect up to ten; each lifts top speed a little.
export const COIN_ARCS = [
  { at: 0.16, lane: 58, count: 5 }, { at: 0.38, lane: -60, count: 5 },
  { at: 0.58, lane: 60, count: 5 }, { at: 0.80, lane: -58, count: 5 },
  { at: 0.97, lane: 0, count: 4 },
];

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Decorations placed once, off the road: trees, flower beds, grandstand.
export const DECOR = (() => {
  const rnd = seededRandom(20261222);
  const trees = [], flowers = [];
  let guard = 0;
  while (trees.length < 150 && guard++ < 4000) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    if (surfaceAt(x, y).kind !== 'grass') continue;
    if (nearestIdx(x, y).dist < ROAD_HALF + 55) continue;
    trees.push({ x, y, r: 20 + rnd() * 26, hue: rnd() });
  }
  guard = 0;
  while (flowers.length < 260 && guard++ < 6000) {
    const x = 40 + rnd() * (WORLD.w - 80), y = 40 + rnd() * (WORLD.h - 80);
    if (nearestIdx(x, y).dist < ROAD_HALF + 26) continue;
    flowers.push({ x, y, c: ['#ffd94d', '#ff8fb2', '#ffffff', '#c39bff'][Math.floor(rnd() * 4)] });
  }
  return { trees, flowers };
})();
