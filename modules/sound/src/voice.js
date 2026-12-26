// Throat model: a glottal pulse through moving vocal tract resonances.
// Used for the dead, people, and every animal with a larynx.
import { SR, buf, svf, wander, clamp, white, bp, env } from './dsp.js';
const fn = (v) => (typeof v === 'function' ? v : () => v);

// First four resonances of an adult throat for each vowel, in Hz.
export const VOWEL = {
  a: [730, 1090, 2440, 3400], o: [480, 850, 2410, 3300], u: [320, 800, 2240, 3200], e: [530, 1840, 2480, 3500],
  i: [290, 2250, 3010, 3700], uh: [600, 1170, 2390, 3400], er: [490, 1350, 1690, 3300], ae: [660, 1720, 2410, 3500], m: [260, 950, 2100, 3100],
};
/** Path through vowels: [[time, 'a'], [time, 'o']]. scale > 1 is a smaller throat. */
export function mouth(path, scale = 1) {
  const P = path.map(([t, v]) => [t, Array.isArray(v) ? v : VOWEL[v]]), n = P[0][1].length;
  return Array.from({ length: n }, (_, k) => (t) => {
    if (t <= P[0][0]) return P[0][1][k] * scale;
    for (let i = 1; i < P.length; i++) if (t < P[i][0]) { const u = (t - P[i - 1][0]) / (P[i][0] - P[i - 1][0]), s = u * u * (3 - 2 * u); return (P[i - 1][1][k] * (1 - s) + P[i][1][k] * s) * scale; }
    return P[P.length - 1][1][k] * scale;
  });
}
/**
 * f0      pitch in Hz, number or f(t)
 * amp     loudness envelope f(t)
 * tract   array of resonance functions from mouth()
 * jitter  cycle to cycle pitch roughness; shimmer the same for level
 * sub     period doubling, 0..1: the sound of a torn throat
 * growl   [rate Hz, depth] slow flutter of the false folds
 * breath  air noise, 0..1;  open 0.3 (pressed) to 0.8 (breathy)
 */
export function voice(dur, r, { f0 = 100, amp = () => 1, tract, jitter = 0.01, shimmer = 0.05, sub = 0, growl = [0, 0], breath = 0.1, open = 0.6, bw = 1, gains = [1, 0.6, 0.32, 0.18, 0.1] }) {
  const n = buf(dur).length, src = new Float32Array(n), F = fn(f0), drift = wander(r, 6, dur + 1), B = fn(breath), S = fn(sub);
  let p = 0, per = 1, a = 1, odd = 0, last = 0, gp = 0, gj = 1;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = clamp(F(t) * (1 + drift(t) * jitter * 0.8) * per, 8, 9000);
    p += f / SR;
    if (p >= 1) { p -= 1; odd ^= 1; per = 1 + r.n() * jitter; a = (1 + r.n() * shimmer) * (odd ? 1 - 0.75 * S(t) : 1); if (S(t) > 0) per *= odd ? 1 + 0.06 * S(t) : 1 - 0.06 * S(t); }
    const o1 = open * 0.62, g = p < o1 ? 0.5 - 0.5 * Math.cos((Math.PI * p) / o1) : p < open ? Math.cos(((p - o1) / (open - o1)) * Math.PI * 0.5) : 0;
    const flow = g * a, d = (flow - last) * (SR / f) * 0.12; last = flow;
    let v = d + r.n() * B(t) * (0.35 + 0.65 * g) * 0.55;
    if (growl[1]) { gp += (growl[0] * gj) / SR; if (gp >= 1) { gp -= 1; gj = 1 + r.n() * 0.35; } const w = 0.5 + 0.5 * Math.cos(gp * Math.PI * 2); v *= 1 - growl[1] * w * w; }
    src[i] = v * amp(t);
  }
  const out = new Float32Array(n);
  tract.forEach((f, k) => {
    const c = f(0), y = svf(src.slice(), 'bp', f, clamp(c / ((55 + c * 0.055) * bw), 1.5, 18)), g = (gains[k] ?? 0.08) * (k & 1 ? -1 : 1);
    for (let i = 0; i < n; i++) out[i] += y[i] * g;
  });
  for (let i = 0; i < n; i++) out[i] += src[i] * 0.05;
  return out;
}
/** Noise shaped by the same tract: gasps, hisses, rasps. */
export function breathe(dur, r, { amp, tract, bw = 2, gains = [0.5, 0.8, 0.7, 0.5] }) {
  const src = env(white(dur, r), amp), out = new Float32Array(src.length);
  tract.forEach((f, k) => { const c = f(0), y = bp(src.slice(), f, clamp(c / ((80 + c * 0.08) * bw), 1, 12)); for (let i = 0; i < out.length; i++) out[i] += y[i] * (gains[k] ?? 0.3); });
  return out;
}
