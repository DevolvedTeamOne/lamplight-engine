// Small synthesis toolkit. Pure functions over Float32Array, no Web Audio,
// so every sound can be rendered in a worker, on the main thread or in Node.
export const SR = 44100;
const TAU = Math.PI * 2;

/** Seeded random source: the same seed always gives the same sound. */
export class Rng {
  constructor(seed = 1) { this.s = (seed * 2654435761) >>> 0 || 1; for (let i = 0; i < 4; i++) this.f(); }
  f() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  n() { return this.f() * 2 - 1; }
  r(a, b) { return a + (b - a) * this.f(); }
  /** Geometric range: right for frequencies and times. */
  g(a, b) { return a * Math.pow(b / a, this.f()); }
  /** Value within +/- pct of v. */
  j(v, pct) { return v * (1 + pct * this.n()); }
  i(n) { return Math.floor(this.f() * n); }
  pick(a) { return a[this.i(a.length)]; }
}

export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const db = (d) => Math.pow(10, d / 20);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
const fnOf = (v) => (typeof v === 'function' ? v : () => v);

export const buf = (dur) => new Float32Array(Math.max(1, Math.round(dur * SR)));
export function gen(dur, f) { const b = buf(dur); for (let i = 0; i < b.length; i++) b[i] = f(i / SR, i); return b; }

/** Add src into dst at a time offset. Anything past the end is dropped. */
export function add(dst, src, at = 0, gain = 1) {
  const o = Math.round(at * SR), s = Math.max(0, -o), n = Math.min(src.length, dst.length - o);
  for (let i = s; i < n; i++) dst[o + i] += src[i] * gain;
  return dst;
}
/** Mix layers [buffer, at, gain] into a buffer of the given length. */
export function layers(dur, list) { const b = buf(dur); for (const [s, at = 0, g = 1] of list) add(b, s, at, g); return b; }

// ---------- sources
export function white(dur, r) { const b = buf(dur); for (let i = 0; i < b.length; i++) b[i] = r.n(); return b; }
export function pink(dur, r) {
  const b = buf(dur); let a = 0, c = 0, d = 0;
  for (let i = 0; i < b.length; i++) {
    const w = r.n();
    a = 0.99765 * a + w * 0.099046; c = 0.963 * c + w * 0.2965164; d = 0.57 * d + w * 1.0526913;
    b[i] = (a + c + d + w * 0.1848) * 0.22;
  }
  return b;
}
export function brown(dur, r) {
  const b = buf(dur); let a = 0;
  for (let i = 0; i < b.length; i++) { a = a * 0.9975 + r.n() * 0.06; b[i] = a; }
  return b;
}
const blep = (p, dt) => {
  if (p < dt) { p /= dt; return p + p - p * p - 1; }
  if (p > 1 - dt) { p = (p - 1) / dt; return p * p + p + p + 1; }
  return 0;
};
/** Oscillator. freq may be a number or f(t). */
export function osc(dur, freq, type = 'sine', phase = 0) {
  const b = buf(dur), f = fnOf(freq); let p = phase, tri = 0;
  for (let i = 0; i < b.length; i++) {
    const dt = f(i / SR) / SR;
    let v;
    if (type === 'sine') v = Math.sin(p * TAU);
    else if (type === 'saw') v = 2 * p - 1 - blep(p, dt);
    else {
      const sq = (p < 0.5 ? 1 : -1) + blep(p, dt) - blep((p + 0.5) % 1, dt);
      if (type === 'square') v = sq; else { tri += 4 * dt * (sq - tri * 0.002); v = tri; }
    }
    b[i] = v; p += dt; p -= Math.floor(p);
  }
  return b;
}
/** Slow random wobble in -1..1, for drift and flutter. Returns f(t). */
export function wander(r, rate = 3, seconds = 60) {
  const n = Math.ceil(seconds * rate) + 4, k = new Float32Array(n); for (let i = 0; i < n; i++) k[i] = r.n();
  return (t) => { const x = Math.max(0, t * rate) % (n - 1), i = x | 0, u = x - i, s = u * u * (3 - 2 * u); return k[i] + (k[(i + 1) % n] - k[i]) * s; };
}

