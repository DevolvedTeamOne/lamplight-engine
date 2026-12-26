// Grass remembers feet: a map of half metres around the player that says which way everything soft is bent. The graphics card reads it.
const N = 128, STEP = 0.5, SIZE = N * STEP;
export class Tread {
  /** x and y of the bend, -1 to 1, for each cell, and how deep it has been trodden: that part rises slowly */ bx = new Float32Array(N * N); by = new Float32Array(N * N); deep = new Float32Array(N * N);
  px = new Uint8Array(N * N * 2).fill(128); x = 1e9; y = 1e9; /** the cells that are bent, and a mark for each one in the list */ private list = new Int32Array(N * N); private many = 0; private at = new Uint8Array(N * N); private changed = true; readonly n = N; readonly size = SIZE;
  /** keeps the map around a point; what is still inside it stays */
  follow(x: number, y: number) {
    const nx = Math.floor(x / 8) * 8 - SIZE / 2, ny = Math.floor(y / 8) * 8 - SIZE / 2; if (nx === this.x && ny === this.y) return; const dx = (nx - this.x) / STEP, dy = (ny - this.y) / STEP, old = [this.bx, this.by, this.deep], next = old.map(() => new Float32Array(N * N)), B = new Int32Array(N * N); let m = 0; this.at.fill(0);
    if (Math.abs(dx) < N && Math.abs(dy) < N) for (let j = 0; j < this.many; j++) { const i = this.list[j], a = (i % N) - dx, b = Math.floor(i / N) - dy; if (a < 0 || b < 0 || a >= N || b >= N) continue; const k = b * N + a; for (let q = 0; q < 3; q++) next[q][k] = old[q][i]; B[m++] = k; this.at[k] = 1; }
    [this.bx, this.by, this.deep] = next; this.list = B; this.many = m; this.x = nx; this.y = ny; this.px.fill(128); for (let j = 0; j < m; j++) this.put(B[j]); this.changed = true;
  }
  /** Something of radius r stands or moves here. k is how hard it treads: 0 only brushes past, 1 leaves a track */
  press(x: number, y: number, r: number, vx: number, vy: number, k: number) {
    const { bx, by, deep } = this, cx = (x - this.x) / STEP, cy = (y - this.y) / STEP, R = r / STEP + 0.7, v = Math.sqrt(vx * vx + vy * vy), go = v > 0.3, wx = go ? vx / v * 0.8 : 0, wy = go ? vy / v * 0.8 : 0, x1 = Math.min(N - 1, cx + R), y1 = Math.min(N - 1, cy + R);
    for (let j = Math.max(0, Math.floor(cy - R)); j <= y1; j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= x1; i++) {
      const dx = i + 0.5 - cx, dy = j + 0.5 - cy, dd = dx * dx + dy * dy; if (dd > R * R) continue; const d = Math.sqrt(dd), f = Math.min(1, (1 - d / R) * 1.7), n = j * N + i;
      if (f * f >= (bx[n] * bx[n] + by[n] * by[n]) * 0.81) { let ax = d > 0.01 ? dx / d : 0, ay = d > 0.01 ? dy / d : 0; if (go) { ax = ax * 0.6 + wx; ay = ay * 0.6 + wy; } const l = Math.sqrt(ax * ax + ay * ay) || 1; bx[n] = ax / l * f; by[n] = ay / l * f; }
      if (k) deep[n] = Math.min(1, deep[n] + f * k * 0.4); if (!this.at[n]) { this.at[n] = 1; this.list[this.many++] = n; } this.changed = true; }
  }
  /** Lets it rise again: what was only brushed within a second, a trodden path in about `slow` seconds */
  rise(dt: number, slow = 90) {
    const { bx, by, deep, list, many } = this; if (!many) return; const q = Math.exp(-dt * 2.6), sink = dt / slow; let m = 0, moved = false;
    for (let i = 0; i < many; i++) { const n = list[i], d = (deep[n] = Math.max(0, deep[n] - sink)), l = Math.sqrt(bx[n] * bx[n] + by[n] * by[n]), t = l > d * 0.9 ? Math.max(d * 0.9, l * q) : l;
      if (t < 0.02 && !d) { bx[n] = by[n] = 0; this.at[n] = 0; } else { if (t !== l) { bx[n] *= t / l; by[n] *= t / l; } list[m++] = n; } if (this.put(n)) moved = true; }
    this.many = m; if (moved) this.changed = true;
  }
  /** writes a cell into the picture. True when it looks different now: only then does the picture have to go to the graphics card again */
  private put(n: number) { const a = Math.round(this.bx[n] * 126) + 128, b = Math.round(this.by[n] * 126) + 128, i = n * 2; if (this.px[i] === a && this.px[i + 1] === b) return false; this.px[i] = a; this.px[i + 1] = b; return true; }
  bent(x: number, y: number) { const i = Math.floor((x - this.x) / STEP), j = Math.floor((y - this.y) / STEP); return i < 0 || j < 0 || i >= N || j >= N ? 0 : Math.hypot(this.bx[j * N + i], this.by[j * N + i]); }
  /** the picture for the graphics card, or null when nothing has changed */
  take() { if (!this.changed) return null; this.changed = false; return this.px; }
  clear() { this.bx.fill(0); this.by.fill(0); this.deep.fill(0); this.px.fill(128); this.many = 0; this.at.fill(0); this.changed = true; }
}
