// How it looks: the furniture of a base, the see-through preview, wires, and the small pictures in the build bar.
import * as pix from '../../src/pix';
import { LH } from '../../src/api';
import { Parts, raster } from '../../src/parts';
import { PROPS, def } from '../../src/props';
import { T } from '../../src/tex';
import { col, yawFrame, type Frame } from '../../src/util';
import type { Op } from './rules';
import type { Material, Piece } from './types';

const W = '#8a6238', W2 = '#5d412c', W3 = '#a97f50', ST = '#8d949b', DK = '#2c3038', GN = '#4a8a52', YL = '#e0b13c', RD = '#a8392f', BL = '#3d5f94';
let done = false;
/** the kinds of prop this module brings along. They are plain boxes like every other, so a game can define them again after this */
export function defs() {
  if (done) return; done = true;
  def('b.bed', 0.5, 0.98, 0.55, `0 0 .1 .96 1.94 .16 ${W} planks, -.42 -.9 0 .1 .1 .5 ${W2}, .42 -.9 0 .1 .1 .5 ${W2}, -.42 .9 0 .1 .1 .3 ${W2}, .42 .9 0 .1 .1 .3 ${W2}, 0 .02 .26 .9 1.84 .16 #ddd6c4, 0 .34 .38 .94 1.2 .08 #6b7f4a, 0 -.68 .42 .56 .34 .1 #efe9da`);
  def('b.chest', 0.5, 0.35, 0.7, `0 0 0 .96 .64 .46 ${W} planks, 0 0 .46 1 .68 .14 ${W3} planks, -.34 0 0 .07 .67 .62 ${ST} metal, .34 0 0 .07 .67 .62 ${ST} metal, 0 .33 .36 .14 .05 .16 ${YL} metal`, { use: 'stash', name: 'Storage' });
  def('b.bench', 0.95, 0.38, 0.95, `0 0 .82 1.86 .74 .1 ${W3} planks, -.82 -.28 0 .12 .12 .82 ${W2}, .82 -.28 0 .12 .12 .82 ${W2}, -.82 .28 0 .12 .12 .82 ${W2}, .82 .28 0 .12 .12 .82 ${W2}, 0 0 .22 1.7 .6 .06 ${W}, 0 -.34 .92 1.8 .05 .6 #6e6450, -.5 -.3 1.05 .06 .04 .36 ${ST} metal, -.2 -.3 1.05 .06 .04 .3 ${RD}, .2 -.3 1.1 .3 .04 .06 ${ST} metal, .56 .02 .92 .3 .24 .2 ${BL} metal, -.42 .1 .92 .5 .1 .05 ${ST} metal`, { use: 'bench', name: 'Workbench' });
  def('b.solar', 0.85, 0.5, 1.1, `-.6 .1 0 .08 .08 .7 ${ST} metal, .6 .1 0 .08 .08 .7 ${ST} metal, 0 .34 .5 1.7 .3 .06 #2b3f6b plain, 0 .06 .66 1.7 .3 .06 #2f467a plain, 0 -.22 .82 1.7 .3 .06 #345088 plain, 0 .06 .73 .04 .8 .02 #b9c4d6 plain, -.56 .06 .73 .04 .8 .02 #b9c4d6 plain, .56 .06 .73 .04 .8 .02 #b9c4d6 plain`);
  def('b.battery', 0.4, 0.3, 0.8, `0 0 .06 .76 .56 .6 #56616e metal, 0 .285 .2 .56 .01 .3 ${DK} plain, -.2 0 .66 .12 .12 .1 ${RD}, .2 0 .66 .12 .12 .1 ${DK}, 0 .29 .54 .5 .01 .06 ${YL} plain`);
  def('b.lamp', 0.18, 0.18, 1.7, `0 0 0 .34 .34 .05 ${DK}, 0 0 .05 .05 .05 1.4 ${ST} metal, 0 0 1.38 .36 .36 .26 #c9a46a plain`);
  def('b.flood', 0.28, 0.28, 3.2, `0 0 0 .56 .56 .1 ${DK} metal, 0 0 .1 .1 .1 2.8 ${ST} metal, -.24 .06 2.8 .42 .18 .36 ${DK} metal, .24 .06 2.8 .42 .18 .36 ${DK} metal`);
  def('b.switch', 0.16, 0.12, 1.4, `0 0 0 .08 .08 1 ${W2}, 0 .02 .92 .32 .16 .42 #c7ccd0 metal, 0 .11 1.0 .22 .01 .26 ${DK} plain`);
  def('b.barrel', 0.4, 0.4, 1.05, `0 0 0 .7 .5 .98 ${BL} corrugated, 0 0 0 .5 .7 .98 ${BL} corrugated, 0 0 .3 .72 .52 .06 ${ST} metal, 0 0 .72 .72 .52 .06 ${ST} metal, 0 0 .98 .6 .6 .02 #1d2c44 plain, .3 .32 .3 .08 .12 .08 ${ST} metal`);
  const bed = `0 0 0 1.9 .9 .1 ${W2}, 0 -.43 0 1.92 .07 .42 ${W} planks, 0 .43 0 1.92 .07 .42 ${W} planks, -.93 0 0 .07 .9 .42 ${W} planks, .93 0 0 .07 .9 .42 ${W} planks, 0 0 .1 1.8 .8 .26 #4a3428 dirt`, rows = [-0.66, -0.22, 0.22, 0.66];
  const crop = (h: number, w: number, c: string, extra = '') => rows.flatMap((x, i) => [-0.2, 0.2].map((y, j) => `${x + (j ? 0.08 : -0.06)} ${y} .36 ${w} ${w} ${(h * (0.85 + ((i * 7 + j * 3) % 5) * 0.07)).toFixed(2)} ${c} leaves${extra && `, ${x} ${(y + 0.14).toFixed(2)} ${(0.36 + h * 0.45).toFixed(2)} .11 .11 .11 ${extra}`}`)).join(', ');
  def('b.plant0', 0.96, 0.46, 0.42, bed); def('b.plant1', 0.96, 0.46, 0.5, bed + ', ' + crop(0.14, 0.12, '#6fae4e')); def('b.plant2', 0.96, 0.46, 0.7, bed + ', ' + crop(0.38, 0.24, GN)); def('b.plant3', 0.96, 0.46, 0.9, bed + ', ' + crop(0.58, 0.32, '#3f8a48', '#e2482f'));
  const spike = [-0.7, -0.35, 0, 0.35, 0.7].map((x, i) => `${x} ${i % 2 ? 0.14 : -0.14} 0 .1 .1 .5 ${W3}, ${x} ${i % 2 ? 0.14 : -0.14} .5 .05 .05 .14 #d8c39a, ${x + 0.14} ${i % 2 ? -0.24 : 0.26} 0 .08 .08 .4 ${W}`).join(', ');
  def('b.spikes', 0.95, 0.45, 0.5, `0 -.14 .1 1.9 .09 .09 ${W2}, 0 .14 .1 1.9 .09 .09 ${W2}, ${spike}`, { soft: 1 });
  def('b.shock', 0.48, 0.48, 0.08, `0 0 0 .94 .94 .05 #4a525c grating, -.3 0 .05 .06 .86 .02 #c98a3a metal, 0 0 .05 .06 .86 .02 #c98a3a metal, .3 0 .05 .06 .86 .02 #c98a3a metal, -.4 -.4 .05 .12 .12 .02 ${YL} plain, .4 .4 .05 .12 .12 .02 ${YL} plain`, { soft: 1 });
  def('b.sentry', 0.38, 0.38, 1.2, `0 0 0 .7 .7 .08 ${DK} metal, -.22 -.22 .06 .08 .08 .6 ${ST} metal, .22 -.22 .06 .08 .08 .6 ${ST} metal, 0 .26 .06 .08 .08 .6 ${ST} metal, 0 0 .6 .3 .3 .16 #58626e metal`);
  def('b.post', 0.2, 0.2, 2, `0 0 0 .1 .1 1.9 ${W2}, .24 0 1.42 .44 .04 .4 #3f6fae cloth, .24 .025 1.56 .2 .01 .12 #e8dfc6 plain, 0 0 0 .36 .36 .1 ${W}`);
}

