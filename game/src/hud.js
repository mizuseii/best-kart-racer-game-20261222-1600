// HUD and screens: race HUD (position, lap, minimap, speedo, item slot),
// title + track select, pause, countdown lights and the results podium.
'use strict';
EC.banner = function banner(game, text, color) {
  game.bannerText = text; game.bannerColor = color || '#ffffff'; game.bannerT = 2.1;
};
function panel(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill || 'rgba(16,20,34,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r || 16); ctx.fill();
}
function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + size + 'px system-ui, sans-serif';
  ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

EC.drawHUD = function drawHUD(game, ctx) {
  const player = game.karts[0];
  // position + lap (top-left)
  panel(ctx, 22, 20, 218, 104, 18);
  text(ctx, EC.POS_SUFFIX[player.position - 1], 44, 58, 52, '#ffd23c');
  text(ctx, 'of 8', 138, 66, 22, '#c9d4ea');
  text(ctx, 'LAP ' + Math.min(player.lap, EC.LAPS) + ' / ' + EC.LAPS, 44, 104, 24, '#ffffff');
  // race clock + best lap (top-center)
  panel(ctx, EC.W / 2 - 130, 20, 260, 64, 16);
  text(ctx, EC.fmtTime(game.raceTime), EC.W / 2, 44, 32, '#ffffff', 'center');
  text(ctx, 'BEST ' + EC.fmtTime(player.bestLap), EC.W / 2, 70, 16, '#9fb4d8', 'center');
  // standings strip (top-right)
  panel(ctx, EC.W - 252, 20, 230, 196, 16);
  text(ctx, 'STANDINGS', EC.W - 232, 42, 16, '#9fb4d8');
  const order = [...game.karts].sort((a, b) => a.position - b.position);
  order.forEach((kart, i) => {
    const y = 68 + i * 18;
    ctx.fillStyle = kart.def.body;
    ctx.beginPath(); ctx.roundRect(EC.W - 232, y - 7, 14, 14, 4); ctx.fill();
    text(ctx, (i + 1) + '. ' + kart.name, EC.W - 210, y, 16,
         kart.isPlayer ? '#ffd23c' : '#e8eefc');
    if (kart.finished) text(ctx, '🏁', EC.W - 44, y, 15, '#ffffff', 'center');
  });

  EC.drawMinimap(game, ctx);
  EC.drawSpeedo(game, ctx, player);
  EC.drawItemSlot(game, ctx, player);

  // drift charge bar under the kart focus area
  if (player.drifting || player.driftCharge > 0) {
    const w = 220, x = EC.W / 2 - w / 2, y = EC.H - 118;
    panel(ctx, x - 8, y - 16, w + 16, 42, 12, 'rgba(16,20,34,0.6)');
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 12, 6); ctx.fill();
    const frac = EC.clamp(player.driftCharge / 1.5, 0, 1);
    ctx.fillStyle = player.driftTier === 2 ? '#ff9a3c' : player.driftTier === 1 ? '#6fd3ff' : '#e8e8e8';
    ctx.beginPath(); ctx.roundRect(x, y, w * frac, 12, 6); ctx.fill();
    text(ctx, player.driftTier === 2 ? 'DRIFT BOOST MAX!' : player.driftTier === 1 ? 'DRIFT BOOST READY' : 'DRIFTING…',
         EC.W / 2, y - 2, 14, '#ffffff', 'center');
  }
  if (player.slipstream > 0.15) {
    text(ctx, '〰 SLIPSTREAM 〰', EC.W / 2, EC.H - 148, 19, '#bfe8ff', 'center');
  }
  if (player.wrongWay) {
    text(ctx, '⚠ WRONG WAY ⚠', EC.W / 2, 150, 34, '#ff5a3c', 'center');
  }
  // banner
  if (game.bannerT > 0) {
    ctx.globalAlpha = EC.clamp(game.bannerT, 0, 1);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    text(ctx, game.bannerText, EC.W / 2, 196, 46, game.bannerColor, 'center');
    ctx.restore(); ctx.globalAlpha = 1;
  }
  // controls hint
  text(ctx, 'WASD drive · SHIFT drift · E item · ESC pause',
       EC.W / 2, EC.H - 20, 16, 'rgba(255,255,255,0.85)', 'center', '600');
};

