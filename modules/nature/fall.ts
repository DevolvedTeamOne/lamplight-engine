// How a tree comes down. Only numbers here, so test.ts runs it under node.
/** metres up the trunk where it breaks and turns */ export const HINGE = 0.35;
/** one tree on its way down. th is the tilt, 0 upright, half a turn of a right angle flat */
export interface Fall { th: number; om: number; /** where it comes to rest */ rest: number; /** metres from the cut to the top */ len: number; done: boolean; t: number }
export const start = (len: number, rest = Math.PI / 2, push = 0.12): Fall => ({ th: 0.03, om: push, rest, len, done: false, t: 0 });
/** One step. Says how hard it lands when it does, 0 to 1, else 0. */
export function sink(f: Fall, dt: number): number {
  if (f.done) return 0; f.t += dt; const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (let i = 0; i < n; i++) { f.om += ((14.7 / f.len) * Math.sin(f.th) - f.om * 0.25) * h; f.th += f.om * h; if (f.th < f.rest) continue; const v = f.om; f.th = f.rest; if (v > 0.55 && f.rest > 1.4) { f.om = -v * 0.14; if (v > 0.9) return Math.min(1, (v * f.len) / 11); } else { f.om = 0; f.done = true; return f.rest < 1.4 ? Math.max(0.2, Math.min(1, (v * f.len) / 11)) : v > 0.9 ? Math.min(1, (v * f.len) / 11) : 0; } } return 0;
}
/** How far a tree can tip when something H metres high stands d metres away: over it, against it, or not in the way at all. */
export function lean(len: number, d: number, H: number) { if (d >= len) return Math.PI / 2; const top = Math.hypot(d, H - HINGE); return len > top ? Math.max(0.12, Math.atan2(d, H - HINGE)) : Math.max(0.12, Math.asin(Math.min(1, d / len))); }
/** how far across the line of the trunk a point is, and how far along it */
export const across = (x: number, y: number, a: number, px: number, py: number) => { const c = Math.cos(a), s = Math.sin(a), dx = px - x, dy = py - y; return { u: dx * c + dy * s, v: Math.abs(dy * c - dx * s) }; };
