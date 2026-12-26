// Draws water that can be seen into: the bed below, the surface with its waves, the mirror and the light on it. gfx.ts calls it between the lit world and the weather.
import type { Gfx } from '../gfx';
import type { SeaData } from '../waves';
import { TAU, col, hyp } from '../util';
import { CELL } from '../api';
import { SOFT, T } from '../tex';
import type { WaterField } from './field';
import { BED, BED_FS, MIX_FS, SURF_FS, SURF_VS } from './glsl';
import { LOOKS, MAXLOOKS } from './looks';
export { BED, BED_FS };

/** what a frame says about its water */
export interface WaterScene { field: WaterField; /** the world, for walls and banks */ world: any; /** 0 day to 1 night */ night: number; /** 0 to 1, how much of the sky is cloud */ cloud: number; ice?: number }
const RIP = 256, SQ = 8;

/** The picture of small waves: many sines that all fit into 16 metres, most of them along the wind, so it repeats without a seam. */
export function ripples(n = RIP): Uint8Array {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, S: number[][] = []; for (let i = 0; i < 54; i++) { const m = 3 + rnd() ** 1.7 * 24, a = 0.5 + (rnd() - 0.5) * 3.4, x = Math.round(Math.cos(a) * m), y = Math.round(Math.sin(a) * m), l = hyp(x, y) || 1; S.push([x, y, l ** -1.15, rnd() * TAU]); }
  const f = new Float32Array(n * n * 3), sn = new Float32Array(n * 4).map((_, i) => Math.sin((i / n) * TAU)); let top = [0, 0, 0];
  for (const [x, y, h, p] of S) { const o = Math.round((p / TAU) * n), l = hyp(x, y); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (((i * x + j * y + o) % n) + n) % n, k = (j * n + i) * 3, c = sn[a + (n >> 2)] * h; f[k] += (c * x) / l * l ** 0.8; f[k + 1] += (c * y) / l * l ** 0.8; f[k + 2] += sn[a] * h; } }
  for (let i = 0; i < f.length; i++) top[i % 3] += f[i] * f[i]; top = top.map((v) => Math.sqrt(v / (n * n)) * 2.6);
  // dots for foam: how far it is to the nearest of many points, so that thresholds cut out round holes
  const pts = Array.from({ length: 420 }, () => [rnd() * n, rnd() * n]), g = 16, G: number[][][] = Array.from({ length: g * g }, () => []), c = n / g; for (const p of pts) G[Math.floor(p[1] / c) * g + Math.floor(p[0] / c)].push(p);
  const out = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; let a = 1e9, b = 1e9; const gi = Math.floor(i / c), gj = Math.floor(j / c); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) for (const p of G[((gj + y + g) % g) * g + ((gi + x + g) % g)]) { let dx = Math.abs(p[0] - i), dy = Math.abs(p[1] - j); if (dx > n / 2) dx = n - dx; if (dy > n / 2) dy = n - dy; const d = hyp(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const cell = 1 - Math.min(1, (b - a) / 7); for (let q = 0; q < 3; q++) out[k * 4 + q] = Math.max(0, Math.min(255, 127.5 + (f[k * 3 + q] / top[q]) * 127.5)); out[k * 4 + 3] = Math.max(0, Math.min(255, 255 * (cell * 0.72 + 0.28 * (0.5 + f[k * 3 + 2] / top[2] / 2)))); }
  return out;
}

