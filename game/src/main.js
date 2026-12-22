// EMBER CUP GP — game state, main loop, camera and race flow.
'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
EC.Input.init(canvas);

const game = {
  state: 'title', // title | countdown | race | paused | finished | results
  tracks: EC.TRACK_DEFS.map((def) => EC.buildTrack(def)),
  selectedTrack: 0, track: null, trackCanvas: null, trackReady: true, showHelp: false,
  karts: EC.RACER_DEFS.map((def, i) => EC.makeKart(i, def)),
  boxes: [], projectiles: [], hazards: [], particles: [], lightning: [],
  camera: { x: 1950, y: 1530, zoom: 0.62 },
  time: 0, raceTime: 0, countdownT: 0, countdownBeep: 4,
  bannerText: '', bannerColor: '#fff', bannerT: 0,
  shake: 0, buttons: [], itemSlotRect: null, autopilot: false,
  finishOrder: [], resultsT: 0,
};
EC.game = game;

function loadTrack(index) {
  game.selectedTrack = index;
  game.track = game.tracks[index];
  game.trackCanvas = EC.prerenderTrack(game.track);
  EC.placeOnGrid(game);
  EC.spawnItemBoxes(game);
  game.projectiles = []; game.hazards = []; game.particles = []; game.lightning = [];
  game.raceTime = 0; game.bannerT = 0; game.finishOrder = [];
  updatePositions();
  snapCamera();
}
function snapCamera() {
  const p = game.karts[0];
  game.camera.x = p.x; game.camera.y = p.y;
}
function startRace(index) {
  loadTrack(index === undefined ? game.selectedTrack : index);
  game.state = 'countdown';
  game.countdownT = 3.6; game.countdownBeep = 4;
}
function updatePositions() {
  const order = [...game.karts].sort((a, b) => b.progress - a.progress);
  order.forEach((kart, i) => { kart.position = i + 1; });
}
EC.finishKart = function finishKart(g, kart) {
  kart.finished = true;
  kart.finishTime = g.raceTime;
  g.finishOrder.push(kart);
  if (kart.isPlayer) {
    g.state = 'finished'; g.resultsT = 0;
    EC.Audio.finish(kart.position <= 3);
    EC.banner(g, 'FINISH! ' + EC.POS_SUFFIX[kart.position - 1], '#ffd23c');
    EC.confetti(g, kart.x, kart.y, 130);
  }
};

function stepRace(dt) {
  if (game.state === 'countdown') {
    game.countdownT -= dt;
    const stage = Math.ceil(game.countdownT - 0.6);
    if (stage < game.countdownBeep && stage >= 0) {
      game.countdownBeep = stage;
      EC.Audio.beep(stage === 0);
      if (stage === 0) EC.banner(game, 'GO!', '#58e08a');
    }
    if (game.countdownT <= 0.6 && game.state === 'countdown') {
      game.state = 'race'; game.raceTime = 0;
      game.karts.forEach((k) => { k.lapStart = 0; });
    }
  }
  if (game.state === 'race' || game.state === 'finished') game.raceTime += dt;
  if (game.state === 'finished') {
    game.resultsT += dt;
    if (game.resultsT > 3.2) showResults();
  }

  const playerCmd = game.autopilot
    ? EC.aiCommand(game, game.karts[0], dt)
    : EC.Input.driveCommand();
  if (playerCmd.item) EC.useItem(game, game.karts[0]);
  if (EC.Input.clicked && game.itemSlotRect && game.state === 'race') {
    const r = game.itemSlotRect;
    if (EC.Input.clickX >= r.x && EC.Input.clickX <= r.x + r.w &&
        EC.Input.clickY >= r.y && EC.Input.clickY <= r.y + r.h) {
      EC.useItem(game, game.karts[0]);
    }
  }

  for (const kart of game.karts) {
    let cmd;
    if (kart.isPlayer) cmd = playerCmd;
    else {
      cmd = EC.aiCommand(game, kart, dt);
      if (cmd.item) EC.useItem(game, kart);
    }
    if (kart.finished) { cmd.throttle = 0.55; cmd.brake = 0; } // victory cruise
    EC.stepKart(game, kart, cmd, dt);
    EC.applyRubberBand(kart, dt);
  }
  EC.collideKarts(game);
  EC.updateSlipstream(game, dt);
  EC.updateItemBoxes(game, dt);
  EC.updateProjectiles(game, dt);
  EC.updateHazards(game, dt);
  updatePositions();
}
function showResults() {
  // AI still racing get projected finish times so the table is complete.
  for (const kart of game.karts) {
    if (!kart.finished) {
      kart.finished = true;
      const remaining = EC.LAPS * game.track.length - kart.progress;
      kart.finishTime = game.raceTime + Math.max(1, remaining / 380);
      kart.progress = EC.LAPS * game.track.length + (10000 - kart.finishTime * 10);
    }
  }
  updatePositions();
  game.state = 'results';
  const p = game.karts[0];
  EC.confetti(game, p.x, p.y, 90);
}

