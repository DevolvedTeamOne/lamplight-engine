// What modules/reactions adds: current that jumps.
import { def } from '../registry.js';
import { bp, buf, add, click, env, hp, layers, ad, osc, scatter, white } from '../dsp.js';
import { sub } from '../kit.js';
const arc = (r) => { const d = r.g(0.22, 0.42), o = buf(d + 0.2), hum = env(osc(d, () => 100 + r.r(-1, 1), 'saw'), ad(0.004, d * 0.4)); add(o, hp(hum, 700), 0, 0.5); add(o, scatter(d, r, (t) => 260 * Math.exp(-t / (d * 0.5)) + 20, (q) => click(q, { f: q.g(1800, 7500), tau: 0.0012 }), { vol: () => r.r(0.2, 1) }), 0, 1); return o; };
def('react.arc', { bus: 'sfx', db: -8, v: 5, r: 22 }, (r) => layers(0.7, [[arc(r), 0, 1], [bp(env(white(0.08, r), ad(0.001, 0.02)), 3200, 0.8), 0, 1.4], [sub(0.25, 120, 60, 0.05), 0, 0.5]]));