EC.drawMinimap = function drawMinimap(game, ctx) {
  const w = 230, h = 182, x = 22, y = EC.H - h - 22;
  panel(ctx, x, y, w, h, 16, 'rgba(16,20,34,0.72)');
  const sx = (w - 28) / EC.WORLD_W, sy = (h - 28) / EC.WORLD_H;
  const s = Math.min(sx, sy);
  const ox = x + (w - EC.WORLD_W * s) / 2, oy = y + (h - EC.WORLD_H * s) / 2;
  ctx.beginPath();
  game.track.samples.forEach((sm, i) => {
    const px = ox + sm.x * s, py = oy + sm.y * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#4a4f5a'; ctx.lineWidth = 6; ctx.stroke();
  for (const kart of game.karts) {
    ctx.fillStyle = kart.def.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.4)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(ox + kart.x * s, oy + kart.y * s, kart.isPlayer ? 8 : 6, 0, 7);
    ctx.fill(); ctx.stroke();
  }
};

EC.drawSpeedo = function drawSpeedo(game, ctx, player) {
  const cx = EC.W - 118, cy = EC.H - 104, r = 82;
  panel(ctx, cx - r - 14, cy - r - 14, (r + 14) * 2, (r + 14) * 2, 22, 'rgba(16,20,34,0.72)');
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  const frac = EC.clamp(Math.abs(player.speed) / (EC.TOP_SPEED * 1.45), 0, 1);
  ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = player.boostTime > 0 ? '#ff7a3c' : '#37c8d9';
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * frac)); ctx.stroke();
  text(ctx, String(kmh), cx, cy - 4, 46, '#ffffff', 'center');
  text(ctx, 'km/h', cx, cy + 30, 17, '#9fb4d8', 'center');
  if (player.boostTime > 0) text(ctx, 'BOOST!', cx, cy + 56, 18, '#ff9a3c', 'center');
};

EC.drawItemSlot = function drawItemSlot(game, ctx, player) {
  const x = EC.W - 252, y = 232, w = 230, h = 108;
  panel(ctx, x, y, w, h, 16, 'rgba(16,20,34,0.78)');
  text(ctx, 'ITEM  [E / click]', x + 16, y + 22, 15, '#9fb4d8');
  game.itemSlotRect = { x, y, w, h };
  const shown = player.item || player.rouletteShown;
  if (player.roulette > 0 && shown) {
    text(ctx, EC.ITEMS[shown].icon, x + 52, y + 68, 46, '#ffffff', 'center');
    text(ctx, '···', x + 130, y + 68, 30, '#ffd23c', 'center');
  } else if (player.item) {
    const item = EC.ITEMS[player.item];
    ctx.save(); ctx.shadowColor = item.color; ctx.shadowBlur = 16;
    text(ctx, item.icon, x + 52, y + 68, 48, '#ffffff', 'center');
    ctx.restore();
    text(ctx, item.label, x + 96, y + 56, 19, item.color);
    text(ctx, item.blurb, x + 96, y + 80, 13, '#c9d4ea', 'left', '600');
  } else {
    text(ctx, '— empty —', x + w / 2, y + 66, 20, '#5f7196', 'center');
    text(ctx, 'grab a ? box', x + w / 2, y + 90, 14, '#5f7196', 'center', '600');
  }
  if (player.shieldTime > 0) text(ctx, '🫧 shield up', x + 16, y + h + 18, 16, '#6fd3ff');
  if (player.cloakTime > 0) text(ctx, '☄ comet cloak ' + player.cloakTime.toFixed(0) + 's', x + 16, y + h + 40, 16, '#ffe45e');
};

