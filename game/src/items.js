// Items: glowing item boxes, the roulette, and all six item effects.
'use strict';
EC.spawnItemBoxes = function spawnItemBoxes(game) {
  game.boxes = [];
  for (const s of game.track.boxRows) {
    for (const lateral of [-52, 0, 52]) {
      const p = EC.trackPoint(game.track, s, lateral);
      game.boxes.push({ x: p.x, y: p.y, s, lateral, active: true, respawn: 0, spin: Math.random() * 6 });
    }
  }
};

EC.updateItemBoxes = function updateItemBoxes(game, dt) {
  for (const box of game.boxes) {
    box.spin += dt * 2.4;
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of game.karts) {
      if (kart.item || kart.roulette > 0 || kart.finished) continue;
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 38 * 38) {
        box.active = false; box.respawn = 6;
        kart.roulette = 0.95; kart.rouletteShown = null;
        EC.spawnParticles(game, box.x, box.y, 14, '#ffe45e', 170, 0.55, 4);
        if (kart.isPlayer) EC.Audio.pickup();
        break;
      }
    }
  }
  // roulette resolution
  for (const kart of game.karts) {
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.isPlayer && Math.random() < 0.35) EC.Audio.rouletteTick();
      kart.rouletteShown = EC.ITEM_KEYS[Math.floor(Math.random() * EC.ITEM_KEYS.length)];
      if (kart.roulette <= 0) {
        kart.item = EC.pickItem(kart.position);
        kart.rouletteShown = kart.item;
        kart.aiItemTimer = 1.2 + Math.random() * 3.2;
        if (kart.isPlayer) {
          EC.Audio.itemReady();
          EC.banner(game, EC.ITEMS[kart.item].label + ' — press E!', EC.ITEMS[kart.item].color);
        }
      }
    }
  }
};

EC.useItem = function useItem(game, kart) {
  if (!kart.item || kart.spinTime > 0 || game.state !== 'race') return false;
  const item = kart.item;
  kart.item = null; kart.itemCooldown = 0.4;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  switch (item) {
    case 'pepper':
      EC.grantBoost(kart, 1.5, 1.35);
      EC.spawnParticles(game, kart.x, kart.y, 20, '#ff5a3c', 220, 0.6, 5);
      if (kart.isPlayer) EC.Audio.boost();
      break;
    case 'acorn': {
      // target: nearest racer ahead in race order, else straight ahead
      let target = null, bestGap = Infinity;
      for (const other of game.karts) {
        if (other === kart || other.finished) continue;
        const gap = other.progress - kart.progress;
        if (gap > 0 && gap < bestGap) { bestGap = gap; target = other; }
      }
      game.projectiles.push({
        x: kart.x + fx * 34, y: kart.y + fy * 34,
        vx: fx * 560 + kart.vx * 0.4, vy: fy * 560 + kart.vy * 0.4,
        angle: kart.angle, target, owner: kart, life: 6, spin: 0,
      });
      if (kart.isPlayer) EC.Audio.tone(520, 0.3, 'sawtooth', 0.1, 980);
      break;
    }
    case 'peel': {
      const hx = kart.x - fx * 44, hy = kart.y - fy * 44;
      game.hazards.push({ x: hx, y: hy, owner: kart, life: 26, born: game.raceTime });
      EC.spawnParticles(game, hx, hy, 8, '#ffd23c', 110, 0.4, 4);
      if (kart.isPlayer) EC.Audio.tone(340, 0.18, 'triangle', 0.14, 200);
      break;
    }
    case 'bubble':
      kart.shieldTime = 14;
      EC.spawnParticles(game, kart.x, kart.y, 16, '#6fd3ff', 150, 0.6, 4);
      if (kart.isPlayer) EC.Audio.pickup();
      break;
    case 'bell': {
      let struck = 0;
      for (const other of game.karts) {
        if (other === kart || other.finished) continue;
        if (other.progress > kart.progress) {
          if (other.cloakTime > 0) continue;
          if (other.shieldTime > 0) { EC.hitKart(game, other, 'STORM BELL!'); continue; }
          other.slowTime = 2.6; other.flash = 0.4; struck++;
          game.lightning.push({ x: other.x, y: other.y, t: 0.45 });
          EC.spawnParticles(game, other.x, other.y, 16, '#b8a6ff', 240, 0.6, 4);
          if (other.isPlayer) { EC.Audio.thunder(); EC.banner(game, 'STORM BELL! SLOWED!', '#b8a6ff'); game.shake = 0.4; }
        }
      }
      if (kart.isPlayer) { EC.Audio.thunder(); EC.banner(game, 'STORM BELL! ' + struck + ' STRUCK!', '#b8a6ff'); }
      break;
    }
    case 'cloak':
      kart.cloakTime = 6.5;
      EC.grantBoost(kart, 6.5, 1.1);
      EC.spawnParticles(game, kart.x, kart.y, 30, '#ffe45e', 260, 0.8, 5);
      if (kart.isPlayer) { EC.Audio.boost(); EC.banner(game, 'COMET CLOAK!', '#ffe45e'); }
      break;
  }
  return true;
};

EC.updateProjectiles = function updateProjectiles(game, dt) {
  for (const p of game.projectiles) {
    p.life -= dt; p.spin += dt * 14;
    if (p.target && !p.target.finished) {
      const desired = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      p.angle += EC.clamp(EC.angleDiff(desired, p.angle), -3.4 * dt, 3.4 * dt);
    }
    const speed = 640;
    p.vx = Math.cos(p.angle) * speed; p.vy = Math.sin(p.angle) * speed;
    p.x += p.vx * dt; p.y += p.vy * dt;
    EC.spawnParticles(game, p.x, p.y, 1, '#ffb03a', 30, 0.35, 4);
    for (const kart of game.karts) {
      if (kart === p.owner || kart.finished) continue;
      const dx = kart.x - p.x, dy = kart.y - p.y;
      if (dx * dx + dy * dy < 36 * 36) {
        EC.hitKart(game, kart, 'SEEKER ACORN!');
        p.life = 0;
        EC.spawnParticles(game, p.x, p.y, 20, '#c98a3d', 230, 0.6, 4);
        break;
      }
    }
    // barriers eat stray acorns
    const near = EC.nearestOnTrack(game.track, p.x, p.y, p.owner.nearIdx);
    if (Math.abs(near.lateral) > EC.WALL + 26) { p.life = 0; EC.spawnParticles(game, p.x, p.y, 10, '#c98a3d', 160, 0.4, 3); }
  }
  game.projectiles = game.projectiles.filter((p) => p.life > 0);
};

EC.updateHazards = function updateHazards(game, dt) {
  for (const h of game.hazards) {
    h.life -= dt;
    if (game.raceTime - h.born < 0.8) continue; // grace for the dropper
    for (const kart of game.karts) {
      if (kart.finished || kart.spinTime > 0 || kart.cloakTime > 0) continue;
      const dx = kart.x - h.x, dy = kart.y - h.y;
      if (dx * dx + dy * dy < 34 * 34) {
        if (EC.hitKart(game, kart, 'OIL PEEL!')) EC.Audio.slip();
        else if (kart.shieldTime === 0 && kart.invulnTime > 0) { /* shield ate it */ }
        h.life = 0;
        EC.spawnParticles(game, h.x, h.y, 14, '#ffd23c', 180, 0.5, 4);
        break;
      }
    }
  }
  game.hazards = game.hazards.filter((h) => h.life > 0);
  for (const bolt of game.lightning) bolt.t -= dt;
  game.lightning = game.lightning.filter((b) => b.t > 0);
};
