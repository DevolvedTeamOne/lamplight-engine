import { Rng, hash, level, fade, db } from './dsp.js';
/** id -> { fn, bus, db, v, r, cap, loop, stereo, raw }. raw: the recipe has set its own level. See README for the fields. */
export const SOUNDS = new Map();
export function def(ids, meta, fn) {
  for (const id of [].concat(ids)) SOUNDS.set(id, { id, bus: 'sfx', db: 0, v: 3, r: 28, loop: false, ...meta, fn });
}
/** Render one variation. Always the same samples for the same id and variation. */
export function render(id, variant = 0) {
  const s = SOUNDS.get(id); if (!s) return null;
  const out = s.fn(new Rng(hash(id) % 1e6 + variant * 7919 + 1), variant, id), ch = Array.isArray(out) ? out : [out];
  if (!s.raw) level(ch.length === 1 ? ch[0] : ch, s.loop ? -23 : -17); const g = db(s.trim || 0);
  if (g !== 1) for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g;
  if (!s.loop) for (const c of ch) fade(c, s.soft || 0.0006, Math.min(0.02, c.length / 44100 / 4));
  return ch;
}