// Countdown lights: three reds then green GO.
EC.drawCountdown = function drawCountdown(game, ctx) {
  const t = game.countdownT; // counts down from 3.6
  const lit = t > 2.6 ? 1 : t > 1.6 ? 2 : t > 0.6 ? 3 : 0;
  panel(ctx, EC.W / 2 - 170, 108, 340, 108, 22, 'rgba(16,20,34,0.85)');
  for (let i = 0; i < 3; i++) {
    const cx = EC.W / 2 - 96 + i * 96, cy = 152;
    const on = i < lit;
    ctx.fillStyle = on ? '#ff3b30' : 'rgba(255,255,255,0.14)';
    ctx.shadowColor = on ? '#ff3b30' : 'transparent'; ctx.shadowBlur = on ? 26 : 0;
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  text(ctx, lit === 0 ? 'GO!' : 'READY…', EC.W / 2, 196, 26,
       lit === 0 ? '#58e08a' : '#ffffff', 'center');
  text(ctx, game.track.def.name + ' · 3 LAPS · 8 RACERS', EC.W / 2, 258, 20, '#ffffff', 'center');
};

// ---- menus -------------------------------------------------------------
function drawButton(game, ctx, id, x, y, w, h, label, sub, accent) {
  const hover = EC.Input.mouseX >= x && EC.Input.mouseX <= x + w &&
                EC.Input.mouseY >= y && EC.Input.mouseY <= y + h;
  game.buttons.push({ id, x, y, w, h });
  ctx.fillStyle = hover ? 'rgba(255,90,60,0.95)' : 'rgba(22,28,48,0.92)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = accent || (hover ? '#ffd23c' : 'rgba(255,255,255,0.35)');
  ctx.lineWidth = hover ? 3.5 : 2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (sub ? 13 : 0), 26, '#ffffff', 'center');
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 20, 16, hover ? '#ffe9d9' : '#9fb4d8', 'center', '600');
  return hover;
}
EC.drawButton = drawButton;

function drawTrackPreview(ctx, track, x, y, w, h) {
  const s = Math.min(w / EC.WORLD_W, h / EC.WORLD_H);
  const ox = x + (w - EC.WORLD_W * s) / 2, oy = y + (h - EC.WORLD_H * s) / 2;
  ctx.beginPath();
  track.samples.forEach((sm, i) => {
    const px = ox + sm.x * s, py = oy + sm.y * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 13; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = track.def.theme.road; ctx.lineWidth = 9; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]); ctx.stroke();
  ctx.setLineDash([]);
  const st = track.samples[0];
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.arc(ox + st.x * s, oy + st.y * s, 6, 0, 7); ctx.fill();
}

EC.drawTitle = function drawTitle(game, ctx) {
  // backdrop: the selected track, slowly panning
  EC.drawWorld(game, ctx);
  ctx.fillStyle = 'rgba(10,14,28,0.52)'; ctx.fillRect(0, 0, EC.W, EC.H);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
  text(ctx, '🔥 EMBER CUP GP 🔥', EC.W / 2, 84, 72, '#ffd23c', 'center');
  text(ctx, '3 tracks · 8 racers · 6 items · 3 laps · drift-boost & slipstream',
       EC.W / 2, 140, 23, '#ffffff', 'center', '600');
  ctx.restore();

  // track cards
  game.buttons = [];
  EC.TRACK_DEFS.forEach((def, i) => {
    const x = 110 + i * 372, y = 196, w = 340, h = 300;
    const selected = game.selectedTrack === i;
    panel(ctx, x, y, w, h, 20, selected ? 'rgba(255,90,60,0.92)' : 'rgba(16,20,34,0.88)');
    ctx.strokeStyle = selected ? '#ffd23c' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.stroke();
    drawTrackPreview(ctx, game.tracks[i], x + 18, y + 16, w - 36, 168);
    text(ctx, (i + 1) + ' · ' + def.name, x + w / 2, y + 216, 26, '#ffffff', 'center');
    text(ctx, def.sub, x + w / 2, y + 248, 16, selected ? '#ffe9d9' : '#9fb4d8', 'center', '600');
    text(ctx, selected ? '▶ SELECTED — press ENTER' : 'click to select', x + w / 2, y + 276, 16,
         selected ? '#ffffff' : '#5f7196', 'center');
    game.buttons.push({ id: 'track' + i, x, y, w, h });
  });

  drawButton(game, ctx, 'start', EC.W / 2 - 190, 528, 380, 72, '🏁 START RACE', 'or press ENTER', '#ffd23c');
  panel(ctx, EC.W / 2 - 470, 620, 940, 76, 16, 'rgba(16,20,34,0.82)');
  text(ctx, 'WASD / arrows — drive      SHIFT (hold in corners) — drift, release for boost      E / click — use item',
       EC.W / 2, 644, 19, '#ffffff', 'center', '600');
  text(ctx, 'Grab ? boxes for items · tail rivals for a slipstream · grass & sand slow you down · ESC pauses',
       EC.W / 2, 672, 17, '#9fb4d8', 'center', '600');
};