export class Water {
  /** what the player chose (0 Auto, 1 Plain, 2 Medium, 3 High, 4 Full), and `force` for tests and pictures */ want = 0; force = 0; broken = false;
  P: Record<string, any> = {}; t: Record<string, WebGLTexture> = {}; fb: Record<string, WebGLFramebuffer> = {}; on = false; private lv = 0; private size = ''; private sent = ''; private sq = new Float32Array(2048); private n = 0; private vao: any; private buf: any; private bedT = new Float32Array(MAXLOOKS); private bedC = new Float32Array(MAXLOOKS * 3); private looks = new Float32Array(MAXLOOKS * 20); 
  constructor(private g: Gfx) {}
  /** 1 is the flat water of older versions */
  get level() { if (this.broken || !this.g.hdr) return 1; return this.force || this.want || (this.g.software ? 1 : this.g.level); }
  private tex(n: string, w: number, h: number, i: number, f: number, t: number, soft = false, wrap = false) { const gl = this.g.gl, x = gl.createTexture()!; if (this.t[n]) gl.deleteTexture(this.t[n]); this.t[n] = x; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); this.g.nearest(gl.TEXTURE_2D, wrap ? gl.REPEAT : undefined); if (soft) for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); return x; }
  private frame(n: string, cols: WebGLTexture[], depth?: WebGLTexture) { const gl = this.g.gl; if (this.fb[n]) gl.deleteFramebuffer(this.fb[n]); const f = (this.fb[n] = gl.createFramebuffer()!); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); }
  /** Decides whether this frame has water to draw, and brings the field to the card. Called before the surfaces are drawn, because the bed needs it too. */
  begin(W: WaterScene | null | undefined, head: string, ox: number, oy: number, cx: number, cy: number, reach: number): boolean {
    this.on = false; const q = this.level; if (!W || q < 2) return false; const F = W.field, n = F.n, gl = this.g.gl;
    try { this.ready(q, head, n); } catch (e) { console.warn('The new water does not run on this graphics card, so the plain one is used.', e); this.broken = true; return false; }
    // the squares with water that can be seen
    this.n = 0; for (let j = 0; j < n; j += SQ) for (let i = 0; i < n; i += SQ) { const x = F.x0 + i - ox, y = F.y0 + j - oy, dx = x + SQ / 2 - cx, dy = y + SQ / 2 - cy; if (Math.abs(dx - dy) > reach * 2 || Math.abs(dx + dy) > reach * 2.6) continue; let any = false; for (let b = 0; b < SQ && !any; b++) for (let a = 0; a < SQ && !any; a++) any = F.field[((j + b) * n + i + a) * 4 + 1] > 0; if (any) { this.sq[this.n * 2] = x; this.sq[this.n * 2 + 1] = y; this.n++; } }
    if (!this.n) return false;
    const sig = [F.version, F.x0, F.y0, W.world.version, W.world.cur].join(); if (sig !== this.sent) { this.sent = sig; const put = (t: WebGLTexture, f: number, ty: number, d: any) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, f, ty, d); }; put(this.t.A, gl.RGBA, gl.FLOAT, F.field); put(this.t.B, gl.RGBA, gl.UNSIGNED_BYTE, F.tint); if (this.moved(W)) put(this.t.C, gl.RGBA, gl.UNSIGNED_BYTE, this.walls(W)); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sq, 0, this.n * 2); this.org = [F.x0 - ox, F.y0 - oy, 1 / n]; return (this.on = true);
  }
  private org = [0, 0, 1]; private wc = new Uint8Array(0);
  private dry = new Uint8Array(0); private laid = '';
  /** banks and walls stay where they are while water runs and foams: true when the window, the map or the line between wet and dry changed */
  private moved(W: WaterScene) {
    const F = W.field.field, m = W.field.n ** 2, at = [W.field.x0, W.field.y0, W.world.version, W.world.cur].join(); let odd = at !== this.laid || this.dry.length !== m; if (odd) { this.laid = at; if (this.dry.length !== m) this.dry = new Uint8Array(m); }
    for (let p = 0, D = this.dry; p < m; p++) { const d = F[p * 4 + 1] > 0 ? 0 : 1; if (D[p] !== d) { D[p] = d; odd = true; } } return odd;
  }
  /** metres to the bank, where a wall stands between wet and dry, and what is indoors */
  private walls(W: WaterScene) {
    const { field: q, world: w } = W, n = q.n, F = q.field, D = this.dry, far = new Uint8Array(n * n).fill(255), out = this.wc.length === n * n * 4 ? this.wc : (this.wc = new Uint8Array(n * n * 4)); out.fill(0); let ci = NaN, cj = NaN, near: ArrayLike<number> = []; const bank = (x: number, y: number) => { const a = Math.floor(x / CELL), b = Math.floor(y / CELL); if (a !== ci || b !== cj) { ci = a; cj = b; near = w.banks(a, b); } return near[(y - b * CELL) * CELL + x - a * CELL]; }; const solid = (c: number) => c === 1 || c === 2 || c === 3 || c === 4 || c === 8;
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const p = j * n + i, o = p * 4, k = w.idx(q.x0 + i, q.y0 + j); if (k < 0) continue; const wet = !D[p]; out[o + 2] = w.fl[k] & 1 || w.cur < 0 ? 255 : 0; if (wet && w.mat[k] === T.water && !w.cur) out[o] = Math.min(255, bank(q.x0 + i, q.y0 + j) * 4);
      /* the open sea and the middle of an island: no neighbor differs */ if (D[p + 1] + D[p - 1] + D[p + n] + D[p - n] === D[p] * 4) continue;
      for (const [a, b, e] of [[1, 0, 0], [-1, 0, 1], [0, 1, 2], [0, -1, 3]]) { if (F[((j + b) * n + i + a) * 4 + 1] > 0 === wet) continue; const r = w.idx(q.x0 + i + a, q.y0 + j + b); if (r < 0) continue; const c = e === 0 ? w.ww[r] : e === 1 ? w.ww[k] : e === 2 ? w.wn[r] : w.wn[k]; if (solid(c) || (w.mat[wet ? k : r] === T.water && !SOFT.has(w.mat[wet ? r : k]))) out[o + 1] = wet ? 128 : 255; } }
    // eighths of a metre to a bank that slopes: surf runs up a beach, not along a jetty
    let any = false; for (let j = 0, p = 0; j < n; j++) for (let i = 0; i < n; i++, p++) { if (!D[p]) continue; const k = w.idx(q.x0 + i, q.y0 + j); if (k >= 0 && SOFT.has(w.mat[k])) { far[p] = 0; any = true; } }
    if (any) for (let j = 1; j < n - 1; j++) for (let p = j * n + 1, e = p + n - 2; p < e; p++) { let v = far[p]; if (!v) continue; let d = far[p - 1] + 8; if (d < v) v = d; d = far[p - n] + 8; if (d < v) v = d; d = far[p - n - 1] + 11; if (d < v) v = d; d = far[p - n + 1] + 11; if (d < v) v = d; far[p] = v; }
    for (let j = n - 2; j > 0; j--) for (let p = j * n + n - 2, e = j * n; p > e; p--) { let v = far[p]; if (any && v) { let d = far[p + 1] + 8; if (d < v) v = d; d = far[p + n] + 8; if (d < v) v = d; d = far[p + n + 1] + 11; if (d < v) v = d; d = far[p + n - 1] + 11; if (d < v) v = d; far[p] = v; } out[p * 4 + 3] = v > 4 ? v - 4 : 0; }
    return out;
  }
  private ready(q: number, head: string, n: number) {
    const g = this.g, gl = g.gl, W = g.W + 2, H = g.H + 2; if (!this.vao) {
      this.vao = gl.createVertexArray(); this.buf = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.sq.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
      this.tex('rip', RIP, RIP, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RIP, RIP, gl.RGBA, gl.UNSIGNED_BYTE, ripples()); this.P.surf = g.prog(SURF_VS(head), SURF_FS(head), 'water.surface');
      Object.values(LOOKS).slice(0, MAXLOOKS).forEach((l, i) => { const o = i * 20, lin = (c: string) => col(c), d = l.deep ? lin(l.deep) : [0, 1, 2].map((k) => g.groundCol[T.water * 3 + k] * 1.05), s = lin(l.scumTint), e = l.glow ? lin(l.glow) : [0, 0, 0]; this.looks.set([...l.fade, l.mirror, ...d, l.ripple, l.caustic, l.swell, l.foam, l.weed, ...s, l.scum, ...e, 0], o); this.bedT[i] = T[l.bed] ?? T.mud; this.bedC.set(col(l.bedTint), i * 3); });
    }
    if (this.lv !== q) { if (this.P.mix) gl.deleteProgram(this.P.mix.p); this.P.mix = g.prog(`#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`, MIX_FS(head, q), 'water.mix'); g.built(); this.lv = q; }
    if (!this.t.A || this.size.split('|')[1] !== '' + n) { this.tex('A', n, n, gl.RGBA16F, gl.RGBA, gl.FLOAT, true); this.tex('B', n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true); this.tex('C', n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true); this.sent = this.laid = ''; }
    const z = W + 'x' + H + '|' + n; if (z !== this.size) { this.size = z; this.tex('wa', W, H, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT); this.tex('z', W, H, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); this.tex('light', W, H, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT); this.frame('surf', [this.t.wa, g.tex.g0, g.tex.g1, g.tex.g2], this.t.z); this.frame('light', [this.t.light]); }
  }
  /** what every shader that reads the field needs */
  field(u: any) { const g = this.g; g.bind(u, 'uWA', 16, this.t.A); g.bind(u, 'uWB', 17, this.t.B); g.bind(u, 'uWC', 18, this.t.C); if (u.uWF) g.gl.uniform3fv(u.uWF, this.org); if (u.uLk) g.gl.uniform4fv(u.uLk, this.looks); if (u.uBedT) { g.gl.uniform1fv(u.uBedT, this.bedT); g.gl.uniform3fv(u.uBedC, this.bedC); } }
  sea(u: any, s: SeaData | null | undefined) { const gl = this.g.gl; if (u.uSea) gl.uniform2f(u.uSea, s?.amp || 0.06, s?.foam || 0); if (s) { if (u.uPhase) gl.uniform4fv(u.uPhase, s.phase); if (u.uRing) gl.uniform4fv(u.uRing, s.rings); } if (u.uRings) gl.uniform1i(u.uRings, s?.n || 0); }
  /** the surface, over a copy of the world's depth */
  surface(use: (p: any) => any, s: any, wind: number[]) {
    const g = this.g, gl = g.gl, W = g.W + 2, H = g.H + 2; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, g.fb.g); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb.surf); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.surf); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); const u = use(this.P.surf); this.field(u); this.sea(u, s.sea); this.common(u, s, wind); g.bind(u, 'gz', 4, g.tex.z); if (u.uBig) gl.uniform1f(u.uBig, 1); if (u.uIce) gl.uniform1f(u.uIce, s.water.ice || 0); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, SQ * SQ * 6, this.n); g.stats.draws++; gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  }
  /** everything together, into the finished light */
  mix(use: (p: any) => any, s: any, full: () => void, o: { M: Float32Array; two: boolean; sun: boolean; bed: WebGLTexture; fogC: number[] }) {
    const g = this.g, gl = g.gl, u = use(this.P.mix), W: WaterScene = s.water; gl.bindFramebuffer(gl.FRAMEBUFFER, g.fb.lit); this.field(u); this.common(u, s, s.windV || [s.wind, s.wind * 0.4]); g.bind(u, 'g0', 1, g.tex.g0); g.bind(u, 'g1', 2, g.tex.g1); g.bind(u, 'g2', 3, g.tex.g2); g.bind(u, 'gz', 4, g.tex.z); g.bind(u, 'uSunZ', 5, o.bed); g.bind(u, 'uWa', 20, this.t.wa); g.bind(u, 'uLit', 10, g.tex.lit2); g.bind(u, 'uL', 12, g.tex.light); g.bind(u, 'uL2', 13, this.t.light); g.bind(u, 'uSun', 7, g.tex.sun);
    gl.uniformMatrix4fv(u.uSM, false, o.M); gl.uniform1f(u.uShadow, o.sun ? 1 : 0); gl.uniform1f(u.uHas2, o.two ? 1 : 0); gl.uniform3fv(u.uSunD, s.sunDir); gl.uniform3fv(u.uSunC, s.sunCol); gl.uniform3fv(u.uAmb, s.amb); gl.uniform3fv(u.uUp, s.skyUp || s.amb); gl.uniform3fv(u.uInAmb, s.indoorAmb); gl.uniform1f(u.uNight, W.night); gl.uniform1f(u.uCloud, W.cloud); full();
    [g.fb.lit, g.fb.lit2] = [g.fb.lit2, g.fb.lit]; [g.tex.lit, g.tex.lit2] = [g.tex.lit2, g.tex.lit];
  }
  common(u: any, s: any, wind: number[]) { const gl = this.g.gl; this.g.bind(u, 'uRip', 19, this.t.rip); if (u.uT) gl.uniform1f(u.uT, s.time % 3600); if (u.uBlow) gl.uniform2f(u.uBlow, wind[0], wind[1]); if (u.uRain) gl.uniform1f(u.uRain, s.rain); }
}
