// What floats and who swims, built from the engine's parts. Height 0 is the still water: the ground hides whatever is below it.
import type { Frame, Look, Parts } from '../../src/api';
import { human, type Pose } from '../../src/rig';
import { T } from '../../src/tex';
import { clamp, mul, rx, ry, rz, tr, yawFrame } from '../../src/util';
import type { Ride } from './boat';
import { WADE, type Swimmer } from './swim';
import type { Boat, BoatDef } from './types';

const DARK = '#2b2d36', STEEL = '#8d969c', WOOD = '#8a6642', GLASS = '#9fc0cc';
/** where the guests sit: ahead, to the left. The helm comes first */
export const seatsOf = (d: BoatDef): [number, number][] => d.style === 'oars' ? [[-0.1, 0], [-1.05, 0], [0.95, 0]] : d.style === 'motor' ? [[-0.2, -0.4], [-0.2, 0.42], [-1.15, -0.45], [-1.15, 0.45]] : [[1.1, 0], [-1.6, 0.95], [-1.6, -0.95], [-2.6, 0.95], [-2.6, -0.95], [-0.5, 1.1], [-0.5, -1.1], [-3.3, 0]];

/** crew: the player first, then whoever came along. on: the lamps are lit */
export function drawBoat(P: Parts, b: Boat, d: BoatDef, s: Ride, crew: (Look | null)[], on: boolean) {
  const [hull, trim] = d.cols[b.col % d.cols.length], L = d.L, W = d.W, F = mul(yawFrame(b.x, b.y, clamp(s.z, -0.16, 2), b.a), mul(ry(-s.pitch), rx(s.roll))), seats = seatsOf(d);
  const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, em = 0, layer = 1) => P.box(F, x, y, z + sz / 2, sx, sy, sz, c, em, layer);
  const h = d.style === 'cabin' ? 0.85 : d.style === 'motor' ? 0.5 : 0.38, low = d.style === 'cabin' ? -0.6 : -0.3, wall = 0.09, wood = d.style === 'oars' ? T.planks : 1;
  // the hull: a floor, two sides, a stern, and a bow that steps in
  const mid = L * 0.62, x0 = -L * 0.5, deck = d.style === 'cabin' ? 0.46 : 0.2; box(x0 + mid / 2, 0, low, mid, W * 0.94, deck - low, hull, 0, wood); box(x0 + mid / 2, 0, deck, mid * 0.97, W * 0.84, 0.02, d.style === 'oars' ? '#6d5038' : '#a89a80', 0, T.planks);
  for (const q of [-1, 1]) { box(x0 + mid / 2, q * W * 0.47, low, mid, wall, h - low, hull, 0, wood); box(x0 + mid / 2, q * W * 0.475, h, mid, wall * 1.7, 0.06, trim); }
  box(x0 + 0.05, 0, low, 0.1, W * 0.94, h - low - (d.style === 'motor' ? 0.12 : 0), hull, 0, wood);
  for (let i = 0, n = 7; i < n; i++) { const k = (i + 0.5) / n, w = W * 0.98 * Math.sqrt(1 - k * k * 0.96), l = (L * 0.38) / n, x = x0 + mid + l * (i + 0.5), up = k * 0.16 * (h + 0.4), keel = low + k * k * 0.5; box(x, 0, keel, l * 1.02, w * 0.95, h - keel + up - 0.02, hull, 0, wood); box(x, 0, h + up - 0.02, l * 1.02, w + 0.03, 0.06, trim); } // the foredeck
  box(L * 0.5 - L * 0.125, 0, h + 0.16 * (h + 0.4), 0.1, 0.1, 0.09, STEEL);
  if (d.style === 'oars') {
    for (const x of [0.95, -0.1, -1.05]) box(x, 0, 0.27, 0.26, W * 0.88, 0.05, trim, 0, T.planks);
    // blades in the water for the pull, above it on the way back
    const t = s.ph, along = Math.cos(t) * 0.5, lift = Math.max(0, -Math.sin(t)) * 0.3, idle = s.gas < 0.05 && Math.abs(s.yaw) < 0.1; for (const q of [-1, 1]) { const pin = [-0.3, q * W * 0.5, h + 0.1], far = idle ? [-1.35, q * (W * 0.5 + 0.25), h + 0.06] : [-0.3 + along * 1.5, q * (W * 0.5 + 1.25), -0.12 + lift], inn = idle ? [0.35, q * (W * 0.5 - 0.1), h + 0.13] : [-0.3 - along * 0.55, q * 0.18, h + 0.26 - lift * 0.3]; P.limb(F, inn, far, 0.045, 0.045, WOOD); P.limb(F, [far[0] + (pin[0] - far[0]) * 0.3, far[1] + (pin[1] - far[1]) * 0.3, far[2] + (pin[2] - far[2]) * 0.3], far, 0.05, 0.17, trim); P.box(F, pin[0], pin[1], pin[2] - 0.03, 0.07, 0.06, 0.1, STEEL); }
  } else if (d.style === 'motor') {
    box(-1.15, 0, deck, 0.5, W * 0.72, 0.3, trim); box(-0.2, -0.42, deck, 0.46, 0.5, 0.3, trim); box(-0.2, 0.42, deck, 0.46, 0.5, 0.3, trim); box(0.62, 0, deck, 0.42, W * 0.8, 0.5, hull); P.limb(F, [0.62, -W * 0.38, 0.72], [0.62, W * 0.38, 0.72], 0.05, 0.05, DARK); for (let i = -2; i < 3; i++) box(0.8, i * 0.32, 0.68, 0.04, 0.31, 0.32, GLASS, 0.05);
    P.cyl(mul(F, mul(tr(0.4, -0.42, 0.72), ry(1.1))), 0, 0, 0, 0.36, 0.04, DARK);
    const M = mul(F, mul(tr(x0 - 0.12, 0, 0.36), rz(-s.steer * 0.45))); P.box(M, -0.05, 0, 0.26, 0.44, 0.34, 0.42, DARK); P.box(M, -0.05, 0, 0.5, 0.36, 0.28, 0.06, trim); P.box(M, -0.04, 0, -0.35, 0.14, 0.12, 0.8, DARK);
  } else {
    box(1.1, 0, deck, 1.9, W * 0.6, 1.35, trim); box(1.1, 0, deck + 1.35, 1.8, W * 0.57, 0.62, GLASS, on ? 0.25 : 0.04); for (const q of [-1, 1]) for (const x of [0.2, 1.1, 2.0]) box(x, q * W * 0.285, deck + 1.35, 0.1, 0.08, 0.62, trim); box(1.05, 0, deck + 1.97, 2.2, W * 0.7, 0.1, hull);
    box(-0.45, 0, deck, 0.55, 0.55, 1.5, DARK); box(-0.45, 0, deck + 1.15, 0.6, 0.6, 0.16, trim); P.limb(F, [1.6, 0, deck + 2], [1.6, 0, deck + 3.3], 0.06, 0.06, STEEL); for (const q of [-1, 1]) { box(-2.3, q * W * 0.36, deck, 2.2, 0.36, 0.34, trim, 0, T.planks); for (let i = -2; i < 3; i++) P.cyl(mul(F, mul(tr(i * 1.05 - 0.9, q * W * 0.54, 0.35), rx(Math.PI / 2))), 0, 0, 0, 0.44, 0.16, DARK); }
  }
  if (on && d.style !== 'oars') { const z = d.style === 'cabin' ? deck + 3.32 : h + 0.22; box(d.style === 'cabin' ? 1.6 : L * 0.36, 0, z, 0.12, 0.12, 0.12, '#fff0c8', 1); box(L * 0.2, -W * 0.5, h + 0.06, 0.09, 0.06, 0.08, '#ff5a4a', 1); box(L * 0.2, W * 0.5, h + 0.06, 0.09, 0.06, 0.08, '#58e08a', 1); }
  crew.forEach((look, i) => { if (!look || !seats[i]) return; const [x, y] = seats[i]; if (d.style === 'cabin') { if (i) human(P, mul(F, tr(x, y, deck - 0.1)), look, { sit: 1 }); else P.box(F, x, y, deck + 1.62, 0.26, 0.26, 0.3, look.skin); return; }
    if (d.style === 'oars' && !i) { const k = Math.cos(s.ph), pull = s.gas > 0.05 || Math.abs(s.yaw) > 0.1; human(P, mul(F, mul(tr(x, y, -0.18), rz(Math.PI))), look, { sit: 1, lean: pull ? k * 0.32 : 0, hr: [0.36 + (pull ? k * 0.12 : 0), -0.16, 0.82], hl: [0.36 + (pull ? k * 0.12 : 0), 0.16, 0.82] }); return; }
    human(P, mul(F, tr(x, y, deck - 0.36)), look, i ? { sit: 1 } : { sit: 1, hr: [0.46, -0.14, 0.95], hl: [0.46, 0.14, 0.95] }); });
}

