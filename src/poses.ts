// What people do with their bodies: gestures by name, for cutscenes, for modules/motion and for any game that wants them.
// Hands are in body space: x forward, y left, z up, in metres. t is in seconds.
import type { Pose } from './rig';
export const POSES: Record<string, (t: number) => Partial<Pose>> = {
  wave: (t) => ({ hr: [0.12, -0.42 + Math.sin(t * 9) * 0.12, 1.78], head: [0, -0.05] }),
  point: () => ({ hr: [0.62, -0.12, 1.4], lean: 0.06 }),
  cheer: (t) => ({ hr: [0.1, -0.3, 1.86 + Math.sin(t * 11) * 0.06], hl: [0.1, 0.3, 1.86 - Math.sin(t * 11) * 0.06], bob: Math.abs(Math.sin(t * 5.5)) * 0.06 }),
  handsup: () => ({ hr: [0.08, -0.36, 1.72], hl: [0.08, 0.36, 1.72], lean: -0.04 }),
  think: (t) => ({ hr: [0.2, -0.05, 1.46], hl: [0.22, -0.12, 1.12], head: [Math.sin(t * 0.8) * 0.12, 0.22] }),
  crossed: () => ({ hr: [0.24, 0.14, 1.2], hl: [0.26, -0.14, 1.24], lean: -0.03 }),
  kneel: () => ({ crouch: 1, head: [0, 0.35] }), sit: () => ({ sit: 1 }),
  work: (t) => ({ hr: [0.42, -0.1, 1 + Math.sin(t * 6) * 0.09], hl: [0.4, 0.12, 1], lean: 0.18, head: [0, 0.3] }),
  nod: (t) => ({ head: [0, 0.12 + Math.sin(t * 7) * 0.16] }), no: (t) => ({ head: [Math.sin(t * 7) * 0.35, 0.05] }), down: () => ({ fall: 1, fallDir: 1 }),
  // these came with modules/motion
  cower: (t) => ({ hr: [0.34, -0.12, 1.4 + Math.sin(t * 37) * 0.012], hl: [0.29, 0.12, 1.42 - Math.sin(t * 37) * 0.012], crouch: 0.55, lean: 0.3, tw: Math.sin(t * 41) * 0.025, head: [0, 0.35] }),
  clutch: (t) => ({ hr: [0.2, -0.04, 1.0], hl: [0.21, 0.1, 1.04], lean: 0.34 + Math.sin(t * 3) * 0.03, crouch: 0.22, head: [0.1, 0.3] }),
  shade: (t) => ({ hl: [0.25, 0.09, 1.7], lean: 0.12, head: [Math.sin(t * 1.1) * 0.35, 0] }),
  shrug: (t) => { const k = Math.min(1, Math.max(0, Math.sin(t * 2.2) * 1.6)); return { hr: [0.2, -0.44, 0.95 + k * 0.22], hl: [0.2, 0.44, 0.95 + k * 0.22], head: [0.2 * k, -0.05] }; },
  beckon: (t) => { const k = 0.5 + Math.sin(t * 7) * 0.5; return { hr: [0.5 - k * 0.24, -0.24, 1.26 + k * 0.24], head: [0, -0.05] }; },
  shush: () => ({ hr: [0.25, -0.02, 1.52], lean: 0.12, crouch: 0.12, head: [0, 0.06] }),
  talk: (t) => ({ hr: [0.34 + Math.sin(t * 3.1) * 0.07, -0.26 + Math.sin(t * 2.3) * 0.08, 1.16 + Math.sin(t * 4.7) * 0.09], head: [Math.sin(t * 1.3) * 0.12, Math.sin(t * 3.7) * 0.06] }),
  hips: () => ({ hr: [-0.02, -0.27, 0.99], hl: [-0.02, 0.27, 0.99], lean: -0.05 }),
  stretch: (t) => ({ hr: [-0.05, -0.2, 1.8 + Math.sin(t * 1.4) * 0.03], hl: [-0.05, 0.16, 1.84], lean: -0.16, head: [0, -0.2] }),
  scratch: (t) => ({ hr: [0.02, -0.16 + Math.sin(t * 13) * 0.02, 1.74], head: [0.12, 0.12] }),
};