EC.drawPause = function drawPause(game, ctx) {
  ctx.fillStyle = 'rgba(10,14,28,0.62)'; ctx.fillRect(0, 0, EC.W, EC.H);
  panel(ctx, EC.W / 2 - 280, 150, 560, 430, 24, 'rgba(16,20,34,0.94)');
  text(ctx, '⏸ PAUSED', EC.W / 2, 208, 48, '#ffd23c', 'center');
  text(ctx, game.track.def.name + ' · lap ' + Math.min(game.karts[0].lap, EC.LAPS) + ' · ' +
       EC.POS_SUFFIX[game.karts[0].position - 1] + ' place', EC.W / 2, 252, 20, '#c9d4ea', 'center', '600');
  game.buttons = [];
  drawButton(game, ctx, 'resume', EC.W / 2 - 190, 292, 380, 62, '▶ RESUME', 'ESC / P');
  drawButton(game, ctx, 'restart', EC.W / 2 - 190, 368, 380, 62, '↻ RESTART RACE', 'R');
  drawButton(game, ctx, 'menu', EC.W / 2 - 190, 444, 380, 62, '🏠 TRACK SELECT', 'M');
  text(ctx, 'WASD drive · SHIFT drift · E item', EC.W / 2, 544, 17, '#9fb4d8', 'center', '600');
};

