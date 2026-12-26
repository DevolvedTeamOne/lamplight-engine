// Sounds made in code, in numbers: what cannot be judged by ear can still be compared with its neighbours.
//   node modules/sound/tools/measure.mjs loose. hit.metal glass      every sound whose name starts like one of these
// peak: 1 is the most there is. hot: thousandths of it squashed at the ceiling. mix: loudness with the level it is played at, in dB. long: until it has sunk by 40 dB.
// low: share of the energy below 120 Hz. centre: the middle of the spectrum. ends: what is left at the end in dB, or for a loop the step at the seam against the largest step elsewhere.
// near: the sound of this list that is most like it, 0 is the same. own: how far its variations are from each other.
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import fs from 'fs';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src'), load = (f) => import(pathToFileURL(path.join(src, f)).href);
const { SOUNDS, render } = await load('registry.js'), { loudness } = await load('dsp.js'); for (const f of fs.readdirSync(path.join(src, 'recipes'))) await load('recipes/' + f);
const N = 4096, SR = 44100;
function fft(re, im) { for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= N; l <<= 1) for (let i = 0; i < N; i += l) for (let k = 0; k < l / 2; k++) { const a = (-2 * Math.PI * k) / l, c = Math.cos(a), s = Math.sin(a), p = i + k, q = p + l / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } }
function power(x) { const P = new Float64Array(N / 2); for (let a = 0; a < Math.max(1, x.length - N / 2); a += N / 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[a + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); fft(re, im); for (let i = 0; i < N / 2; i++) P[i] += re[i] ** 2 + im[i] ** 2; } return P; }
export function measure(id, v = 0) {
  const t0 = performance.now(), ch = render(id, v), ms = performance.now() - t0, s = SOUNDS.get(id), x = ch.length > 1 ? ch[0].map((q, i) => (q + ch[1][i]) / 2) : ch[0], P = power(x); let all = 0, low = 0, mid = 0, peak = 0, hot = 0, step = 0; const band = new Float64Array(22);
  P.forEach((p, i) => { const f = (i * SR) / N; if (f < 20) return; all += p; if (f < 120) low += p; mid += p * f; band[Math.min(21, Math.floor(Math.log2(f / 20) * 2.2))] += p; }); for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); peak = Math.max(peak, a); if (a > 0.9) hot++; if (i) step = Math.max(step, Math.abs(x[i] - x[i - 1])); }
  const w = 882, env = []; for (let a = 0; a < x.length; a += w) { let e = 0; for (let i = a; i < Math.min(x.length, a + w); i++) e += x[i] ** 2; env.push(10 * Math.log10(e / w + 1e-12)); } const top = Math.max(...env); let last = env.length; while (last > 1 && env[last - 1] < top - 40) last--;
  // what it is compared by: the shape of the spectrum, and how loudness runs over the first second
  const print = [...band].map((b) => Math.max(-40, 10 * Math.log10(b / all + 1e-9))); for (let i = 0; i < 24; i++) print.push(Math.max(-40, (env[Math.floor(i * i / 11)] ?? -99) - top));
  return { id, peak, hot: (hot / x.length) * 1000, mix: loudness(ch) + s.db, secs: x.length / SR, long: (last * w) / SR, low: low / all, centre: mid / all, ends: s.loop ? Math.abs(x[0] - x[x.length - 1]) / step : env[env.length - 1] - top, ms, print, loop: s.loop };
}
const like = (a, b) => Math.sqrt(a.print.reduce((s, q, i) => s + (q - b.print[i]) ** 2, 0) / a.print.length);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const want = process.argv.slice(2), ids = [...SOUNDS.keys()].filter((k) => !want.length || want.some((w) => k.startsWith(w))), L = ids.map((id) => { const all = Array.from({ length: SOUNDS.get(id).v }, (_, v) => measure(id, v)), o = { ...all[0], own: Infinity }; for (const m of all) { for (const k of ['peak', 'hot', 'ms']) o[k] = Math.max(o[k], m[k]); for (const n of all) if (n !== m) o.own = Math.min(o.own, like(m, n)); } return o; });
  console.log(['name'.padEnd(22), 'peak', ' hot', '  mix', 'secs', 'long', ' low', 'centre', ' ends', '  ms', ' own', 'near'].join('  '));
  for (const m of L) { const near = L.filter((q) => q !== m && q.loop === m.loop).map((q) => [like(m, q), q.id]).sort((a, b) => a[0] - b[0])[0]; console.log([m.id.padEnd(22), m.peak.toFixed(2), m.hot.toFixed(1).padStart(4), m.mix.toFixed(1).padStart(5), m.secs.toFixed(1).padStart(4), m.long.toFixed(1).padStart(4), (m.low * 100).toFixed(0).padStart(3) + '%', m.centre.toFixed(0).padStart(6), m.ends.toFixed(m.loop ? 2 : 0).padStart(5), m.ms.toFixed(0).padStart(4), isFinite(m.own) ? m.own.toFixed(1).padStart(4) : '   -', near ? near[0].toFixed(1) + ' ' + near[1] : ''].join('  ')); }
}
