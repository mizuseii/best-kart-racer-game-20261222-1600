// Keyboard + mouse input. Keys are tracked by code; clicks hit registered buttons.
'use strict';
EC.Input = {
  keys: {}, pressed: {}, mouseX: 0, mouseY: 0, clicked: false, clickX: 0, clickY: 0,
  init(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed[e.code] = true;
      this.keys[e.code] = true;
      EC.Audio.ensure();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    const toLogical = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * EC.W, y: (e.clientY - r.top) / r.height * EC.H };
    };
    canvas.addEventListener('mousemove', (e) => { const p = toLogical(e); this.mouseX = p.x; this.mouseY = p.y; });
    canvas.addEventListener('mousedown', (e) => {
      const p = toLogical(e);
      this.clicked = true; this.clickX = p.x; this.clickY = p.y;
      this.mouseX = p.x; this.mouseY = p.y;
      EC.Audio.ensure();
    });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0]; if (!t) return;
      const p = toLogical(t);
      this.clicked = true; this.clickX = p.x; this.clickY = p.y;
      EC.Audio.ensure(); e.preventDefault();
    }, { passive: false });
  },
  down(...codes) { return codes.some((c) => this.keys[c]); },
  justPressed(...codes) { return codes.some((c) => this.pressed[c]); },
  endFrame() { this.pressed = {}; this.clicked = false; },
  // Player driving controls as a normalized command.
  driveCommand() {
    return {
      throttle: this.down('KeyW', 'ArrowUp') ? 1 : 0,
      brake: this.down('KeyS', 'ArrowDown') ? 1 : 0,
      steer: (this.down('KeyA', 'ArrowLeft') ? -1 : 0) + (this.down('KeyD', 'ArrowRight') ? 1 : 0),
      drift: this.down('ShiftLeft', 'ShiftRight', 'Space'),
      item: this.justPressed('KeyE', 'KeyF', 'Enter'),
    };
  },
};
