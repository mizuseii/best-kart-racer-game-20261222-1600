// Kart physics: arcade grip model, drift-boost charging, slipstream,
// off-track drag, barrier collision and kart-vs-kart bumps.
'use strict';
EC.TOP_SPEED = 520;        // world units / second
EC.ACCEL = 330;
EC.BRAKE = 460;
EC.REVERSE = 150;

EC.stepKart = function stepKart(game, kart, cmd, dt) {
  EC.updateKartTimers(kart, dt);
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fSpeed = kart.vx * fx + kart.vy * fy;             // forward speed
  let lSpeed = kart.vx * -fy + kart.vy * fx;            // lateral (slide) speed

  const near = EC.nearestOnTrack(game.track, kart.x, kart.y, kart.nearIdx);
  kart.nearIdx = near.idx; kart.lateral = near.lateral;
  kart.offTrack = Math.abs(near.lateral) > EC.ROAD_HALF + 6;

  // --- steering & drift state ---
  const wantDrift = cmd.drift && cmd.steer !== 0 && fSpeed > 240 && kart.spinTime === 0;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true; kart.driftDir = cmd.steer; kart.driftCharge = 0; kart.hop = 1;
  }
  if (kart.drifting) {
    if (!cmd.drift || fSpeed < 150 || kart.spinTime > 0) {
      // release: convert charge into boost
      if (kart.driftCharge >= 1.5) { EC.grantBoost(kart, 1.15, 1.25); if (kart.isPlayer) EC.Audio.boost(); }
      else if (kart.driftCharge >= 0.75) { EC.grantBoost(kart, 0.65, 1); if (kart.isPlayer) EC.Audio.boost(); }
      kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
    } else {
      const before = kart.driftCharge;
      kart.driftCharge += dt * (0.75 + Math.abs(cmd.steer) * 0.45);
      kart.driftTier = kart.driftCharge >= 1.5 ? 2 : kart.driftCharge >= 0.75 ? 1 : 0;
      if (kart.isPlayer && before < 0.75 && kart.driftCharge >= 0.75) EC.Audio.driftReady();
      if (kart.isPlayer && before < 1.5 && kart.driftCharge >= 1.5) EC.Audio.driftReady();
      // drift sparks from the rear wheels
      const col = kart.driftTier === 2 ? '#ff9a3c' : kart.driftTier === 1 ? '#6fd3ff' : '#e8e8e8';
      EC.spawnParticles(game, kart.x - fx * 22, kart.y - fy * 22, 2, col, 130, 0.4, 3.5);
    }
  }
  const steerAuthority = EC.clamp(Math.abs(fSpeed) / 190, 0, 1) * (fSpeed < 0 ? -1 : 1);
  let turnRate = 2.35 * steerAuthority;
  if (kart.drifting) turnRate = 2.9 * steerAuthority;
  if (kart.spinTime > 0) {
    kart.angle += dt * 11 * (kart.index % 2 ? 1 : -1);
  } else {
    const steerInput = kart.drifting
      ? kart.driftDir * (0.72 + 0.28 * cmd.steer * kart.driftDir)
      : cmd.steer;
    kart.angle += steerInput * turnRate * dt;
  }
  kart.steerVis = EC.lerp(kart.steerVis, cmd.steer, Math.min(1, dt * 10));

  // --- longitudinal forces ---
  let top = EC.TOP_SPEED * (kart.isPlayer ? 1 : kart.def.skill);
  if (kart.offTrack) top *= 0.52;
  if (kart.slowTime > 0) top *= 0.45;
  if (kart.cloakTime > 0) top *= 1.22;
  if (kart.boostTime > 0) top *= 1 + 0.3 * kart.boostPower;
  if (kart.slipstream > 0.4) top *= 1.13;
  if (game.state === 'countdown') { top = 0; fSpeed = 0; lSpeed = 0; }

  if (kart.spinTime > 0) {
    fSpeed -= fSpeed * Math.min(1, dt * 3.2);
  } else if (cmd.throttle && game.state !== 'countdown') {
    const boostAccel = kart.boostTime > 0 ? 520 * kart.boostPower : 0;
    fSpeed += (EC.ACCEL + boostAccel) * dt * EC.clamp(1 - fSpeed / Math.max(60, top * 1.25), 0.12, 1);
  } else if (cmd.brake) {
    fSpeed -= (fSpeed > 12 ? EC.BRAKE : EC.REVERSE * 0.8) * dt;
    fSpeed = Math.max(fSpeed, -EC.REVERSE);
  } else {
    fSpeed -= fSpeed * Math.min(1, dt * 0.55); // coast drag
  }
  if (fSpeed > top) fSpeed -= (fSpeed - top) * Math.min(1, dt * (kart.offTrack ? 3.2 : 2.4));
  if (kart.offTrack && Math.abs(fSpeed) > 60 && Math.random() < 0.5) {
    EC.spawnParticles(game, kart.x, kart.y, 1, game.track.def.theme.sand, 90, 0.5, 4);
  }

  // --- grip: kill lateral slide (much less while drifting) ---
  const grip = kart.drifting ? 2.1 : 9.5;
  lSpeed -= lSpeed * Math.min(1, dt * grip);

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fSpeed + -nfy * lSpeed;
  kart.vy = nfy * fSpeed + nfx * lSpeed;
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.speed = fSpeed;
  kart.wheelSpin += fSpeed * dt * 0.06;

  // --- barriers: soft wall beyond the curbs ---
  const after = EC.nearestOnTrack(game.track, kart.x, kart.y, kart.nearIdx);
  kart.nearIdx = after.idx; kart.lateral = after.lateral;
  if (Math.abs(after.lateral) > EC.WALL) {
    const sm = game.track.samples[after.idx];
    const side = Math.sign(after.lateral);
    kart.x = sm.x + sm.tx * ((kart.x - sm.x) * sm.tx + (kart.y - sm.y) * sm.ty) + sm.nx * EC.WALL * side;
    kart.y = sm.y + sm.ty * ((kart.x - sm.x) * sm.tx + (kart.y - sm.y) * sm.ty) + sm.ny * EC.WALL * side;
    const vn = kart.vx * sm.nx + kart.vy * sm.ny;
    if (vn * side > 0) { kart.vx -= sm.nx * vn * 1.45; kart.vy -= sm.ny * vn * 1.45; }
    kart.vx *= 0.72; kart.vy *= 0.72;
    if (Math.abs(fSpeed) > 200) {
      EC.spawnParticles(game, kart.x, kart.y, 8, '#ffe45e', 170, 0.4, 3);
      if (kart.isPlayer) { EC.Audio.hit(); game.shake = Math.max(game.shake, 0.22); }
    }
  }

  // boost flames
  if (kart.boostTime > 0 || kart.cloakTime > 0) {
    const col = kart.cloakTime > 0 ? '#ffe45e' : '#ff7a3c';
    EC.spawnParticles(game, kart.x - nfx * 26, kart.y - nfy * 26, 3, col, 60, 0.35, 6);
  }
  EC.updateProgress(game, kart, after);
};

