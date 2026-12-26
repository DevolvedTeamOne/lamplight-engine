// Going after somebody by what they left behind. Pure: it only reads the records.
import type { Trails } from './trails';

/** somebody who searches: where they are, where they go, and until when */
export interface Seeker { x: number; y: number; hx?: number; hy?: number; mT?: number; [k: string]: any }
/** metres at which a print is seen by day, and at which a nose finds the scent */ export const SEES = 2.6, SMELLS = 5;
/** steps that may be missing before the trail is lost, and steps ahead that somebody goes at a time */ export const GAP = 3, AHEAD = 6;
/** seconds after which anybody gives up */ export const LONG = 60;

/** Finds the player's newest trail beside `o` and sends them along it, the way it was walked. False: nothing here, or it ends here */
export function lead(t: Trails, o: Seeker, lv: number, now: number, sense: 'eyes' | 'nose' = 'eyes', dark = 0): boolean {
  if (now - (o.trailT ?? -99) > 25) o.trail0 = now; if (now - o.trail0 > LONG) { return false; } // a new search, or one that has gone on long enough
  const nose = sense === 'nose', good = nose ? (i: number) => t.smell(i) > 0 : (i: number) => t.left(i) > 0.12 && t.crowd(i) === 0, i = t.newest(o.x, o.y, nose ? SMELLS : SEES * (1 - 0.45 * dark), lv, good); if (i < 0) return false;
  let best = i, at = i, gap = 0; for (let n = 0; n < AHEAD + GAP; n++) { const q = t.after(at); if (q < 0) break; at = q; if (good(q)) { best = q; gap = 0; if (n >= AHEAD - 1) break; } else if (++gap > GAP) break; }
  if (best === i && Math.hypot(t.x[i] - o.x, t.y[i] - o.y) < 1.25) return false; o.hx = t.x[best]; o.hy = t.y[best]; o.trailT = now; o.mT = Math.max(o.mT ?? 0, Math.min(now + 9, o.trail0 + LONG)); return true;
}
/** the scent of the player, 0 to 1. Nothing where the trail ends and the player is not at the end of it: at the edge of the water, for example */
export function scent(t: Trails, x: number, y: number, lv: number, p: { x: number; y: number }): number {
  let i = -1, d = (SMELLS + 1) ** 2; t.each(x - SMELLS - 1, y - SMELLS - 1, x + SMELLS + 1, y + SMELLS + 1, lv, (j) => { const q = (t.x[j] - x) ** 2 + (t.y[j] - y) ** 2; if (q < d && t.smell(j) > 0) { d = q; i = j; } }); if (i < 0) return 0; let at = i, n = 0; while (n < GAP) { const q = t.after(at); if (q < 0) break; at = q; n++; } return n >= GAP || Math.hypot(t.x[at] - p.x, t.y[at] - p.y) < 6 ? t.smell(i) : 0;
}
