// How four legs (or two) carry a body. A foot on the ground goes back exactly as fast as the body goes forward, so it stands still. Needs no browser.
/** when each foot comes down, as a share of a stride: left front, right front, left back, right back */
const OFF = [[.75, .25, 0, .5], [0, .5, .5, 0], [.55, .43, 0, .9]], DUTY = [.62, .46, .27], G = 9.8;
export const NAMES = ['walk', 'trot', 'gallop'];
export interface Gait { /** 0 to 1, one whole stride */ ph: number; /** metres of one stride */ len: number; /** share of a stride a foot is on the ground */ duty: number; /** 0 walk, 1 trot, 2 gallop */ way: number; off: number[]; /** the smoothed speed in metres a second */ v: number; /** 0 stands, 1 goes */ go: number }
export const gait = (ph = 0): Gait => ({ ph, len: 1, duty: .62, way: 0, off: OFF[0].slice(), v: 0, go: 0 });
/** walk, trot or gallop for legs of h metres at v metres a second. It takes a bit more to change than to stay */
export function wayOf(v: number, h: number, was: number) { const f = v * v / (G * h); return was === 2 ? (f < 1.9 ? 1 : 2) : was === 1 ? (f > 2.5 ? 2 : f < .36 ? 0 : 1) : f > 2.5 ? 2 : f > .5 ? 1 : 0; }
export const strideOf = (v: number, h: number) => 2.3 * h * Math.pow(Math.max(.02, v * v / (G * h)), .3);
/** Lets dt seconds go by in which the body came d metres. h: how high the back is */
export function advance(a: Gait, d: number, h: number, dt: number) {
  const v = dt > 0 ? d / dt : 0; a.v += (v - a.v) * (1 - Math.exp(-10 * dt)); if (a.v < .01) a.v = 0; const k = 1 - Math.exp(-12 * dt); a.go += ((a.v > .12 ? 1 : 0) - a.go) * (1 - Math.exp(-9 * dt)); if (a.go < .004) a.go = 0;
  a.way = wayOf(a.v, h, a.way); const len = strideOf(a.v, h), to = OFF[a.way]; a.len += (len - a.len) * k; a.duty += (Math.min(DUTY[a.way], 1.08 * h / Math.max(.05, a.len)) - a.duty) * k;
  for (let i = 0; i < 4; i++) { let q = to[i] - a.off[i]; q -= Math.round(q); a.off[i] += q * k; } a.ph = (a.ph + d / Math.max(.05, a.len)) % 1;
}
/** Where foot i is: x metres before the middle of its step, z 0 on the ground to 1 at the highest, into out. True while it stands */
export function foot(a: Gait, i: number, out: number[]): boolean {
  let u = (a.ph + a.off[i]) % 1; if (u < 0) u += 1; const D = a.duty * a.len; if (u < a.duty) { out[0] = D * (.5 - u / a.duty); out[1] = 0; return true; }
  const w = (u - a.duty) / (1 - a.duty), e = w * w * (3 - 2 * w); out[0] = D * (e - .5); out[1] = Math.sin(Math.PI * Math.min(1, w * 1.06)); return false;
}
/** the joint between two bones from a to b that together are l long, into out: up or down the line it bends by the sign of `way` */
export function joint(ax: number, az: number, bx: number, bz: number, l: number, way: number, out: number[], share = .5) {
  const dx = bx - ax, dz = bz - az, d = Math.sqrt(dx * dx + dz * dz) || .001, h = Math.sqrt(Math.max(0, l * l - d * d)) * .5 * way; out[0] = ax + dx * share - dz / d * h; out[1] = az + dz * share + dx / d * h; return out;
}
