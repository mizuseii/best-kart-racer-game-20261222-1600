// Rendering: pre-rendered themed track art, karts, items, particles, menus.
'use strict';
EC.spawnParticles = function spawnParticles(game, x, y, count, color, speed, life, size) {
  for (let i = 0; i < count; i++) {
    if (game.particles.length > 700) return;
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      color, size: size * (0.6 + Math.random() * 0.8),
    });
  }
};
EC.updateParticles = function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= (1 - dt * 2.2); p.vy *= (1 - dt * 2.2);
  }
  game.particles = game.particles.filter((p) => p.life > 0);
};
EC.confetti = function confetti(game, x, y, count) {
  const colors = ['#ff5a3c', '#ffd23c', '#37c8d9', '#58b368', '#ff7fb0', '#b8a6ff'];
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x: x + (Math.random() - 0.5) * 500, y: y - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 130,
      life: 2.4 + Math.random(), maxLife: 3,
      color: colors[i % colors.length], size: 5 + Math.random() * 4, confetti: true,
      rot: Math.random() * 6,
    });
  }
};

// ---- track pre-render -------------------------------------------------
function strokeCenterline(ctx, track, width, style, dash) {
  ctx.beginPath();
  const sm = track.samples;
  ctx.moveTo(sm[0].x, sm[0].y);
  for (let i = 1; i < sm.length; i++) ctx.lineTo(sm[i].x, sm[i].y);
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.setLineDash(dash || []);
  ctx.stroke(); ctx.setLineDash([]);
}

EC.prerenderTrack = function prerenderTrack(track) {
  const theme = track.def.theme;
  const c = document.createElement('canvas');
  c.width = EC.WORLD_W; c.height = EC.WORLD_H;
  const ctx = c.getContext('2d');
  const rng = EC.mulberry(track.def.id.length * 7919 + 12345);

  // ground with mowed stripes / rock bands / city blocks
  ctx.fillStyle = theme.ground; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = theme.ground2;
  for (let i = 0; i < 16; i++) if (i % 2 === 0) ctx.fillRect(i * (c.width / 16), 0, c.width / 32, c.height);
  // scattered ground texture
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rng() < 0.5 ? theme.ground2 : theme.sand;
    ctx.globalAlpha = 0.16 + rng() * 0.2;
    ctx.fillRect(rng() * c.width, rng() * c.height, 3 + rng() * 9, 3 + rng() * 9);
  }
  ctx.globalAlpha = 1;
  // water / lava-glow / canal blobs in the infield corners
  const S = EC.WORLD_SCALE;
  const blobs = [[1260, 990, 300], [300, 300, 210], [2240, 320, 230], [2260, 1720, 240], [280, 1760, 220]]
    .map(([bx, by, br]) => [bx * S, by * S, br * S]);
  for (const [bx, by, br] of blobs) {
    const grad = ctx.createRadialGradient(bx, by, br * 0.2, bx, by, br);
    grad.addColorStop(0, theme.water); grad.addColorStop(0.82, theme.water);
    grad.addColorStop(0.9, theme.sand); grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(bx, by, br * 1.25, br * 0.8, rng(), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    for (let w = 0; w < 5; w++) {
      ctx.beginPath();
      ctx.ellipse(bx, by, br * (0.35 + w * 0.16), br * (0.22 + w * 0.1), 0, rng() * 3, rng() * 3 + 2);
      ctx.stroke();
    }
  }

  // curbs: white base, red dashes, then asphalt, edge lines, centre dashes
  strokeCenterline(ctx, track, EC.ROAD_HALF * 2 + 44, '#f4f1e6');
  strokeCenterline(ctx, track, EC.ROAD_HALF * 2 + 44, '#d63a2e', [46, 46]);
  strokeCenterline(ctx, track, EC.ROAD_HALF * 2 + 10, theme.roadEdge);
  strokeCenterline(ctx, track, EC.ROAD_HALF * 2, theme.road);
  // asphalt speckle
  for (let i = 0; i < 900; i++) {
    const s = rng() * track.length, lat = (rng() * 2 - 1) * (EC.ROAD_HALF - 12);
    const p = EC.trackPoint(track, s, lat);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.13)';
    ctx.fillRect(p.x, p.y, 4, 4);
  }
  strokeCenterline(ctx, track, 5, theme.night ? 'rgba(159,232,255,0.85)' : 'rgba(255,255,255,0.75)', [34, 30]);

  // start/finish checkers + grid slots
  const start = EC.trackPoint(track, 0, 0);
  ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(start.angle);
  const cell = 16;
  for (let r = 0; r < 3; r++) for (let col = 0; col < 12; col++) {
    ctx.fillStyle = (r + col) % 2 ? '#16181d' : '#ffffff';
    ctx.fillRect(-cell * 1.5 + r * cell, -EC.ROAD_HALF + col * cell, cell, cell);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    ctx.strokeRect(-40 - row * 78 - 30, (col === 0 ? -46 : 46) - 24, 60, 48);
  }
  ctx.restore();

  EC.drawDecorations(ctx, track, rng);
  return c;
};