EC.drawResults = function drawResults(game, ctx) {
  EC.drawWorld(game, ctx);
  ctx.fillStyle = 'rgba(10,14,28,0.55)'; ctx.fillRect(0, 0, EC.W, EC.H);
  const player = game.karts[0];
  const order = [...game.karts].sort((a, b) => a.position - b.position);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  text(ctx, player.position === 1 ? '🏆 EMBER CUP CHAMPION!' : '🏁 RACE COMPLETE',
       EC.W / 2, 66, 54, '#ffd23c', 'center');
  text(ctx, 'You finished ' + EC.POS_SUFFIX[player.position - 1] + ' on ' + game.track.def.name +
       ' · ' + EC.fmtTime(player.finishTime) + ' · best lap ' + EC.fmtTime(player.bestLap),
       EC.W / 2, 114, 22, '#ffffff', 'center', '600');
  ctx.restore();

  // podium: 2nd, 1st, 3rd with karts on top
  const podium = [
    { kart: order[1], x: EC.W / 2 - 300, h: 120, medal: '🥈', col: '#c9d4ea' },
    { kart: order[0], x: EC.W / 2 - 110, h: 176, medal: '🥇', col: '#ffd23c' },
    { kart: order[2], x: EC.W / 2 + 80, h: 88, medal: '🥉', col: '#e09a5a' },
  ];
  const baseY = 512;
  for (const step of podium) {
    if (!step.kart) continue;
    ctx.fillStyle = 'rgba(22,28,48,0.95)';
    ctx.beginPath(); ctx.roundRect(step.x, baseY - step.h, 220, step.h, 12); ctx.fill();
    ctx.strokeStyle = step.col; ctx.lineWidth = 3.5; ctx.stroke();
    text(ctx, step.medal, step.x + 110, baseY - step.h + 34, 40, '#ffffff', 'center');
    text(ctx, EC.POS_SUFFIX[step.kart.position - 1], step.x + 110, baseY - step.h + 72, 30, step.col, 'center');
    // mini kart portrait
    ctx.save(); ctx.translate(step.x + 110, baseY - step.h - 42); ctx.scale(1.5, 1.5);
    const ghost = Object.assign({}, step.kart, { x: 0, y: 0, angle: -0.35, shieldTime: 0, cloakTime: 0, slowTime: 0, flash: 0, hop: 0 });
    EC.drawKart(game, ctx, ghost);
    ctx.restore();
    text(ctx, step.kart.name, step.x + 110, baseY + 24, 24,
         step.kart.isPlayer ? '#ffd23c' : '#ffffff', 'center');
  }
  // full table right side
  panel(ctx, EC.W - 368, 150, 330, 300, 18, 'rgba(16,20,34,0.9)');
  text(ctx, 'FINAL STANDINGS', EC.W - 340, 180, 18, '#9fb4d8');
  order.forEach((kart, i) => {
    const y = 212 + i * 29;
    ctx.fillStyle = kart.def.body;
    ctx.beginPath(); ctx.roundRect(EC.W - 340, y - 9, 18, 18, 5); ctx.fill();
    text(ctx, (i + 1) + '. ' + kart.name, EC.W - 312, y, 19, kart.isPlayer ? '#ffd23c' : '#e8eefc');
    text(ctx, kart.finished ? EC.fmtTime(kart.finishTime) : 'DNF', EC.W - 62, y, 17, '#9fb4d8', 'right');
  });
  game.buttons = [];
  drawButton(game, ctx, 'again', EC.W / 2 - 400, 556, 380, 66, '↻ RACE AGAIN', 'ENTER', '#ffd23c');
  drawButton(game, ctx, 'menu', EC.W / 2 + 20, 556, 380, 66, '🏠 TRACK SELECT', 'M');
};

// Help overlay (H on the title screen): controls, techniques and the item table.
EC.drawHelp = function drawHelp(game, ctx) {
  ctx.fillStyle = 'rgba(10,14,28,0.72)'; ctx.fillRect(0, 0, EC.W, EC.H);
  panel(ctx, EC.W / 2 - 430, 62, 860, 596, 24, 'rgba(16,20,34,0.97)');
  text(ctx, '🏎️ HOW TO RACE', EC.W / 2, 112, 42, '#ffd23c', 'center');
  const lines = [
    ['WASD / arrows', 'drive — you start 8th, overtake the pack'],
    ['SHIFT / Space', 'hold while steering to drift; release for a boost'],
    ['', 'blue sparks = boost · orange sparks = bigger boost'],
    ['E / F / click slot', 'use the item in your slot'],
    ['Slipstream', 'tail a rival closely to build a tow, then surge past'],
    ['Off-track', 'grass, sand and water edges scrub your speed'],
    ['Esc / P · R · M', 'pause · restart race · mute'],
  ];
  lines.forEach(([key, desc], i) => {
    const y = 168 + i * 34;
    text(ctx, key, EC.W / 2 - 390, y, 20, '#ffd23c');
    text(ctx, desc, EC.W / 2 - 130, y, 20, '#e8eefc', 'left', '600');
  });
  text(ctx, 'THE SIX ITEMS — roulette odds follow your position', EC.W / 2, 428, 21, '#9fb4d8', 'center');
  EC.ITEM_KEYS.forEach((key, i) => {
    const item = EC.ITEMS[key];
    const x = EC.W / 2 - 390 + (i % 2) * 430, y = 472 + Math.floor(i / 2) * 52;
    text(ctx, item.icon, x + 24, y, 34, '#ffffff', 'center');
    text(ctx, item.label, x + 58, y - 11, 19, item.color);
    text(ctx, item.blurb, x + 58, y + 14, 15, '#c9d4ea', 'left', '600');
  });
  text(ctx, 'press H or click anywhere to close', EC.W / 2, 632, 17, '#5f7196', 'center', '600');
};
