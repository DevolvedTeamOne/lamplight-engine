// What the rain falls on around the player: a tin roof to the left, the window behind, the pond. Looked at four times a second by the scene.
import { hyp } from '../../../src/util';
import { OUTSIDE } from '../../../src/damage';
type Any = any;
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** something the rain drums on: where, and how loud, 0 to 1 */ export interface Drum { x: number; y: number; k: number }
export interface Wet { /** the loop under a roof, '' under the sky */ roof: string; /** how loud it is under it: every floor between takes some */ over: number; tin: Drum | null; glass: Drum | null; /** share of water around, 0 to 1 */ water: number }

/** What a roof sounds like in the rain. A building says it with the tag 'roof:tin', 'roof:glass' or 'roof:soft'; without one, metal walls carry a tin roof */
export function roofOf(b: Any): 'tin' | 'glass' | 'soft' | '' { if (!b || b.roof === 'none') return ''; const t = b.tags?.find((q: string) => q.startsWith('roof:')); if (t) { const k = t.slice(5); return k === 'tin' || k === 'glass' ? k : 'soft'; } return OUTSIDE[b.ext] === 'metal' ? 'tin' : 'soft'; }

/** the nearest pane of glass within r metres that the ear is not cut off from by a wall */
export function pane(w: Any, x: number, y: number, r: number): { x: number; y: number; d: number } | null {
  if (!w?.edge) return null; const X = Math.floor(x), Y = Math.floor(y), R = Math.ceil(r); let best: { x: number; y: number; d: number } | null = null;
  for (let j = Y - R; j <= Y + R; j++) for (let i = X - R; i <= X + R; i++) for (const n of [true, false]) { if (w.edge(i, j, n ? 'n' : 'w') !== 2) continue; const a = i + (n ? 0.5 : 0), b = j + (n ? 0 : 0.5), d = hyp(a - x, b - y); if (d >= (best ? best.d : r)) continue; const k = 0.25 / Math.max(d, 0.3); if (w.ray && d > 0.3 && !w.ray(x, y, a + (x - a) * k, b + (y - b) * k)) continue; best = { x: a, y: b, d }; }
  return best;
}

/** c: what the scene knows of the place, see Scene.c */
export function wetOn(g: Any, c: Any): Wet {
  const w = g.world, p = g.player, x = p.x, y = p.y, out: Wet = { roof: '', over: 1, tin: null, glass: null, water: clamp(c.water * 2.5) }, near = (a: number, b: number, k: number, full: number, r: number) => { const d = hyp(a - x, b - y); if (d < r) { const q = k * (1 - d / r) / (1 + (d / full) ** 2); if (!out.tin || q > out.tin.k) out.tin = { x: a, y: b, k: q }; } };
  const v = c.vehicle, home = c.indoor ? w.building?.(x, y) : null; if (c.level < 0) return { ...out, water: 0 };
  if (v?.closed) { out.roof = 'rain.tin'; out.glass = { x, y, k: 0.7 }; return out; }
  if (c.indoor) { const over = home ? Math.max(0, Math.round((home.H || 3) / 3) - 1 - (c.level || 0)) : 0, k = roofOf(home); out.over = Math.pow(0.55, over); out.roof = k === 'tin' ? 'rain.tin' : k === 'glass' ? 'rain.glass' : 'rain.roof'; if (k !== 'glass') { const q = pane(w, x, y, 7); if (q) out.glass = { x: q.x, y: q.y, k: 1 / (1 + (q.d / 2.2) ** 2) }; } }
  // sheds and parked cars close by, each from its own side
  if (w.buildings?.values && !c.level) for (const b of w.buildings.values()) { if (b === home || x < b.x - 20 || y < b.y - 20 || x > b.x + b.w + 20 || y > b.y + b.h + 20) continue; const k = roofOf(b); if (k !== 'tin' && k !== 'glass') continue; const a = clamp(x, b.x, b.x + b.w), q = clamp(y, b.y, b.y + b.h); if (k === 'tin') near(a, q, 1, 6, 20); else { const d = hyp(a - x, q - y), s = 0.9 * (1 - d / 14) / (1 + (d / 4) ** 2); if (d < 14 && (!out.glass || s > out.glass.k)) out.glass = { x: a, y: q, k: s }; } }
  if (!c.level && g.veh?.fleet) for (const q of g.veh.fleet()) if (q !== v && hyp(q.x - x, q.y - y) < 9 && g.veh.VEHICLES?.[q.model]?.kind !== 'bicycle') near(q.x, q.y, 0.55, 3, 9);
  return out;
}
