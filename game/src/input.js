// Keyboard + mouse + touch steering. The plane answers the arrow keys /
// WASD, the mouse position relative to screen centre, or a held touch drag.
// One-shot actions (pollen, camera, pause...) are queued as events so the
// game loop can consume them exactly once.

export class FlightInput {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseSteer = { active: false, x: 0, y: 0 };
    this.touchSteer = { active: false, x: 0, y: 0 };
    this.events = [];
    this.bindKeyboard();
    this.bindMouse();
    this.bindTouch();
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      this.keys.add(code);
      if (code === 'Space') this.events.push('pollen');
      if (code === 'KeyC') this.events.push('camera');
      if (code === 'KeyP' || code === 'Escape') this.events.push('pause');
      if (code === 'KeyR') this.events.push('restart');
      if (code === 'KeyM') this.events.push('mute');
      if (code === 'Enter') this.events.push('confirm');
      if (code === 'KeyH') this.events.push('help');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  bindMouse() {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      // A generous dead zone so keyboard pilots are not fought by the mouse.
      this.mouseSteer.active = Math.abs(nx) > 0.14 || Math.abs(ny) > 0.14;
      this.mouseSteer.x = nx;
      this.mouseSteer.y = ny;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      this.canvas.focus();
      const rect = this.canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      this.events.push({ type: 'click', nx, ny });
    });
    this.canvas.addEventListener('mouseleave', () => {
      this.mouseSteer.active = false;
    });
  }

  bindTouch() {
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const rect = this.canvas.getBoundingClientRect();
      this.touchSteer.active = true;
      this.touchSteer.x = ((t.clientX - rect.left) / rect.width) * 2 - 1;
      this.touchSteer.y = ((t.clientY - rect.top) / rect.height) * 2 - 1;
      this.events.push('confirm');
    }, { passive: false });
    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const rect = this.canvas.getBoundingClientRect();
      this.touchSteer.x = ((t.clientX - rect.left) / rect.width) * 2 - 1;
      this.touchSteer.y = ((t.clientY - rect.top) / rect.height) * 2 - 1;
    }, { passive: false });
    const end = () => { this.touchSteer.active = false; };
    this.canvas.addEventListener('touchend', end);
    this.canvas.addEventListener('touchcancel', end);
  }

  // Steering axes in [-1, 1]: roll right is +, climb is +.
  readAxes() {
    let roll = 0;
    let climb = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) roll -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) roll += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) climb += 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) climb -= 1;
    if (roll === 0 && climb === 0) {
      if (this.touchSteer.active) {
        roll = clampAxis(this.touchSteer.x * 1.4);
        climb = clampAxis(-this.touchSteer.y * 1.4);
      } else if (this.mouseSteer.active) {
        roll = clampAxis(this.mouseSteer.x * 1.25);
        climb = clampAxis(-this.mouseSteer.y * 1.25);
      }
    }
    return {
      roll,
      climb,
      boost: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      brake: this.keys.has('KeyB') || this.keys.has('ControlLeft'),
    };
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}

function clampAxis(v) {
  return v < -1 ? -1 : v > 1 ? 1 : v;
}