// Lap / progress bookkeeping from the nearest centerline point.
EC.updateProgress = function updateProgress(game, kart, near) {
  const L = game.track.length;
  let s = ((near.s % L) + L) % L;
  const prev = kart.lastS;
  if (game.state === 'race' || game.state === 'finished') {
    if (prev > L * 0.82 && s < L * 0.18 && kart.speed > 0) {
      if (!kart.started) { kart.started = true; kart.lapStart = game.raceTime; kart.lastS = s; kart.s = s; kart.progress = s; return; }
      kart.lap += 1;
      const lapTime = game.raceTime - kart.lapStart;
      if (kart.lap > 2 || kart.lapStart > 0) {
        kart.lastLap = lapTime;
        if (lapTime > 5) kart.bestLap = Math.min(kart.bestLap, lapTime);
      }
      kart.lapStart = game.raceTime;
      if (kart.lap > EC.LAPS && !kart.finished) EC.finishKart(game, kart);
      else if (kart.isPlayer && kart.lap <= EC.LAPS) {
        EC.Audio.lap(kart.lap === EC.LAPS);
        EC.banner(game, kart.lap === EC.LAPS ? 'FINAL LAP!' : 'LAP ' + kart.lap + ' / ' + EC.LAPS,
                  kart.lap === EC.LAPS ? '#ffd23c' : '#ffffff');
      }
    } else if (prev < L * 0.18 && s > L * 0.82 && kart.speed < 0 && kart.lap > 1) {
      kart.lap -= 1;
    }
  }
  kart.lastS = s; kart.s = s;
  kart.progress = (Math.min(kart.lap, EC.LAPS + 1) - 1) * L + s;
  if (kart.finished) kart.progress = EC.LAPS * L + (10000 - kart.finishTime * 10);
  kart.wrongWay = game.state === 'race' && kart.speed > 120 &&
    Math.abs(EC.angleDiff(kart.angle, near.angle)) > 2.4;
};

// Slipstream: sitting close behind a rival builds a tow, then a mini-boost.
EC.updateSlipstream = function updateSlipstream(game, dt) {
  for (const kart of game.karts) {
    let towing = false;
    if (kart.speed > 260 && kart.spinTime === 0) {
      const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
      for (const other of game.karts) {
        if (other === kart) continue;
        const dx = other.x - kart.x, dy = other.y - kart.y;
        const ahead = dx * fx + dy * fy, side = Math.abs(dx * -fy + dy * fx);
        if (ahead > 46 && ahead < 150 && side < 42) { towing = true; break; }
      }
    }
    if (towing) {
      const before = kart.slipstream;
      kart.slipstream = Math.min(1.4, kart.slipstream + dt);
      if (Math.random() < 0.6) {
        EC.spawnParticles(game, kart.x, kart.y, 1, '#bfe8ff', 40, 0.4, 3);
      }
      if (before < 1.2 && kart.slipstream >= 1.2) {
        EC.grantBoost(kart, 0.7, 0.9); kart.slipstream = 0;
        if (kart.isPlayer) { EC.Audio.boost(); EC.banner(game, 'SLIPSTREAM!', '#bfe8ff'); }
      }
    } else {
      kart.slipstream = Math.max(0, kart.slipstream - dt * 1.6);
    }
  }
};

// Kart-vs-kart soft bumps so the pack feels physical.
EC.collideKarts = function collideKarts(game) {
  const ks = game.karts;
  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = 44;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (min - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.55;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
        if (Math.abs(rel) > 130) {
          EC.spawnParticles(game, (a.x + b.x) / 2, (a.y + b.y) / 2, 6, '#ffffff', 140, 0.35, 3);
          if (a.isPlayer || b.isPlayer) EC.Audio.hit();
        }
      }
      // A cloaked kart barges through rivals.
      if (a.cloakTime > 0 && b.cloakTime === 0) EC.hitKart(game, b, 'COMET CLOAK!');
      if (b.cloakTime > 0 && a.cloakTime === 0) EC.hitKart(game, a, 'COMET CLOAK!');
    }
  }
};
