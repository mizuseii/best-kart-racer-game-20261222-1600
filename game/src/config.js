// EMBER CUP GP — global config, racers, items, tuning constants.
'use strict';
const EC = window.EC = {};
EC.W = 1280; EC.H = 720;               // logical canvas size
EC.LAPS = 3; EC.RACERS = 8;
EC.ROAD_HALF = 96;                     // half road width in world units
EC.WALL = 150;                         // distance from centerline where barriers sit

EC.RACER_DEFS = [
  { name: 'YOU',     body: '#ff5a3c', trim: '#ffd23c', helmet: '#fff3e0', skill: 1.00 },
  { name: 'PIPPA',   body: '#37c8d9', trim: '#ffffff', helmet: '#ffe45e', skill: 0.985 },
  { name: 'BRAMBLE', body: '#58b368', trim: '#f7e8b0', helmet: '#8a5a2b', skill: 0.975 },
  { name: 'NOCTIS',  body: '#7b5cd6', trim: '#c9b8ff', helmet: '#221a3a', skill: 0.995 },
  { name: 'SABLE',   body: '#3a3f4a', trim: '#ffb03a', helmet: '#ffb03a', skill: 0.965 },
  { name: 'MIMI',    body: '#ff7fb0', trim: '#ffffff', helmet: '#ff2e7e', skill: 0.98 },
  { name: 'ORSON',   body: '#f2a03d', trim: '#7a3b12', helmet: '#fff3e0', skill: 0.955 },
  { name: 'VESK',    body: '#2e8b6e', trim: '#b8ffd9', helmet: '#123c2e', skill: 0.99 },
];

EC.ITEMS = {
  pepper: { label: 'EMBER PEPPER', icon: '🌶', color: '#ff5a3c', blurb: 'Instant flame boost' },
  acorn:  { label: 'SEEKER ACORN', icon: '🌰', color: '#c98a3d', blurb: 'Homes on the racer ahead' },
  peel:   { label: 'OIL PEEL',     icon: '🍌', color: '#ffd23c', blurb: 'Drop a slippery trap behind' },
  bubble: { label: 'BUBBLE SHIELD',icon: '🫧', color: '#6fd3ff', blurb: 'Blocks one hit' },
  bell:   { label: 'STORM BELL',   icon: '🔔', color: '#b8a6ff', blurb: 'Lightning slows everyone ahead' },
  cloak:  { label: 'COMET CLOAK',  icon: '☄',  color: '#ffe45e', blurb: 'Invincible and very fast' },
};
EC.ITEM_KEYS = Object.keys(EC.ITEMS);
// Roulette weights by position: leaders get defence, trailers get comebacks.
EC.itemWeights = function itemWeights(position) {
  if (position <= 2) return { pepper: 3, acorn: 1, peel: 4, bubble: 4, bell: 0, cloak: 0 };
  if (position <= 5) return { pepper: 4, acorn: 3, peel: 2, bubble: 2, bell: 1, cloak: 1 };
  return { pepper: 3, acorn: 3, peel: 0, bubble: 1, bell: 3, cloak: 3 };
};
EC.pickItem = function pickItem(position, rng) {
  const w = EC.itemWeights(position); let total = 0;
  for (const k of EC.ITEM_KEYS) total += w[k];
  let roll = (rng || Math.random)() * total;
  for (const k of EC.ITEM_KEYS) { roll -= w[k]; if (roll <= 0) return k; }
  return 'pepper';
};

// Deterministic RNG for decorations / shot staging.
EC.mulberry = function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
EC.clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
EC.lerp = (a, b, t) => a + (b - a) * t;
EC.angleLerp = function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
EC.angleDiff = function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
EC.fmtTime = function fmtTime(sec) {
  if (!isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};
EC.POS_SUFFIX = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
