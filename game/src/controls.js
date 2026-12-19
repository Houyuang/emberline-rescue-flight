// controls.js — keyboard and mouse, folded into one small input state
// the flight model can read without knowing where a command came from.

export class Controls {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseBank = 0;
    this.mousePitch = 0;
    this.dragging = false;
    this.pressed = new Set(); // edge-triggered, cleared each frame

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this.keys.clear());

    canvas.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.dragX = e.clientX;
      this.dragY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      this.mouseBank = clampNum((e.clientX - this.dragX) / 190, -1, 1);
      this.mousePitch = clampNum((this.dragY - e.clientY) / 170, -1, 1);
    });
    const release = () => {
      this.dragging = false;
      this.mouseBank = 0;
      this.mousePitch = 0;
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
  }

  get throttleDelta() {
    let d = 0;
    if (this.keys.has("w") || this.keys.has("shift")) d += 1;
    if (this.keys.has("s") || this.keys.has("control")) d -= 1;
    return d;
  }

  get bank() {
    let b = this.mouseBank;
    if (this.keys.has("a") || this.keys.has("arrowleft")) b -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) b += 1;
    return clampNum(b, -1, 1);
  }

  get pitch() {
    let p = this.mousePitch;
    if (this.keys.has("arrowup")) p += 1;
    if (this.keys.has("arrowdown")) p -= 1;
    return clampNum(p, -1, 1);
  }

  take(key) {
    const hit = this.pressed.has(key);
    this.pressed.delete(key);
    return hit;
  }

  endFrame() {
    this.pressed.clear();
  }
}

function clampNum(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