/** boxes in the form def() makes: x y z(bottom) width depth height r g b surface glow */
type Boxes = number[][];
const box = (x: number, y: number, z: number, w: number, d: number, h: number, c: string | number[], s = 'plain') => { const q = typeof c === 'string' ? col(c) : c; return [x, y, z, w, d, h, q[0], q[1], q[2], T[s] ?? 1, 0]; };
/** one metre of wall, lying along x with its middle at 0 */
function wall(code: number, m: Material | undefined): Boxes {
  const c = m ? col(m.col) : [0.7, 0.7, 0.7], s = m?.wall || 'planks', fr = '#d9d3c0', o: Boxes = [], full = (x: number, w: number, z: number, h: number) => o.push(box(x, 0, z, w, 0.14, h, c, s));
  if (code === 1) full(0, 1, 0, LH); else if (code === 2) { full(0, 1, 0, 0.95); full(0, 1, 2.05, LH - 2.05); o.push(box(0, 0, 0.92, 1, 0.22, 0.07, fr), box(0, 0, 0.99, 0.95, 0.03, 1.06, '#8fc4dc'), box(0, 0, 0.99, 0.06, 0.06, 1.06, fr), box(0, 0, 1.5, 1, 0.06, 0.06, fr)); }
  else if (code === 4 || code === 12) { full(0, 1, 2.12, LH - 2.12); if (code === 4) o.push(box(0, 0, 0, 0.88, 0.07, 2.1, c.map((v) => v * 0.75), m?.matter === 'wood' ? 'planks' : 'metal'), box(0.3, 0.05, 1, 0.08, 0.06, 0.08, YL)); for (const x of [-0.47, 0.47]) o.push(box(x, 0, 0, 0.06, 0.2, 2.12, fr)); }
  else if (code === 6) { for (const z of [0.35, 0.75]) o.push(box(0, 0, z, 1, 0.06, 0.12, '#d1ccbc')); for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) o.push(box(x, 0, 0, 0.1, 0.07, 1, '#dbd6c7')); }
  else if (code === 7) { for (const x of [-0.47, 0.47]) o.push(box(x, 0, 0, 0.06, 0.07, 2.3, '#80878c', 'metal')); for (let i = 0; i < 5; i++) { o.push(box(-0.36 + i * 0.18, 0, 0.1, 0.02, 0.02, 2.05, '#9ea8ad')); o.push(box(0, 0, 0.3 + i * 0.42, 0.9, 0.02, 0.02, '#9ea8ad')); } }
  else if (code === 9) { o.push(box(0, 0, 0.6, 1, 0.08, 0.25, '#99a0a8', 'metal'), box(0, 0, 0, 0.1, 0.1, 0.6, '#59606a', 'metal')); }
  return o;
}
const boards = (n: number): Boxes => [1.4, 0.65, 1.9].slice(0, n).map((z, i) => box(0, 0.09, z, 1.05, 0.07, 0.2, i & 1 ? '#a5794c' : '#b98a58', 'planks')), plates = (): Boxes => [box(-0.25, 0.09, 0.08, 0.47, 0.05, 1.02, '#8f99a8', 'plate'), box(0.25, 0.09, 0.08, 0.47, 0.05, 1.02, '#808a98', 'plate'), box(0, 0.09, 1.13, 0.96, 0.05, 0.9, '#8791a0', 'plate')];
function flight(m: Material | undefined): Boxes { const o: Boxes = []; for (let i = 0; i < 8; i++) o.push(box(0, 1.75 - i * 0.5, 0, 0.86, 0.5, ((i + 1) / 9) * LH, i & 1 ? m?.col || W3 : W, m?.wall || 'planks')); return o; }

