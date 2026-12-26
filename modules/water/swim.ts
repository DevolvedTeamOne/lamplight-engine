// How a body moves in water. No drawing, no sound, no map: the module says how deep it is and what stands in the way.
import { clamp, damp, hyp } from '../../src/util';

/** Up to here people walk, metres. */ export const WADE = 1.15;
/** So much water it takes to go under. */ export const DIVE = 1.6;
/** Seconds of air. */ export const LUNGS = 24;
export type Mode = 'none' | 'wade' | 'swim' | 'dive';
export type Splash = 'in' | 'out' | 'under' | 'up' | 'gasp' | 'stroke' | 'drown';
export interface Swimmer { mode: Mode; x: number; y: number; vx: number; vy: number; /** 1 full, 0 empty */ air: number; /** seconds without any */ dry: number; /** phase of the strokes */ ph: number; /** depth of the water here */ deep: number; /** 0 upright, 1 lying in the water */ lie: number; /** how far under, metres */ down: number }
export interface Pool { /** metres of water, 0 on land */ depth(x: number, y: number): number; /** pushes a body out of walls and things */ slide(x: number, y: number, r: number): { x: number; y: number; hit: boolean } }
export interface Wish { /** where to, 0 to 1 long */ x: number; y: number; down: boolean; fast: boolean }
export const swimmer = (): Swimmer => ({ mode: 'none', x: 0, y: 0, vx: 0, vy: 0, air: 1, dry: 0, ph: 0, deep: 0, lie: 0, down: 0 });
export function enter(s: Swimmer, x: number, y: number, vx: number, vy: number, deep: number) { Object.assign(s, { x, y, vx, vy, deep, mode: deep > WADE ? 'swim' : 'wade', air: 1, dry: 0, ph: 0, lie: 0, down: 0 }); }
/** One step. Tells what happened, for sounds and splashes. The mode is 'none' as soon as there is land underfoot. */
export function swim(s: Swimmer, w: Wish, p: Pool, gift: { swim: number; breath: number }, dt: number): Splash[] {
  const out: Splash[] = [], was = s.mode, l = hyp(w.x, w.y), k = l > 1 ? 1 / l : 1, wade = was === 'wade', dive = was === 'dive', knee = clamp(s.deep / WADE);
  // the deeper, the slower on foot; water carries on for a while after the last stroke
  const sp = wade ? (w.fast ? 4.2 : 2.6) * (1 - knee * 0.55) : (dive ? (w.fast ? 3.4 : 2.3) : w.fast ? 3.2 : 1.9) * gift.swim, hold = wade ? 9 - knee * 5 : 2.6;
  s.vx = damp(s.vx, w.x * k * sp, hold, dt); s.vy = damp(s.vy, w.y * k * sp, hold, dt);
  const n = Math.max(1, Math.ceil((hyp(s.vx, s.vy) * dt) / 0.2)); for (let i = 0; i < n; i++) { const q = p.slide(s.x + (s.vx * dt) / n, s.y + (s.vy * dt) / n, 0.3); if (q.hit) { s.vx = damp(s.vx, 0, 8, dt); s.vy = damp(s.vy, 0, 8, dt); } s.x = q.x; s.y = q.y; }
  const ph = s.ph, v = hyp(s.vx, s.vy); s.ph += v * dt * (wade ? 2.6 : 1.7) + (wade ? 0 : dt * 0.9); if (v > 0.5 && Math.floor(ph / Math.PI) !== Math.floor(s.ph / Math.PI)) out.push('stroke');
  s.deep = p.depth(s.x, s.y); if (s.deep <= 0) { s.mode = 'none'; s.lie = s.down = 0; out.push('out'); return out; }
  s.mode = s.deep < WADE - (wade ? 0 : 0.12) ? 'wade' : dive ? 'dive' : 'swim'; // a little play, so that nobody flickers between the two
  if (s.mode === 'swim' && w.down && s.deep > DIVE && s.air > 0.15) { s.mode = 'dive'; out.push('under'); }
  else if (s.mode === 'dive' && (!w.down || s.deep < DIVE - 0.2)) s.mode = 'swim';
  if (dive && s.mode !== 'dive') out.push(s.air < 0.35 ? 'gasp' : 'up');
  s.lie = damp(s.lie, s.mode === 'wade' ? 0 : s.mode === 'dive' ? 1 : clamp(0.35 + v * 0.5), 5, dt); s.down = damp(s.down, s.mode === 'dive' ? Math.min(1.2, s.deep - 0.4) : 0, 5, dt);
  if (s.mode === 'dive') { const had = s.air; s.air = Math.max(0, s.air - dt / (LUNGS * gift.breath * (w.fast && v > 1 ? 0.65 : 1))); if (!s.air) { if (had) out.push('drown'); s.dry += dt; } } else { s.air = Math.min(1, s.air + dt * 0.5); s.dry = 0; }
  return out;
}
/** Damage per second without air. It starts gently, so that a late turn for the surface still works. */
export const drowning = (s: Swimmer) => (s.air > 0 ? 0 : clamp(4 + s.dry * 3, 4, 26));
