// Track definitions: three themed waypoint loops, Catmull-Rom sampled centerlines.
'use strict';
EC.TRACK_DEFS = [
  {
    id: 'harbor', name: 'LANTERN HARBOR', sub: 'Docks, gulls & a lighthouse hairpin',
    theme: { ground: '#3f9e63', ground2: '#359155', water: '#2b7fb8', sand: '#eed9a4',
             road: '#4a4f5a', roadEdge: '#f4f1e6', sky: '#bfe8ff', decor: 'harbor', night: false },
    points: [[420,1250],[420,760],[640,470],[1080,360],[1500,430],[1780,700],[1700,1030],
             [2050,1180],[2120,1480],[1760,1640],[1280,1560],[980,1720],[620,1600]],
  },
  {
    id: 'canyon', name: 'EMBER CANYON', sub: 'Red rock switchbacks & cactus flats',
    theme: { ground: '#d9905a', ground2: '#c97e4c', water: '#7fb8a8', sand: '#f2c184',
             road: '#5a4a42', roadEdge: '#ffe8c9', sky: '#ffd9a8', decor: 'canyon', night: false },
    points: [[460,1400],[380,900],[700,620],[620,340],[1050,300],[1330,560],[1650,420],
             [1980,640],[1850,980],[2100,1280],[1750,1560],[1300,1420],[1020,1680],[640,1620]],
  },
  {
    id: 'neon', name: 'NEON DOCKSIDE', sub: 'Midnight circuit under the signs',
    theme: { ground: '#1d2340', ground2: '#171c33', water: '#123a5e', sand: '#2a3358',
             road: '#333a52', roadEdge: '#9fe8ff', sky: '#0d1230', decor: 'neon', night: true },
    points: [[500,1300],[460,820],[820,560],[760,320],[1240,300],[1560,520],[1960,460],
             [2080,820],[1780,1080],[2040,1420],[1600,1640],[1180,1480],[880,1700],[580,1580]],
  },
];
EC.WORLD_SCALE = 1.55; // stretches the loops so a lap runs ~35-45 seconds
EC.WORLD_W = Math.round(2520 * EC.WORLD_SCALE);
EC.WORLD_H = Math.round(1980 * EC.WORLD_SCALE);

// Sample a closed Catmull-Rom spline through the control points.
EC.buildTrack = function buildTrack(def) {
  const pts = def.points, n = pts.length, samples = [];
  const PER = 26;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < PER; j++) {
      const t = j / PER, t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      samples.push({ x: cr(p0[0], p1[0], p2[0], p3[0]) * EC.WORLD_SCALE,
                     y: cr(p0[1], p1[1], p2[1], p3[1]) * EC.WORLD_SCALE });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.s = length; length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    const dx = next.x - prev.x, dy = next.y - prev.y, m = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / m; samples[i].ty = dy / m;       // tangent
    samples[i].nx = -dy / m; samples[i].ny = dx / m;      // normal
    samples[i].angle = Math.atan2(dy, dx);
    // curvature: heading change to a sample further ahead
    const far = samples[(i + 9) % samples.length];
    samples[i].curve = Math.abs(EC.angleDiff(far.angle, samples[i].angle));
  }
  // Item box rows: every ~1/7 lap, three across the road.
  const boxRows = [];
  for (let r = 0; r < 7; r++) boxRows.push(((r + 0.55) / 7) * length);
  return { def, samples, length, boxRows };
};

// Point on centerline at arc distance s (wraps), with lateral offset.
EC.trackPoint = function trackPoint(track, s, lateral) {
  const L = track.length;
  s = ((s % L) + L) % L;
  const sm = track.samples;
  let lo = 0, hi = sm.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (sm[mid].s <= s) lo = mid; else hi = mid - 1; }
  const a = sm[lo], b = sm[(lo + 1) % sm.length];
  const segLen = ((b.s - a.s) + L) % L || 1;
  const t = EC.clamp((s - a.s) / segLen, 0, 1);
  const x = EC.lerp(a.x, b.x, t), y = EC.lerp(a.y, b.y, t);
  const nx = EC.lerp(a.nx, b.nx, t), ny = EC.lerp(a.ny, b.ny, t);
  return { x: x + nx * (lateral || 0), y: y + ny * (lateral || 0),
           angle: EC.angleLerp(a.angle, b.angle, t), idx: lo, curve: a.curve };
};

// Nearest centerline sample near a hint index (windowed search, falls back wide).
EC.nearestOnTrack = function nearestOnTrack(track, x, y, hint) {
  const sm = track.samples, N = sm.length;
  let best = hint || 0, bestD = Infinity;
  for (let k = -40; k <= 60; k++) {
    const i = ((hint + k) % N + N) % N;
    const d = (sm[i].x - x) ** 2 + (sm[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 420 * 420) { // teleported / staged: search everything
    for (let i = 0; i < N; i++) {
      const d = (sm[i].x - x) ** 2 + (sm[i].y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const a = sm[best];
  const lateral = (x - a.x) * a.nx + (y - a.y) * a.ny;
  const along = (x - a.x) * a.tx + (y - a.y) * a.ty;
  return { idx: best, s: a.s + along, lateral, dist: Math.sqrt(bestD), curve: a.curve, angle: a.angle };
};