/** what a piece looks like in the build bar */
function sample(p: Piece, m: Material | undefined): Boxes {
  const c = m?.col || W3, s = m?.wall || 'planks', f = m?.floor || 'planks';
  switch (p.how) {
    case 'edge': return wall(p.code!, m);
    case 'room': return [box(0, 0, 0, 3, 3, 0.08, c, f), ...[-1, 0, 1].flatMap((i) => wall(i ? 1 : 2, m).map((q) => [q[0] + i, q[1] - 1.5, ...q.slice(2)])), ...[-1, 0, 1].flatMap((i) => wall(1, m).map((q) => [q[1] - 1.5, q[0] + i, q[2], q[4], q[3], ...q.slice(5)]))];
    case 'floor': return [box(0, 0, 0, 1.9, 1.9, 0.1, c, f)];
    case 'roof': return [box(0, 0, 1.6, 2, 2, 0.16, c, f), ...[-0.9, 0.9].flatMap((x) => [-0.9, 0.9].map((y) => box(x, y, 0, 0.14, 0.14, 1.6, W2)))];
    case 'gable': return [0, 1, 2, 3, 4].map((i) => box(0, 0, i * 0.24, 2.2, 2 - i * 0.4, 0.24, m?.matter === 'wood' ? '#8a5642' : '#59607a', 'shingle'));
    case 'stairs': return flight(m).map((q) => [q[0], q[1] * 0.55, q[2] * 0.55, q[3], q[4] * 0.55, q[5] * 0.55, ...q.slice(6)]);
    case 'boards': return [...wall(2, { ...(m as Material), wall: 'siding', col: '#8d9b9a' }), ...boards(2)];
    case 'plates': return [...wall(1, { ...(m as Material), wall: 'siding', col: '#8d9b9a' }), ...plates()];
    case 'wire': return [box(-0.6, 0, 0, 0.12, 0.12, 0.9, W2), box(0.6, 0, 0, 0.12, 0.12, 0.9, W2), ...[-2, -1, 0, 1, 2].map((i) => box(i * 0.24, 0, 0.68 + i * i * 0.04, 0.24, 0.05, 0.05, '#e0b13c'))];
    case 'mend': return [box(0, 0, 0, 0.12, 0.12, 0.8, W3), box(0, 0, 0.8, 0.5, 0.18, 0.2, ST, 'metal')];
    case 'remove': return [-2, -1, 0, 1, 2].flatMap((i) => [box(i * 0.2, 0, 0.5 + i * 0.2, 0.2, 0.12, 0.2, '#d8503c'), box(-i * 0.2, 0, 0.5 + i * 0.2, 0.2, 0.12, 0.2, '#d8503c')]);
    default: return PROPS[p.prop!]?.b || [];
  }
}
const pics = new Map<string, HTMLCanvasElement>();
export function picture(p: Piece, m: Material | undefined, w: number, h: number): HTMLCanvasElement {
  const k = [p.id, m?.id, w, h].join(); let c = pics.get(k); if (c) return c; c = pix.mk(w, h); const B = sample(p, m), a = -0.35, F: Frame = [Math.cos(a), -Math.sin(a), 0, -Math.sin(a), -Math.cos(a), 0, 0, 0, 1, 0, 0, 0], P = new Parts(); put(P, F, B);
  const rs = Math.SQRT1_2, cp = Math.cos(Math.PI / 6), sp = Math.sin(Math.PI / 6); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of B) for (let i = 0; i < 8; i++) { const X = q[0] + ((i & 1 ? 1 : -1) * q[3]) / 2, Y = q[1] + ((i & 2 ? 1 : -1) * q[4]) / 2, Z = q[2] + (i & 4 ? q[5] : 0), x = F[0] * X + F[3] * Y, y = F[1] * X + F[4] * Y, u = (x + y) * rs, f = (y - x) * rs, v = -(Z * cp + f * sp); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  const sc = Math.min((w - 2) / (x1 - x0), (h - 2) / (y1 - y0), 26), g = c.getContext('2d')!, im = g.createImageData(w, h); raster(P, im, { yaw: Math.PI / 4, pitch: Math.PI / 6, scale: sc, cx: w / 2 - ((x0 + x1) / 2) * sc, cy: h / 2 - ((y0 + y1) / 2) * sc, light: [-0.3, -0.5, 0.8], amb: 0.55 }); g.putImageData(im, 0, 0); if (pics.size > 160) pics.clear(); pics.set(k, c); return c;
}
export function put(P: Parts, F: Frame, B: Boxes) { for (const q of B) P.box(F, q[0], q[1], q[2] + q[5] / 2, q[3], q[4], q[5], [q[6], q[7], q[8]], undefined, q[9] >= 1 ? undefined : q[9]); }
export const propBoxes = (k: string) => PROPS[k]?.b || [];

