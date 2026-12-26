// Can this one see that one through the air? Walls are world.ray, the air is here: smoke, fog, rain, snow and dust, which only modules/atmosphere computes.
import { clamp, hyp } from './util';

/** Smoke, fog or rain hides b from a. Ask it after world.ray, which is about as dear. Never under 1.5 m, false without modules/atmosphere */
export function veiled(g: any, x0: number, y0: number, x1: number, y1: number): boolean {
  if (g.atmos?.veils !== true) return false; const d = hyp(x1 - x0, y1 - y0); return d >= 1.5 && g.atmos.clear(x0, y0, x1, y1) <= clamp(.2 + d * .02);
}
/** Nothing stands between them, and nothing hangs between them */
export const sees = (g: any, x0: number, y0: number, x1: number, y1: number): boolean => g.world.ray(x0, y0, x1, y1) && !veiled(g, x0, y0, x1, y1);
