// What the stuff on the ground does to whoever stands in it: wet, cold, oily, on fire, shocked, sliding. The numbers only, so it runs under node.
import type { Book, Cell } from './sim';

/** How somebody is right now, everything from 0 to 1, but burn in seconds. */
export interface Coat { wet: number; cold: number; oil: number; /** seconds they still burn, for those the engine has no fire for */ burn: number; /** seconds until the next shock can come */ zap: number; slip: number }
export const coat = (): Coat => ({ wet: 0, cold: 0, oil: 0, burn: 0, zap: 0, slip: 0 });
/** What there is around one body in a tick. */
export interface Around { cell?: Cell; /** metres of water */ depth: number; /** 0 to 1, how live the place is */ live: number; rain: number; cold: number; /** near something that burns */ warm: boolean; indoor: boolean; /** they burn right now, by the engine's fire or by ours */ burning: boolean; /** flames where they stand */ flames: boolean }
export interface Felt { /** seconds of burning to add, or to take off */ burn: number; /** damage of a shock, 0 for none */ shock: number; /** a second in acid */ acid: number; /** freezes stiff */ freeze: boolean; chill: boolean; hiss: boolean }
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** One tick for one body. Changes the coat and says what has to happen to them. */
export function feel(c: Coat, a: Around, B: Book, dt: number, rnd: () => number = Math.random): Felt {
  const f: Felt = { burn: 0, shock: 0, acid: 0, freeze: false, chill: false, hiss: false }, n = a.cell?.n; let wets = 0, oils = 0, eats = 0, freezes = 0; c.slip = 0;
  if (n) for (let s = 0; s < n.length; s++) { if (n[s] < 0.02) continue; const S = B.list[s], k = Math.min(1, n[s] / S.film), has = (t: string) => S.tags.includes(t); if (has('wets')) wets = Math.max(wets, S.phase === 'gas' ? k * 0.4 : k); if (has('coats')) oils = Math.max(oils, k); if (has('eats')) eats = Math.max(eats, k); if (has('freezes')) freezes = Math.max(freezes, k); if (S.slip && k > 0.2) c.slip = Math.max(c.slip, S.slip * Math.min(1, k * 1.6)); }
  // wet to the knees from a puddle, all over from deep water
  if (a.depth > 0.05) c.wet = Math.max(c.wet, Math.min(1, c.wet + dt * 3 * clamp(a.depth)), Math.min(1, a.depth * 0.8)); else if (wets && c.wet < 0.45) c.wet = Math.min(0.45, c.wet + wets * dt * 0.5); if (!a.indoor && a.rain > 0.1) c.wet = Math.min(1, c.wet + a.rain * dt * 0.035); else if (!wets && a.depth <= 0.05) c.wet = Math.max(0, c.wet - dt * (a.warm ? 0.09 : a.indoor ? 0.014 : 0.009));
  if (oils) c.oil = Math.min(1, c.oil + oils * dt * 0.35); else c.oil = Math.max(0, c.oil - dt * (a.depth > 0.3 ? 0.2 : 0.006));
  // fire: wet clothes put it out and dry over it, oily ones feed it
  if (a.burning) {
    if (c.wet > 0.02) { f.burn -= dt * (1 + c.wet * 14); c.wet = Math.max(0, c.wet - dt * 0.7); f.hiss = true; } if (a.depth > 0.4) f.burn = -99; else if (c.oil > 0.03 && c.wet < 0.3) { f.burn += dt * 1.05; c.oil = Math.max(0, c.oil - dt * 0.09); }
  } else if (a.flames && c.wet < 0.35) f.burn += 2 + c.oil * 5; else if (a.flames) { c.wet = Math.max(0, c.wet - dt * 0.6); f.hiss = rnd() < 0.2; }
  // cold: only the wet freeze, unless they stand in something that freezes
  const chill = freezes ? 0.8 * freezes : a.cold > 0.45 && !a.indoor && c.wet > 0.3 ? (a.cold - 0.3) * c.wet * 0.09 : 0; if (a.burning || a.warm) c.cold = Math.max(0, c.cold - dt * 0.35); else if (chill) c.cold = Math.min(1, c.cold + chill * dt); else c.cold = Math.max(0, c.cold - dt * 0.05);
  f.chill = c.cold > 0.4; if (freezes && c.wet > 0.4 && c.cold > 0.35) { f.freeze = true; c.wet = Math.max(0, c.wet - 0.3); }
  if (eats) f.acid = eats * dt; c.zap = Math.max(0, c.zap - dt); if (a.live > 0 && !c.zap) { c.zap = 0.5 + rnd() * 0.4; f.shock = a.live * (0.55 + 0.45 * Math.max(c.wet, clamp(a.depth * 2))); }
  return f;
}
/** Something is thrown or sprayed over somebody. */
export function splash(c: Coat, tags: string[], litres: number) { const k = clamp(litres * 0.35); if (tags.includes('wets') || tags.includes('douses')) { c.wet = Math.min(1, c.wet + k); c.oil = Math.max(0, c.oil - k * 0.4); } if (tags.includes('coats')) c.oil = Math.min(1, c.oil + k); if (tags.includes('freezes')) c.cold = Math.min(1, c.cold + k); }
/** The speed of somebody on slippery ground: mostly the old one. */
export const slide = (was: number, now: number, slip: number, dt: number) => was + (now - was) * Math.min(1, (1 - slip) + dt * 0.9);