/** Somebody in the water: walking up to the chest, swimming, or a shape below the surface. z is the wave there. */
export function drawSwimmer(P: Parts, s: Swimmer, a: number, look: Look, z: number, t: number, limp = false) {
  const v = Math.hypot(s.vx, s.vy);
  if (s.mode === 'dive' && s.down > 0.45) { // only a dim shape shows from above
    const F = yawFrame(s.x, s.y, 0.012, a), k = Math.sin(s.ph * 2), c = '#16323c'; P.shadow = 0; P.dissolve = clamp(0.3 + s.down * 0.22); P.box(F, 0, 0, 0, 0.75, 0.4, 0.004, c); P.box(F, 0.52, 0, 0, 0.24, 0.22, 0.004, c); P.box(F, 0.35 - k * 0.2, 0.4, 0, 0.5, 0.12, 0.004, c); P.box(F, 0.35 - k * 0.2, -0.4, 0, 0.5, 0.12, 0.004, c); P.box(F, -0.68, 0.1 + k * 0.06, 0, 0.7, 0.13, 0.004, c); P.box(F, -0.68, -0.1 - k * 0.06, 0, 0.7, 0.13, 0.004, c); P.reset(); return; }
  const o: Pose = { ph: s.ph * (s.mode === 'wade' ? 1 : 2), amp: s.mode === 'wade' ? clamp(v / 1.6) * 0.7 : 0.3 }; let F: Frame;
  if (s.mode === 'wade' && s.lie < 0.15) { o.lean = 0.1; F = yawFrame(s.x, s.y, z - Math.min(s.deep, WADE), a); }
  else { const fast = v > 2.2, tip = limp ? 1.5 : 0.25 + s.lie * 1.05, q = s.ph; F = mul(yawFrame(s.x, s.y, Math.max(z, -0.06) + 0.12 - s.lie * 0.04 - s.down + Math.sin(t * 1.7) * 0.03, a), mul(ry(tip), tr(0, 0, -1.28))); o.head = [0, limp ? 0 : -0.75 * s.lie - 0.1];
    if (limp) { o.hr = [0.1, -0.5, 1.6]; o.hl = [0.1, 0.5, 1.6]; o.amp = 0; } else if (fast) { const arm = (f: number, y: number) => [Math.sin(f) * 0.42, y, 1.42 + Math.cos(f) * 0.52]; o.hr = arm(q, -0.27); o.hl = arm(q + Math.PI, 0.27); o.tw = Math.sin(q) * 0.25; } else { const k = 0.5 + 0.5 * Math.cos(q * 1.4); o.hr = [0.16, -0.18 - (1 - k) * 0.38, 1.35 + k * 0.45]; o.hl = [0.16, 0.18 + (1 - k) * 0.38, 1.35 + k * 0.45]; } }
  human(P, F, look, o);
}