// Trees, tents, flags, houses, cacti, neon signs — placed away from the road.
EC.drawDecorations = function drawDecorations(ctx, track, rng) {
  const theme = track.def.theme;
  const clearOfRoad = (x, y, margin) => {
    for (let i = 0; i < track.samples.length; i += 6) {
      const sm = track.samples[i];
      if ((sm.x - x) ** 2 + (sm.y - y) ** 2 < (EC.ROAD_HALF + margin) ** 2) return false;
    }
    return true;
  };
  let placed = 0, guard = 0;
  while (placed < 150 && guard++ < 2400) {
    const x = 60 + rng() * (EC.WORLD_W - 120), y = 60 + rng() * (EC.WORLD_H - 120);
    if (!clearOfRoad(x, y, 66)) continue;
    placed++;
    const kind = rng();
    ctx.save(); ctx.translate(x, y);
    if (theme.decor === 'harbor') {
      if (kind < 0.45) { // round tree
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(6, 10, 30, 14, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#7a4a24'; ctx.fillRect(-4, -4, 8, 16);
        ctx.fillStyle = ['#2e7d46', '#359155', '#43a85e'][placed % 3];
        ctx.beginPath(); ctx.arc(0, -16, 26 + rng() * 10, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(-9, -26, 11, 0, 7); ctx.fill();
      } else if (kind < 0.65) { // tent
        ctx.fillStyle = ['#ff8a5c', '#ffd23c', '#6fd3ff'][placed % 3];
        ctx.beginPath(); ctx.moveTo(-30, 16); ctx.lineTo(0, -26); ctx.lineTo(30, 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(30, 16); ctx.lineTo(6, 16); ctx.closePath(); ctx.fill();
      } else if (kind < 0.85) { // house
        ctx.fillStyle = '#f7ead2'; ctx.fillRect(-30, -14, 60, 42);
        ctx.fillStyle = ['#c94f38', '#8a5a2b', '#3f6d8e'][placed % 3];
        ctx.beginPath(); ctx.moveTo(-36, -14); ctx.lineTo(0, -40); ctx.lineTo(36, -14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe9a8'; ctx.fillRect(-20, -4, 13, 13); ctx.fillRect(8, -4, 13, 13);
        ctx.fillStyle = '#6b4226'; ctx.fillRect(-6, 6, 12, 22);
      } else { // flag pole
        ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(0, -42); ctx.stroke();
        ctx.fillStyle = ['#ff5a3c', '#37c8d9', '#ffd23c'][placed % 3];
        ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(34, -32); ctx.lineTo(0, -20); ctx.closePath(); ctx.fill();
      }
    } else if (theme.decor === 'canyon') {
      if (kind < 0.4) { // cactus
        ctx.strokeStyle = '#3d8b57'; ctx.lineWidth = 13; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(0, -30); ctx.stroke();
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(-20, -6); ctx.lineTo(-20, -24); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(20, 2); ctx.lineTo(20, -16); ctx.stroke();
        ctx.fillStyle = '#ff7fb0'; ctx.beginPath(); ctx.arc(0, -36, 6, 0, 7); ctx.fill();
      } else if (kind < 0.75) { // rock
        ctx.fillStyle = ['#b56545', '#a05238', '#c97e4c'][placed % 3];
        ctx.beginPath();
        ctx.moveTo(-34, 18); ctx.lineTo(-18, -22); ctx.lineTo(12, -30); ctx.lineTo(36, 6); ctx.lineTo(26, 20);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(12, -30); ctx.lineTo(8, 18); ctx.lineTo(-14, 18); ctx.closePath(); ctx.fill();
      } else { // dead tree / bones
        ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(2, -26); ctx.stroke();
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(2, -14); ctx.lineTo(-24, -34); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(2, -20); ctx.lineTo(26, -40); ctx.stroke();
      }
    } else { // neon night
      if (kind < 0.5) { // building block with lit windows
        const w = 54 + rng() * 40, h = 44 + rng() * 34;
        ctx.fillStyle = '#232a4a'; ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = ['#ff2e7e', '#37e0d9', '#ffe45e'][placed % 3]; ctx.lineWidth = 3;
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        for (let wy = -h / 2 + 9; wy < h / 2 - 8; wy += 15) {
          for (let wx = -w / 2 + 8; wx < w / 2 - 8; wx += 15) {
            ctx.fillStyle = rng() < 0.55 ? '#ffe9a8' : '#2e3763';
            ctx.fillRect(wx, wy, 8, 9);
          }
        }
      } else if (kind < 0.8) { // neon sign pole
        ctx.strokeStyle = '#3a4470'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, -34); ctx.stroke();
        const col = ['#ff2e7e', '#37e0d9', '#b8a6ff'][placed % 3];
        ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.arc(0, -44, 13, 0, 7); ctx.fill();
        ctx.shadowBlur = 0;
      } else { // street lamp glow
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
        grad.addColorStop(0, 'rgba(255,233,168,0.75)'); grad.addColorStop(1, 'rgba(255,233,168,0)');
        ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, 52, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
  // grandstand + start gantry near the line
  const start = EC.trackPoint(track, 30, -(EC.ROAD_HALF + 120));
  ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(start.angle);
  ctx.fillStyle = theme.night ? '#232a4a' : '#e8e2d0';
  ctx.fillRect(-150, -52, 300, 78);
  const crowd = ['#ff5a3c', '#ffd23c', '#37c8d9', '#ff7fb0', '#58b368', '#ffffff'];
  for (let i = 0; i < 190; i++) {
    ctx.fillStyle = crowd[Math.floor(rng() * crowd.length)];
    ctx.beginPath(); ctx.arc(-140 + rng() * 280, -42 + rng() * 56, 5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = theme.night ? '#ff2e7e' : '#d63a2e';
  ctx.fillRect(-156, -66, 312, 16);
  ctx.restore();
  const gantry = EC.trackPoint(track, 6, 0);
  ctx.save(); ctx.translate(gantry.x, gantry.y); ctx.rotate(gantry.angle);
  ctx.fillStyle = '#2b2f3a';
  ctx.fillRect(-8, -EC.ROAD_HALF - 34, 16, 30); ctx.fillRect(-8, EC.ROAD_HALF + 4, 16, 30);
  ctx.fillRect(-10, -EC.ROAD_HALF - 36, 20, (EC.ROAD_HALF + 36) * 2);
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.rotate(Math.PI / 2); ctx.fillText('EMBER CUP', 0, 0); ctx.restore();
  ctx.restore();
};

// ---- per-frame world drawing ------------------------------------------
EC.drawWorld = function drawWorld(game, ctx) {
  const cam = game.camera;
  ctx.save();
  ctx.translate(EC.W / 2, EC.H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  // draw only the visible slice of the pre-rendered track (software-renderer friendly)
  const vw = EC.W / cam.zoom + 80, vh = EC.H / cam.zoom + 80;
  const sx = EC.clamp(cam.x - vw / 2, 0, EC.WORLD_W - 1);
  const sy = EC.clamp(cam.y - vh / 2, 0, EC.WORLD_H - 1);
  const sw = Math.min(vw, EC.WORLD_W - sx), sh = Math.min(vh, EC.WORLD_H - sy);
  ctx.drawImage(game.trackCanvas, sx, sy, sw, sh, sx, sy, sw, sh);

  // oil peels
  for (const h of game.hazards) {
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.fillStyle = 'rgba(30,26,40,0.85)';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 17, 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(140,120,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-7, -5, 11, 6, 0.5, 0, 7); ctx.fill();
    ctx.font = '24px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🍌', 0, 1);
    ctx.restore();
  }
  // item boxes: glowing spinning cubes
  for (const box of game.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(game.time * 3.2 + box.spin) * 5;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    ctx.shadowColor = '#ffe45e'; ctx.shadowBlur = 22;
    ctx.rotate(Math.sin(box.spin) * 0.35);
    const grad = ctx.createLinearGradient(-20, -20, 20, 20);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.5, '#ffd23c'); grad.addColorStop(1, '#ff8a3c');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(-20, -20, 40, 40, 9); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff8dc'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#7a3b12'; ctx.font = 'bold 27px system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
  // seeker acorns
  for (const p of game.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.font = '34px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ffb03a'; ctx.shadowBlur = 16;
    ctx.fillText('🌰', 0, 0);
    ctx.restore();
  }
  // karts sorted by y for a hint of depth
  const sorted = [...game.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) EC.drawKart(game, ctx, kart);
  // lightning bolts
  for (const bolt of game.lightning) {
    ctx.save(); ctx.translate(bolt.x, bolt.y);
    ctx.strokeStyle = '#e6dcff'; ctx.lineWidth = 6; ctx.shadowColor = '#b8a6ff'; ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.moveTo(14, -190); ctx.lineTo(-12, -96); ctx.lineTo(10, -92); ctx.lineTo(-16, 0);
    ctx.stroke();
    ctx.restore();
  }
  // particles
  for (const p of game.particles) {
    ctx.globalAlpha = EC.clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    if (p.confetti) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((p.rot || 0) + game.time * 4);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (game.track.def.theme.night) { // vignette for the night track
    const grad = ctx.createRadialGradient(EC.W / 2, EC.H / 2, EC.H * 0.42, EC.W / 2, EC.H / 2, EC.H * 0.95);
    grad.addColorStop(0, 'rgba(5,8,30,0)'); grad.addColorStop(1, 'rgba(5,8,30,0.42)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, EC.W, EC.H);
  }
};

EC.drawKart = function drawKart(game, ctx, kart) {
  const def = kart.def;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 9, 30, 17, kart.angle, 0, 7); ctx.fill();
  ctx.rotate(kart.angle);
  const hop = kart.hop * 6;
  ctx.translate(0, -hop);
  if (kart.cloakTime > 0) ctx.globalAlpha = 0.82;
  if (kart.flash > 0 && Math.floor(game.time * 18) % 2 === 0) ctx.globalAlpha = 0.45;

  // wheels
  ctx.fillStyle = '#1c1f26';
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer || 0);
    ctx.beginPath(); ctx.roundRect(-10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#cfd6e4'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c1f26'; ctx.restore();
  };
  wheel(17, -19, kart.steerVis * 0.5); wheel(17, 19, kart.steerVis * 0.5);
  wheel(-17, -20); wheel(-17, 20);

  // body: nose, cockpit tub, side pods, spoiler
  ctx.fillStyle = def.body;
  ctx.beginPath(); ctx.roundRect(-26, -17, 56, 34, 13); ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.roundRect(12, -11, 20, 22, 8); ctx.fill();      // nose stripe
  ctx.fillStyle = def.body;
  ctx.beginPath(); ctx.roundRect(-30, -23, 12, 46, 5); ctx.fill();     // spoiler
  ctx.fillStyle = def.trim; ctx.fillRect(-30, -23, 12, 8); ctx.fillRect(-30, 15, 12, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.roundRect(-14, -13, 26, 26, 9); ctx.fill();     // cockpit
  // driver: suit + helmet with visor
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.arc(-2, 0, 11, 0, 7); ctx.fill();
  ctx.fillStyle = def.helmet;
  ctx.beginPath(); ctx.arc(1, 0, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#23283a';
  ctx.beginPath(); ctx.ellipse(7, 0, 5.5, 8, 0, -1.2, 1.2); ctx.fill();
  ctx.fillStyle = def.body; ctx.fillRect(-3, -10.5, 7, 21);           // helmet stripe
  // racing number
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px system-ui';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.index + 1), 21, 0);
  ctx.globalAlpha = 1;
  ctx.restore();

  // shield bubble + cloak aura (screen-aligned rings)
  if (kart.shieldTime > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(111,211,255,0.9)'; ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(111,211,255,0.16)';
    ctx.shadowColor = '#6fd3ff'; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(game.time * 6) * 3, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (kart.cloakTime > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(255,228,94,0.95)'; ctx.lineWidth = 4;
    ctx.shadowColor = '#ffe45e'; ctx.shadowBlur = 24;
    ctx.setLineDash([14, 10]); ctx.lineDashOffset = -game.time * 90;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, 7); ctx.stroke();
    ctx.restore();
  }
  if (kart.slowTime > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y - 44);
    ctx.font = '24px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('⚡', Math.sin(game.time * 9 + kart.index) * 6, 0);
    ctx.restore();
  }
  // name tag
  ctx.save(); ctx.translate(kart.x, kart.y - 46);
  ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
  const w = ctx.measureText(kart.name).width + 16;
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,90,60,0.92)' : 'rgba(20,24,38,0.72)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -12, w, 22, 10); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
  ctx.fillText(kart.name, 0, 0);
  ctx.restore();
};
