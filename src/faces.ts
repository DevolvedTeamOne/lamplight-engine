// What a face shows: fear, pain, distrust, joy. A head is a handful of pixels in the game, so each of these is a few large blocks and nothing finer.
import type { Look } from './api';
import type { Parts } from './parts';
import type { Pose } from './rig';
import { col, mix3, type Frame } from './util';

/** the names `Pose.face.k` can have */ export const FACES = ['fear', 'pain', 'doubt', 'joy'];
const WHITE = [.95, .93, .88], DARK = [.13, .06, .07], TEETH = [.93, .9, .82], tones = new Map<string, number[][]>();
/** the skin a little lighter, for eyelids, and a line on it */ const flesh = (s: string) => { let v = tones.get(s); if (!v) { if (tones.size > 300) tones.clear(); tones.set(s, v = [mix3(col(s), [1, 1, 1], .1), mix3(col(s), [.08, .04, .05], .72)]); } return v; };
/** Draws it on the head H: at most four blocks, on top of the face that is there. Nothing under a mask */
export function mien(P: Parts, H: Frame, L: Look, face: Pose['face']) {
  if (!face || face.v < .35 || L.mask) return; const f = L.fig, w = f?.face || 1, gap = .05 * (f?.gap || 1) * (.6 + w * .4), x = .126;
  switch (face.k) {
    case 'fear': for (const q of [-1, 1]) P.box(H, x - .004, q * gap, .131, .02, .058, .066, WHITE, .1); P.box(H, x, 0, .034, .026, .062, .056 * face.v, DARK); break; // the pupils that are there stay in front
    case 'pain': { const [lid, line] = flesh(L.skin); for (const q of [-1, 1]) { P.box(H, x + .006, q * gap, .128, .024, .056, .05, lid); } P.box(H, x + .012, 0, .118, .022, .16, .014, line); P.box(H, x + .002, 0, .036, .026, .09, .03, TEETH, .05); break; }
    case 'doubt': { const [lid, line] = flesh(L.skin); for (const q of [-1, 1]) P.box(H, x + .006, q * gap, q > 0 ? .176 : .15, .026, .066, .02, line); P.box(H, x + .004, -gap, .132, .022, .05, .018, lid); P.box(H, x, .014, .036, .024, .05, .014, line); break; } // one brow up, the other eye narrow
    case 'joy': P.box(H, x + .002, 0, .036, .024, .09, .034, TEETH, .08); break;
  }
}
