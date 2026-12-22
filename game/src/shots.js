// Deterministic screenshot staging (?shot=cover|race|chaos|finish).
// Every pose is a real render of live game state, just placed by hand.
'use strict';
EC.stageShot = function stageShot(game, name, helpers) {
  const { startRace, updatePositions, snapCamera } = helpers;
  game.autopilot = true;
  const stageKart = (kart, s, lateral, speed) => {
    const p = EC.trackPoint(game.track, s, lateral);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.vx = Math.cos(p.angle) * speed; kart.vy = Math.sin(p.angle) * speed;
    kart.speed = speed; kart.nearIdx = p.idx;
    kart.lastS = ((s % game.track.length) + game.track.length) % game.track.length;
    kart.s = kart.lastS; kart.lateral = lateral; kart.started = true;
  };
  if (name === 'cover') {
    startRace(0);
    game.countdownT = 1.9; // reds lit, grid packed, gantry in frame
    snapCamera();
  } else if (name === 'race') {
    startRace(0); game.state = 'race'; game.raceTime = 74.6;
    const L = game.track.length;
    const spots = [[0.30, -30, 470], [0.315, 34, 455], [0.285, 40, 440], [0.27, -44, 430],
                   [0.255, 8, 420], [0.34, -12, 465], [0.24, -20, 410], [0.225, 44, 400]];
    game.karts.forEach((kart, i) => {
      kart.lap = 2; kart.lapStart = 38;
      stageKart(kart, spots[i][0] * L, spots[i][1], spots[i][2]);
      kart.progress = L + kart.s;
    });
    const p = game.karts[0];
    p.drifting = true; p.driftDir = 1; p.driftCharge = 1.65; p.driftTier = 2;
    p.item = 'pepper'; p.bestLap = 36.4; p.aiItemTimer = 9999;
    EC.grantBoost(p, 1.2, 1.2);
    EC.banner(game, 'LAP 2 / 3', '#ffffff');
    updatePositions(); snapCamera();
  } else if (name === 'chaos') {
    startRace(2); game.state = 'race'; game.raceTime = 118.2;
    const L = game.track.length;
    const spots = [[0.52, 0, 480], [0.545, -38, 450], [0.505, 44, 430], [0.49, -30, 415],
                   [0.565, 20, 445], [0.475, 12, 405], [0.46, -48, 395], [0.58, -8, 440]];
    game.karts.forEach((kart, i) => {
      kart.lap = 3; kart.lapStart = 80;
      stageKart(kart, spots[i][0] * L, spots[i][1], spots[i][2]);
      kart.progress = 2 * L + kart.s;
    });
    const p = game.karts[0];
    p.shieldTime = 9; p.item = 'bell'; p.bestLap = 37.9; p.aiItemTimer = 9999;
    game.karts[3].cloakTime = 5; EC.grantBoost(game.karts[3], 5, 1.1);
    game.karts[1].slowTime = 2.2;
    game.lightning.push({ x: game.karts[1].x, y: game.karts[1].y, t: 0.45 });
    game.lightning.push({ x: game.karts[4].x, y: game.karts[4].y, t: 0.45 });
    game.projectiles.push({
      x: p.x + Math.cos(p.angle) * 130, y: p.y + Math.sin(p.angle) * 130,
      vx: 0, vy: 0, angle: p.angle, target: game.karts[1], owner: p, life: 6, spin: 0,
    });
    const peel = EC.trackPoint(game.track, 0.495 * L, -6);
    game.hazards.push({ x: peel.x, y: peel.y, owner: game.karts[2], life: 26, born: 0 });
    EC.banner(game, 'STORM BELL! 3 STRUCK!', '#b8a6ff');
    updatePositions(); snapCamera();
  } else if (name === 'finish') {
    startRace(1); game.state = 'race'; game.raceTime = 112.4;
    const L = game.track.length;
    game.karts.forEach((kart, i) => {
      kart.lap = 3;
      stageKart(kart, (0.97 - i * 0.012) * L, (i % 3 - 1) * 40, 380);
      kart.progress = 2 * L + kart.s;
      kart.finished = true;
      kart.finishTime = 108.2 + i * 1.7;
      kart.bestLap = 35.1 + i * 0.6;
    });
    const p = game.karts[0]; // player wins the staged cup
    p.finishTime = 107.6; p.bestLap = 34.8;
    p.progress = 3 * L + 9000;
    game.karts.forEach((k, i) => { if (i > 0) k.progress = 3 * L + 9000 - i * 40; });
    updatePositions();
    game.state = 'results';
    EC.confetti(game, p.x, p.y, 160);
    snapCamera();
  }
  game.shotStaged = name;
};
