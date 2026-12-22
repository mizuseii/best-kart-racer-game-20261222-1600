// Kart entity: state, reset to grid, status effects, spin-outs and boosts.
'use strict';
EC.makeKart = function makeKart(index, def) {
  return {
    index, def, name: def.name, isPlayer: index === 0,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    steerVis: 0, drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
    boostTime: 0, boostPower: 0, slipstream: 0, offTrack: false,
    spinTime: 0, slowTime: 0, shieldTime: 0, cloakTime: 0, invulnTime: 0,
    item: null, roulette: 0, rouletteShown: null, itemCooldown: 0,
    lap: 1, s: 0, lastS: 0, progress: 0, position: index + 1, nearIdx: 0, lateral: 0,
    finished: false, finishTime: 0, bestLap: Infinity, lapStart: 0, lastLap: 0,
    aiOffset: 0, aiOffsetTarget: 0, aiThink: 0, aiItemTimer: 0, wrongWay: false,
    wheelSpin: 0, hop: 0, flash: 0,
  };
};

// Place all karts on the start grid: two columns behind the line, player last row
// so the opening seconds are an overtaking fight.
EC.placeOnGrid = function placeOnGrid(game) {
  const order = [1, 2, 3, 4, 5, 6, 7, 0]; // grid slot -> kart index
  game.karts.forEach((kart) => {
    const slot = order.indexOf(kart.index);
    const row = Math.floor(slot / 2), col = slot % 2;
    const s = -40 - row * 78;
    const lateral = col === 0 ? -46 : 46;
    const p = EC.trackPoint(game.track, s, lateral);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.vx = 0; kart.vy = 0; kart.speed = 0;
    kart.lap = 1; kart.started = false; kart.s = s; kart.lastS = s; kart.progress = s;
    kart.nearIdx = p.idx; kart.lateral = lateral;
    kart.finished = false; kart.finishTime = 0;
    kart.bestLap = Infinity; kart.lastLap = 0; kart.lapStart = 0;
    kart.item = null; kart.roulette = 0;
    kart.boostTime = 0; kart.spinTime = 0; kart.slowTime = 0;
    kart.shieldTime = 0; kart.cloakTime = 0; kart.driftCharge = 0;
    kart.aiOffset = lateral * 0.7; kart.aiOffsetTarget = kart.aiOffset;
    kart.position = slot + 1;
  });
};

EC.grantBoost = function grantBoost(kart, seconds, power) {
  kart.boostTime = Math.max(kart.boostTime, seconds);
  kart.boostPower = Math.max(kart.boostPower, power || 1);
};

// A hit spins the kart out unless shielded / cloaked / invulnerable.
// Returns true when the hit landed.
EC.hitKart = function hitKart(game, kart, source) {
  if (kart.finished || kart.invulnTime > 0) return false;
  if (kart.cloakTime > 0) return false;
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0; kart.invulnTime = 1.2; kart.flash = 0.3;
    EC.spawnParticles(game, kart.x, kart.y, 18, '#6fd3ff', 190, 0.6, 4);
    if (kart.isPlayer) { EC.Audio.shieldPop(); EC.banner(game, 'SHIELD POPPED!', '#6fd3ff'); }
    return false;
  }
  kart.spinTime = 1.15; kart.invulnTime = 1.8; kart.flash = 0.35;
  kart.driftCharge = 0; kart.drifting = false;
  EC.spawnParticles(game, kart.x, kart.y, 22, '#ffd23c', 230, 0.7, 4);
  if (kart.isPlayer) { EC.Audio.hit(); EC.banner(game, source || 'SPIN OUT!', '#ff5a3c'); game.shake = 0.45; }
  return true;
};

EC.updateKartTimers = function updateKartTimers(kart, dt) {
  kart.boostTime = Math.max(0, kart.boostTime - dt);
  if (kart.boostTime === 0) kart.boostPower = 0;
  kart.spinTime = Math.max(0, kart.spinTime - dt);
  kart.slowTime = Math.max(0, kart.slowTime - dt);
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  kart.cloakTime = Math.max(0, kart.cloakTime - dt);
  kart.invulnTime = Math.max(0, kart.invulnTime - dt);
  kart.itemCooldown = Math.max(0, kart.itemCooldown - dt);
  kart.flash = Math.max(0, kart.flash - dt);
  kart.hop = Math.max(0, kart.hop - dt * 3);
};
