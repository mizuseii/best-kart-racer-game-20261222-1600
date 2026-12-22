// AI drivers: racing-line following, corner braking, overtaking offsets,
// drift-boosts in fast corners, item use and gentle rubber-banding.
'use strict';
EC.aiCommand = function aiCommand(game, kart, dt) {
  const cmd = { throttle: 1, brake: 0, steer: 0, drift: false, item: false };
  if (game.state === 'countdown' || kart.finished && game.state === 'results') {
    cmd.throttle = 0; return cmd;
  }
  kart.aiThink -= dt;
  if (kart.aiThink <= 0) {
    kart.aiThink = 0.35 + Math.random() * 0.4;
    // pick a line: mostly the middle, sometimes an overtaking offset
    kart.aiOffsetTarget = EC.clamp((Math.random() * 2 - 1) * 52, -58, 58);
    // avoid a kart directly ahead by shifting the line
    const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
    for (const other of game.karts) {
      if (other === kart) continue;
      const dx = other.x - kart.x, dy = other.y - kart.y;
      const ahead = dx * fx + dy * fy, side = dx * -fy + dy * fx;
      if (ahead > 30 && ahead < 130 && Math.abs(side) < 46) {
        kart.aiOffsetTarget = EC.clamp(kart.aiOffsetTarget + (side > 0 ? -62 : 62), -62, 62);
      }
    }
    // steer around oil peels ahead
    for (const hazard of game.hazards) {
      const dx = hazard.x - kart.x, dy = hazard.y - kart.y;
      const ahead = dx * fx + dy * fy, side = dx * -fy + dy * fx;
      if (ahead > 20 && ahead < 150 && Math.abs(side) < 40) {
        kart.aiOffsetTarget = EC.clamp(kart.aiOffsetTarget + (side > 0 ? -58 : 58), -62, 62);
      }
    }
  }
  kart.aiOffset = EC.lerp(kart.aiOffset, kart.aiOffsetTarget, Math.min(1, dt * 1.6));

  // aim at a point ahead on the centerline; look further at speed
  const lookAhead = 130 + Math.max(0, kart.speed) * 0.42;
  const target = EC.trackPoint(game.track, kart.s + lookAhead, kart.aiOffset);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = EC.angleDiff(desired, kart.angle);
  cmd.steer = EC.clamp(diff * 2.6, -1, 1);

  // corner speed from curvature ahead
  const aheadPt = EC.trackPoint(game.track, kart.s + 190, 0);
  const cornerSpeed = EC.TOP_SPEED * EC.clamp(1.18 - aheadPt.curve * 1.55, 0.42, 1.05);
  if (kart.speed > cornerSpeed + 46) { cmd.throttle = 0; cmd.brake = 1; }
  else if (kart.speed > cornerSpeed + 8) { cmd.throttle = 0; }

  // drift through medium corners, release on exit for the boost
  const curving = aheadPt.curve > 0.34 && kart.speed > 300 && Math.abs(diff) > 0.16;
  if (curving && !kart.drifting) cmd.drift = true;
  if (kart.drifting) {
    cmd.drift = aheadPt.curve > 0.2 && kart.driftCharge < 1.6;
    cmd.steer = kart.driftDir;
  }

  // rubber-banding: trail the player a little faster, leaders a little slower
  const player = game.karts[0];
  const gap = player.progress - kart.progress;
  kart.rubber = EC.clamp(1 + gap / 9000, 0.94, 1.07);

  // use items with a human-ish delay
  if (kart.item && kart.itemCooldown <= 0) {
    kart.aiItemTimer -= dt;
    if (kart.aiItemTimer <= 0) cmd.item = true;
  }
  return cmd;
};

// Apply the rubber-band factor by nudging top speed through boostPower trick:
// simpler — scale velocity slightly each frame toward the band.
EC.applyRubberBand = function applyRubberBand(kart, dt) {
  if (kart.isPlayer || !kart.rubber) return;
  const f = 1 + (kart.rubber - 1) * Math.min(1, dt * 2.2);
  kart.vx *= f; kart.vy *= f;
};
