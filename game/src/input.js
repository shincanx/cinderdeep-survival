// Keyboard + mouse input. Tracks held keys, edge-triggered presses, and the
// mouse position in canvas coordinates. A tiny injection hook lets scripted
// tests drive the same paths a real player uses.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed each frame
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.canvas = canvas;
    this.anyKey = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.key.toLowerCase());
        this.pressed.add(e.key.toLowerCase());
      }
      this.anyKey = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouse.clicked = true;
      this.anyKey = true;
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  held(key) { return this.keys.has(key.toLowerCase()); }
  wasPressed(key) { return this.pressed.has(key.toLowerCase()); }
  consume(key) { this.pressed.delete(key.toLowerCase()); }
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  // Scripted-test hook: pretend a key / click happened.
  injectKey(key) { this.keys.add(key); this.pressed.add(key); }
  injectKeyUp(key) { this.keys.delete(key); }
  injectClick(x, y) { this.mouse.clickX = x; this.mouse.clickY = y; this.mouse.clicked = true; }
}