/** The see-through picture of what a press would build: green where it can stand, red where it cannot. */
export function ghost(P: Parts, o: Op, piece: Piece | undefined, m: Material | undefined, lift: number, t: number) {
  const bad = !!o.bad, c = bad ? [1, 0.22, 0.16] : [0.35, 1, 0.5]; P.shadow = 0; P.dissolve = bad ? 0.55 : 0.52 + 0.05 * Math.sin(t * 5); P.tint = c; P.tintK = bad ? 0.75 : 0.5; P.em = 0.45; P.indoor = 0;
  switch (o.do) {
    case 'edge': put(P, yawFrame(o.x + (o.d === 'n' ? 0.5 : 0), o.y + (o.d === 'w' ? 0.5 : 0), lift, o.d === 'n' ? 0 : Math.PI / 2, 1.02), wall(o.code, m)); break;
    case 'boards': case 'plates': { const F = yawFrame(o.x + (o.d === 'n' ? 0.5 : 0), o.y + (o.d === 'w' ? 0.5 : 0), lift, o.d === 'n' ? 0 : -Math.PI / 2, 1.04); put(P, F, o.do === 'boards' ? boards(3) : plates()); break; }
    case 'tile': P.box(yawFrame(o.x + 0.5, o.y + 0.5, lift, 0), 0, 0, o.lv ? -0.06 : 0.04, 0.94, 0.94, o.lv ? 0.14 : 0.05, m?.col || W3); break;
    case 'gable': { const al = o.w >= o.h, L = (al ? o.w : o.h) + 0.6, S = (al ? o.h : o.w) + 0.6, r = Math.min(3.2, S * 0.3), n = 8, F = yawFrame(o.x + o.w / 2, o.y + o.h / 2, lift + LH, al ? 0 : Math.PI / 2); for (let i = 0; i < n; i++) P.box(F, 0, 0, ((i + 0.5) / n) * r, L, S * (1 - i / n), r / n, m?.matter === 'wood' ? '#8a5642' : '#59607a'); break; }
    case 'flight': { const f = o.f, a = { n: 0, e: Math.PI / 2, s: Math.PI, w: -Math.PI / 2 }[f.up], v = f.up === 'n' || f.up === 's'; put(P, yawFrame(f.x + (v ? 0.5 : 2), f.y + (v ? 2 : 0.5), lift, a), flight(m)); if (o.land) P.box(yawFrame(o.land[0] + 0.5, o.land[1] + 0.5, lift + LH, 0), 0, 0, -0.06, 0.94, 0.94, 0.14, m?.col || W3); break; }
    case 'thing': put(P, yawFrame(o.x, o.y, lift, (o.rot * Math.PI) / 2, 1.01), propBoxes(piece!.prop!)); break;
  }
  P.reset();
}
/** faint marks on the corners of the tiles around the cursor */
export function grid(P: Parts, x: number, y: number, z: number) { P.shadow = 0; P.em = 0.6; const X = Math.round(x), Y = Math.round(y); for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const k = Math.hypot(X + i - x, Y + j - y); if (k > 4.2) continue; P.dissolve = 0.25 + k * 0.14; const F = yawFrame(X + i, Y + j, z + 0.03, 0); P.box(F, 0, 0, 0, 0.2, 0.05, 0.02, '#f1e6c4'); P.box(F, 0, 0, 0, 0.05, 0.2, 0.02, '#f1e6c4'); } P.reset(); }
/** a cable that hangs a little */
export function cable(P: Parts, a: number[], b: number[], c: string, glow = 0) { const n = Math.max(3, Math.min(10, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.2))), sag = Math.min(0.5, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.06); let p = a; for (let i = 1; i <= n; i++) { const k = i / n, q = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k - Math.sin(k * Math.PI) * sag]; P.limb(ID, p, q, 0.035, 0.035, c, 0, glow); p = q; } }
const ID: Frame = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