// ---------- envelopes: functions of time in seconds
export const dec = (tau) => (t) => (t < 0 ? 0 : Math.exp(-t / tau));
export const ad = (a, tau) => (t) => (t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / tau));
/** Smooth swell: 0 to 1 to 0, peak at position p of the duration. */
export const bell = (dur, p = 0.5, k = 2) => (t) => {
  const u = t / dur; if (u <= 0 || u >= 1) return 0;
  const x = u < p ? u / p : (1 - u) / (1 - p); return Math.pow(Math.sin((x * Math.PI) / 2), k);
};
/** Breakpoints [[t, v], ...]. Set log for frequencies. */
export const pts = (p, log = false) => (t) => {
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (t < p[i][0]) {
    const [a, x] = p[i - 1], [b, y] = p[i], u = (t - a) / (b - a);
    return log ? x * Math.pow(y / x, u) : x + (y - x) * u;
  }
  return p[p.length - 1][1];
};
export function env(x, f) { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; }
export function gain(x, g) { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
export function fade(x, a = 0.002, b = 0.01) {
  const n = Math.min(x.length, Math.round(a * SR)), m = Math.min(x.length, Math.round(b * SR));
  for (let i = 0; i < n; i++) x[i] *= i / n;
  for (let i = 0; i < m; i++) x[x.length - 1 - i] *= i / m;
  return x;
}

// ---------- filters
/** State variable filter, safe under fast modulation. type: lp hp bp (unity peak) notch. In place. */
export function svf(x, type, cutoff, q = 0.707) {
  const moving = typeof cutoff === 'function', qm = typeof q === 'function';
  let g = 0, k = 1 / (qm ? q(0) : q), a1 = 0, a2 = 0, a3 = 0, s1 = 0, s2 = 0;
  const set = (t) => {
    const fc = clamp(moving ? cutoff(t) : cutoff, 15, SR * 0.47); if (qm) k = 1 / q(t);
    g = Math.tan((Math.PI * fc) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
  };
  set(0);
  const T = type === 'lp' ? 0 : type === 'hp' ? 1 : type === 'bp' ? 2 : 3, mod = moving || qm;
  for (let i = 0; i < x.length; i++) {
    if (mod && (i & 15) === 0) set(i / SR);
    const v0 = x[i], v3 = v0 - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
    x[i] = T === 0 ? v2 : T === 1 ? v0 - k * v1 - v2 : T === 2 ? k * v1 : v0 - k * v1;
  }
  return x;
}
export const lp = (x, f, q) => svf(x, 'lp', f, q);
export const hp = (x, f, q) => svf(x, 'hp', f, q);
export const bp = (x, f, q = 1) => svf(x, 'bp', f, q);
/** Add a resonant peak: x + g * bandpass(x). */
export function peak(x, f, q, g) { const y = svf(x.slice(), 'bp', f, q); for (let i = 0; i < x.length; i++) x[i] += y[i] * g; return x; }
export function comb(x, time, fb = 0.7, damp = 0.3, wet = 1) {
  const n = Math.max(1, Math.round(time * SR)), d = new Float32Array(n); let p = 0, l = 0;
  for (let i = 0; i < x.length; i++) { const o = d[p]; l = o * (1 - damp) + l * damp; d[p] = x[i] + l * fb; x[i] += o * wet; p = p + 1 === n ? 0 : p + 1; }
  return x;
}
export function drive(x, amt = 2, asym = 0) {
  const n = Math.tanh(amt), o = Math.tanh(asym * amt);
  for (let i = 0; i < x.length; i++) x[i] = (Math.tanh((x[i] + asym) * amt) - o) / n; return x;
}
/** Light sample-rate and bit reduction: a trace of retro grain, not a chip sound. */
export function crush(x, rate = 11025, bits = 10) {
  const st = SR / rate, q = Math.pow(2, bits - 1); let c = 0, h = 0;
  for (let i = 0; i < x.length; i++) { c += 1; if (c >= st) { c -= st; h = Math.round(x[i] * q) / q; } x[i] = h; } return x;
}

// ---------- struck objects
export const RATIO = {
  bar: [1, 2.756, 5.404, 8.933, 13.34], bell: [0.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.17, 5.43],
  plate: [1, 1.58, 2.24, 2.92, 3.46, 4.18, 5.12, 6.33, 7.9], wood: [1, 2.57, 4.13, 6.9],
  glass: [1, 2.32, 4.25, 6.63, 9.38], tube: [1, 2.0, 3.01, 4.17, 5.43, 6.79], ice: [1, 1.37, 2.11, 2.83, 3.79, 5.1],
};
/** Ringing modes. decay = seconds for the lowest mode; higher modes die sooner (tilt). */
export function modal(dur, base, ratios, r, { decay = 0.3, tilt = 0.7, bright = 0.75, spread = 0.012, attack = 0.0004, bend = 0 } = {}) {
  const b = buf(dur);
  ratios.forEach((ra, k) => {
    const f = r.j(base * ra, spread); if (f > SR * 0.45) return;
    const tau = decay * Math.pow(ra / ratios[0], -tilt) * r.r(0.8, 1.2), a = Math.pow(bright, k) * r.r(0.6, 1);
    const n = Math.min(b.length, Math.ceil(tau * 7 * SR)), e = Math.exp(-1 / (tau * SR)), na = Math.max(1, attack * SR); let ph = 0, g = a;
    for (let i = 0; i < n; i++) { ph += (f * (1 + bend * Math.exp(-i / (0.012 * SR)))) / SR; b[i] += Math.sin(ph * TAU) * g * (i < na ? i / na : 1); g *= e; }
  });
  return b;
}
/** Resonators excited by any signal: rubbing, scraping and dragging. */
export function resonate(x, freqs, q = 30, tilt = 0.8) {
  const o = new Float32Array(x.length); freqs.forEach((f, k) => { const y = svf(x.slice(), 'bp', f, q), g = Math.pow(tilt, k) * Math.sqrt(q) * 0.35; for (let i = 0; i < o.length; i++) o[i] += y[i] * g; }); return o;
}
export function click(r, { f = 3000, tau = 0.002, q = 0.8, dur = 0.03 } = {}) { return bp(env(white(dur, r), dec(tau)), f, q); }
/** Low body hit: a sine that falls in pitch. */
export function thump(dur, f0, f1, { sweep = 0.03, tau = 0.09 } = {}) {
  return fade(env(osc(dur, (t) => f1 + (f0 - f1) * Math.exp(-t / sweep)), ad(0.001, tau)), 0, 0.01);
}
/** Plucked string (Karplus-Strong) with fractional tuning. */
export function pluck(dur, f, r, { bright = 0.5, sustain = 0.996, pos = 0.18 } = {}) {
  const per = SR / f - 0.5, n = Math.floor(per), fr = per - n, d = new Float32Array(n + 2), o = buf(dur); let p = 0, l = 0, ap = 0, apx = 0;
  const ex = new Float32Array(n); for (let i = 0, z = 0; i < n; i++) { z += (r.n() - z) * bright; ex[i] = z; }
  const ps = Math.max(1, Math.round(n * pos)); for (let i = 0; i < n; i++) d[i] = ex[i] - ex[(i + n - ps) % n] * 0.9;
  const c = (1 - fr) / (1 + fr), S = Math.pow(sustain, 220 / f);
  for (let i = 0; i < o.length; i++) {
    const y = d[p]; o[i] = y; const v = (y + l) * 0.5 * S; l = y; const a = c * v + apx - c * ap; apx = v; ap = a; d[p] = a; p = p + 1 >= n ? 0 : p + 1;
  }
  return fade(o, 0.0005, 0.02);
}

// ---------- scatter
/** Random events over time. rate may be f(t) in events per second. make(r, t) returns a buffer. */
export function scatter(dur, r, rate, make, { wrap = false, vol = () => 1 } = {}) {
  const b = buf(dur), f = fnOf(rate); let max = 0.01; for (let k = 0; k <= 40; k++) max = Math.max(max, f((k / 40) * dur));
  for (let t = -Math.log(1 - r.f()) / max; t < dur; t += -Math.log(1 - r.f()) / max) {
    if (r.f() * max > f(t)) continue; const g = make(r, t), v = vol(t);
    if (!wrap) add(b, g, t, v); else { const o = Math.round(t * SR); for (let i = 0; i < g.length; i++) b[(o + i) % b.length] += g[i] * v; }
  }
  return b;
}
/** Turn a buffer into a seamless loop by folding its tail over its head. */
export function loopify(x, xf = 0.5) {
  const m = Math.min(x.length >> 1, Math.round(xf * SR)), n = x.length - m, o = x.slice(0, n);
  for (let i = 0; i < m; i++) { const u = i / m; o[i] = x[i] * Math.sin((u * Math.PI) / 2) + x[n + i] * Math.cos((u * Math.PI) / 2); }
  return o;
}
export const loop2 = (st, xf) => [loopify(st[0], xf), loopify(st[1], xf)];

// ---------- space
/** Eight-line feedback delay reverb. Returns [L, R], longer than the input by tail seconds. */
export function verb(x, { size = 1, decay = 1.2, damp = 0.35, wet = 0.3, dry = 1, pre = 0.01, tail = decay * 1.1, low = 120 } = {}) {
  const n = x.length + Math.round(tail * SR), L = new Float32Array(n), R = new Float32Array(n);
  const T = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0683, 0.0797].map((v) => Math.round(v * size * SR));
  const D = T.map((v) => new Float32Array(v)), P = new Int32Array(8), Z = new Float32Array(8), G = T.map((v) => Math.pow(0.001, v / SR / decay));
  const o = new Float32Array(8), pn = Math.round(pre * SR), hc = (TAU * low) / SR; let hx = 0;
  for (let i = 0; i < n; i++) {
    const s0 = i >= pn && i - pn < x.length ? x[i - pn] : 0; hx += (s0 - hx) * hc; const s = s0 - hx; let sum = 0;
    for (let k = 0; k < 8; k++) { const v = D[k][P[k]]; Z[k] = v * (1 - damp) + Z[k] * damp; o[k] = Z[k] * G[k]; sum += o[k]; }
    sum *= 0.25;
    for (let k = 0; k < 8; k++) { D[k][P[k]] = o[k] - sum + (k & 1 ? -s : s) * 0.5; P[k] = P[k] + 1 === T[k] ? 0 : P[k] + 1; }
    const d = i < x.length ? x[i] * dry : 0; L[i] = d + (o[0] - o[2] + o[4] - o[6]) * wet; R[i] = d + (o[1] - o[3] + o[5] - o[7]) * wet;
  }
  const f = Math.round(0.03 * SR); for (let i = 0; i < f; i++) { L[n - 1 - i] *= i / f; R[n - 1 - i] *= i / f; }
  return [L, R];
}
export const mono = (s) => (Array.isArray(s) ? s[0].map((v, i) => (v + s[1][i]) * 0.5) : s);
export function room(x, o) { return mono(verb(x, o)); }
/** Place mono layers in stereo: [buffer, at, gain, pan]. */
export function stage(dur, list) {
  const L = buf(dur), R = buf(dur);
  for (const [s, at = 0, g = 1, pan = 0] of list) {
    const a = ((pan + 1) * Math.PI) / 4;
    if (Array.isArray(s)) { add(L, s[0], at, g); add(R, s[1], at, g); } else { add(L, s, at, g * Math.cos(a) * 1.3); add(R, s, at, g * Math.sin(a) * 1.3); }
  }
  return [L, R];
}

// ---------- level
/** Loudest 100 ms in dB after rough ear weighting. */
export function loudness(s) {
  const chans = Array.isArray(s) ? s : [s], w = Math.round(0.1 * SR); let best = 0;
  const y = chans.map((c) => { const h = hp(c.slice(), 90, 0.6); return peak(h, 3000, 0.7, 0.6); });
  const n = y[0].length, step = w >> 2; for (let a = 0; a < Math.max(1, n - step); a += step) { let e = 0; for (const c of y) for (let i = a, m = Math.min(n, a + w); i < m; i++) e += c[i] * c[i]; best = Math.max(best, e / w / chans.length); }
  return 10 * Math.log10(best + 1e-12);
}
/** Bring every sound to one reference level, with a soft ceiling. The mix then sets levels in dB. */
export function level(s, target = -17) {
  const g = Math.min(db(target - loudness(s)), 60), ch = Array.isArray(s) ? s : [s];
  for (const c of ch) { let m = 0; for (let i = 0; i < c.length; i++) m += c[i]; m /= c.length; for (let i = 0; i < c.length; i++) { const v = (c[i] - m) * g, a = Math.abs(v); c[i] = a < 0.6 ? v : Math.sign(v) * (0.6 + 0.37 * Math.tanh((a - 0.6) / 0.37)); } }
  return s;
}