function updateCamera(dt) {
  const p = game.karts[0];
  let tx, ty, tz;
  if (game.state === 'title') {
    const t = game.time * 0.045;
    tx = EC.WORLD_W / 2 + Math.cos(t) * 900;
    ty = EC.WORLD_H / 2 + Math.sin(t * 1.3) * 620;
    tz = 0.52;
  } else if (game.state === 'results') {
    tx = p.x; ty = p.y; tz = 0.8;
  } else {
    const look = 90;
    tx = p.x + Math.cos(p.angle) * look + p.vx * 0.16;
    ty = p.y + Math.sin(p.angle) * look + p.vy * 0.16;
    tz = game.state === 'countdown' ? 0.78 : 0.92 - EC.clamp(Math.abs(p.speed) / 2600, 0, 0.14);
  }
  const k = Math.min(1, dt * (game.state === 'title' ? 1.2 : 4.2));
  game.camera.x = EC.lerp(game.camera.x, tx, k);
  game.camera.y = EC.lerp(game.camera.y, ty, k);
  game.camera.zoom = EC.lerp(game.camera.zoom, tz, Math.min(1, dt * 2.4));
  game.shake = Math.max(0, game.shake - dt * 1.6);
}

function handleButtons() {
  if (!EC.Input.clicked || game.showHelp) return;
  const { clickX: x, clickY: y } = EC.Input;
  for (const b of game.buttons) {
    if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
    EC.Audio.click();
    if (b.id.startsWith('track')) {
      const idx = Number(b.id.slice(5));
      if (idx === game.selectedTrack && game.state === 'title') startRace(idx);
      else loadTrack(idx);
    }
    else if (b.id === 'start') startRace();
    else if (b.id === 'resume') game.state = 'race';
    else if (b.id === 'restart' || b.id === 'again') startRace();
    else if (b.id === 'menu') { game.state = 'title'; loadTrack(game.selectedTrack); }
    return;
  }
}

function handleKeys() {
  if (game.state === 'title') {
    if (EC.Input.justPressed('KeyH')) game.showHelp = !game.showHelp;
    if (game.showHelp && EC.Input.clicked) game.showHelp = false;
    if (EC.Input.justPressed('Digit1')) loadTrack(0);
    if (EC.Input.justPressed('Digit2')) loadTrack(1);
    if (EC.Input.justPressed('Digit3')) loadTrack(2);
    if (EC.Input.justPressed('ArrowLeft', 'KeyA')) loadTrack((game.selectedTrack + 2) % 3);
    if (EC.Input.justPressed('ArrowRight', 'KeyD')) loadTrack((game.selectedTrack + 1) % 3);
    if (EC.Input.justPressed('Enter', 'Space')) startRace();
  } else if (game.state === 'race' || game.state === 'countdown') {
    if (EC.Input.justPressed('Escape', 'KeyP')) game.state = 'paused';
    if (EC.Input.justPressed('KeyR')) startRace();
    if (EC.Input.justPressed('KeyM')) EC.Audio.muted = !EC.Audio.muted;
  } else if (game.state === 'paused') {
    if (EC.Input.justPressed('Escape', 'KeyP', 'Enter')) game.state = 'race';
    if (EC.Input.justPressed('KeyR')) startRace();
    if (EC.Input.justPressed('KeyM')) { game.state = 'title'; loadTrack(game.selectedTrack); }
  } else if (game.state === 'results') {
    if (EC.Input.justPressed('Enter', 'KeyR')) startRace();
    if (EC.Input.justPressed('KeyM', 'Escape')) { game.state = 'title'; loadTrack(game.selectedTrack); }
  }
}

let lastTs = performance.now();
function frame(ts) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  game.time += dt;
  game.bannerT = Math.max(0, game.bannerT - dt);

  handleKeys();
  handleButtons();
  if (['countdown', 'race', 'finished'].includes(game.state)) stepRace(dt);
  else if (game.state === 'results' || game.state === 'title') {
    if (game.state === 'results' && Math.random() < 0.12) {
      EC.confetti(game, game.karts[0].x, game.karts[0].y, 6);
    }
  }
  if (game.state !== 'paused') EC.updateParticles(game, dt);
  updateCamera(dt);
  const p = game.karts[0];
  EC.Audio.engine(EC.clamp(Math.abs(p.speed) / 700, 0, 1),
                  game.state === 'race' || game.state === 'countdown');

  ctx.fillStyle = game.track.def.theme.sky;
  ctx.fillRect(0, 0, EC.W, EC.H);
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake * 22, (Math.random() - 0.5) * game.shake * 22);
  }
  if (game.state === 'title') {
    EC.drawTitle(game, ctx);
    if (game.showHelp) EC.drawHelp(game, ctx);
  } else if (game.state === 'results') EC.drawResults(game, ctx);
  else {
    EC.drawWorld(game, ctx);
    EC.drawHUD(game, ctx);
    if (game.state === 'countdown') EC.drawCountdown(game, ctx);
    if (game.state === 'paused') EC.drawPause(game, ctx);
  }
  ctx.restore();
  EC.Input.endFrame();
}

loadTrack(0);
const stageShot = (name) => EC.stageShot(game, name, { startRace, updatePositions, snapCamera });
const params = new URLSearchParams(location.search);
if (params.get('shot')) stageShot(params.get('shot'));
requestAnimationFrame(frame);

// Test / staging handle (not visible UI).
window.__game = {
  game, EC, startRace, loadTrack, stageShot, showResults,
  state: () => ({
    state: game.state, raceTime: game.raceTime,
    player: {
      lap: game.karts[0].lap, position: game.karts[0].position,
      speed: Math.round(game.karts[0].speed), item: game.karts[0].item,
      roulette: game.karts[0].roulette, x: Math.round(game.karts[0].x),
      y: Math.round(game.karts[0].y), progress: Math.round(game.karts[0].progress),
    },
    karts: game.karts.map((k) => ({ name: k.name, lap: k.lap, pos: k.position,
      progress: Math.round(k.progress), finished: k.finished })),
  }),
};
