// The picture table: surfaces (2 metres to a tile), fronts (doors, windows, furniture faces) and ground marks, all in one texture array.
// What exists is listed in game/art.ts. Everything is drawn here in code until a painted sheet takes over.
import { hash, noise } from './util'; import { SURFACES, FRONTS as FR, PARTS, MARKS as MK, SHEETS } from '../game/art'; import { drawFront, drawMark } from './drawn'; import { FLORA, drawFlora } from './flora/art';
export const TEX = SURFACES.map(s => s[0]), T: Record<string, number> = {}; TEX.forEach((n, i) => (T[n] = i));
/** the pattern each surface is drawn with */ const LIKE = SURFACES.map(s => s[2] || s[0]);
/** average colour of every surface used as ground */ export const GROUND: Record<string, string> = Object.fromEntries(SURFACES.map(s => [s[0], s[1]]));
export const SOFT = new Set(SURFACES.flatMap((s, i) => s[3] ? [i] : [])), DEEP = new Set(SURFACES.flatMap((s, i) => s[3] === 'deep' ? [i] : []));
/** grounds whose pattern runs on from tile to tile, so that no patch of it may be shifted: these, and whatever is drawn like one of them */ export const FITTED = LIKE.flatMap((n, i) => ['sidewalk', 'cobble', 'brick', 'planks', 'tile', 'crop', 'plow'].includes(n) || TEX[i] === 'plow' ? [i] : []);
export const TS = 32, TL = 96; // the size the drawn ones are made at, and the size of a layer on the card
export const FRONTS = FR.map(f => f[0]), F0 = TEX.length, MARKS = MK;
/** Where a front sits in its layer, as x0 y0 x1 y1 from 0 to 1. */
export const FUV: Record<string, number[]> = {}; FR.forEach((f, i) => { T[f[0]] = F0 + i; FUV[F0 + i] = (f[3] || [0, 0, f[1], f[2]]).map(v => v / TL); });
/** Parts of a front under a name of their own: the layer they borrow. */
export const FLAY: Record<number, number> = {}; PARTS.forEach((p, i) => { const id = F0 + FR.length + i; T[p[0]] = id; FLAY[id] = T[p[1]]; FUV[id] = p.slice(2).map(v => (v as number) / TL); });
export const M0 = F0 + FR.length, FL0 = M0 + Math.ceil(MARKS.length / 4);
/** The pictures of plants come last (src/flora). A game with so many of its own that they do not fit keeps the plain plants. */
export const FITS = FL0 + FLORA <= 255, LAYERS = FL0 + (FITS ? FLORA : 0);
/** layer, x0, y0, x1, y1 (0 to 1), and the picture's shape as width over height, per mark */
export const MUV = MARKS.map((_, i) => { const x = (i & 1) * 48, y = (i >> 1 & 1) * 48; return [M0 + (i >> 2), x / TL, y / TL, (x + 48) / TL, (y + 48) / TL, 1]; });
if (TEX.length > 128 || M0 + PARTS.length > 255 || LAYERS > 255) throw new Error('Too many pictures in game/art.ts: at most 128 surfaces and 255 layers.');
for (const n of 'plain cloth asphalt asphalt2 concrete sidewalk cobble grass dirt mud gravel leaflitter crop plow frost char water brick planks tile winward winglass winshop winarch winbroken winboards winblinds wincurtain'.split(' ')) if (T[n] === undefined) throw new Error('game/art.ts must keep the picture ' + n);
const picture = (u: string) => new Promise<CanvasRenderingContext2D>((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(i, 0, 0); ok(g); }; i.onerror = () => no(new Error('A picture sheet would not load')); i.src = u; });
type Layer = [number, Uint8Array]; let layers: Layer[] = [];
/** surfaces whose picture comes from a painted sheet: what is known about bricks and boards in the drawn ones does not hold there */ export const PAINTED = new Set<number>();
/** Draws the fronts and marks and reads the painted sheets. Run it before the renderer is made: the shaders use the sizes found here. */
export async function prepareArt() {
  const L = new Map<number, Uint8Array>(), at = (n: number) => { let l = L.get(n); if (!l) L.set(n, l = new Uint8Array(TL * TL * 4)); return l; };
  const put = (n: number, d: Uint8ClampedArray, w: number, h: number, ox = 0, oy = 0) => { const o = at(n); for (let y = 0; y < h; y++) o.set(d.subarray(y * w * 4, y * w * 4 + w * 4), ((y + oy) * TL + ox) * 4); };
  FR.forEach((f, i) => put(F0 + i, drawFront(f[0], f[1], f[2]), 48, 52)); MARKS.forEach((k, i) => put(M0 + (i >> 2), drawMark(k), 48, 48, (i & 1) * 48, (i >> 1 & 1) * 48)); if (FITS) drawFlora().forEach((d, i) => L.set(FL0 + i, d));
  const size = (d: Uint8ClampedArray, w: number, h: number) => { let a = 1, b = 1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 100) { a = Math.max(a, x + 1); b = Math.max(b, y + 1); } return [a, b]; };
  for (const s of SHEETS) { const g = await picture(s.url), h = s.kind === 'front' ? 52 : 48; s.names.forEach((n, i) => { if (n === '-') return; const d = g.getImageData((i % 8) * 48, (i >> 3) * h, 48, h).data;
    if (s.kind === 'surface') { const k = T[n]; if (k === undefined || k >= F0) throw new Error('No surface called ' + n); PAINTED.add(k); const o = at(k); // side-on surfaces are painted the right way up and our walls count from the floor, so they go in upside down; roofs count down the slope
      for (let y = 0; y < TL; y++) for (let x = 0; x < TL; x++) { const v = n === 'shingle' || n === 'slate' ? y >> 1 : 47 - (y >> 1), p = (v * 48 + (x >> 1)) * 4, q = (y * TL + x) * 4; o[q] = d[p]; o[q + 1] = d[p + 1]; o[q + 2] = d[p + 2]; o[q + 3] = 255; } return; }
    const [w, q] = size(d, 48, h); if (s.kind === 'front') { const k = FRONTS.indexOf(n); if (k < 0) throw new Error('No front called ' + n); at(F0 + k).fill(0); put(F0 + k, d, 48, 52); if (!FR[k][3]) FUV[F0 + k] = [0, 0, w / TL, q / TL]; } else { const k = MARKS.indexOf(n); if (k < 0) throw new Error('No mark called ' + n); const m = MUV[k]; put(m[0], d, 48, 48, (k & 1) * 48, (k >> 1 & 1) * 48); m[3] = m[1] + w / TL; m[4] = m[2] + q / TL; m[5] = w / q; } }); }
  layers = [...L];
}
/** Hands the finished layers to the renderer. */
export function loadArt(set: (layer: number, px: Uint8Array) => void) { if (!layers.length) throw new Error('prepareArt() has to run first'); for (const [n, d] of layers) set(n, d); layers = []; }
// maple leaves, drawn once into a tile: LEAF fills a canopy, FALLEN has one whole leaf in each half-metre square
const MAPLE = ['....#....', '..#.#.#..', '#.#####.#', '#########', '.#######.', '..#####..', '.#######.', '....#....', '....#....'], SMALL = ['..#..', '#.#.#', '#####', '.###.', '..#..'];
const LEAFT: Record<string, Float32Array> = {};
function leafTile(kind: string) {
  if (LEAFT[kind]) return LEAFT[kind]; const o = new Float32Array(TS * TS * 4); const put = (x: number, y: number, c: number[]) => { const i = (((y % TS) + TS) % TS * TS + ((x % TS) + TS) % TS) * 4; for (let k = 0; k < 4; k++) o[i + k] = c[k]; };
  const TONE = [[1, 1, 1], [1.12, 1.26, 1], [.74, .6, .8], [1.22, 1.2, .95], [.92, .78, .9], [1.14, 1.42, 1]];
  const leaf = (M: string[], cx: number, cy: number, r: number, t: number[], sh: boolean) => { const n = M.length, at = (i: number, j: number) => { for (let q = 0; q < r % 4; q++) [i, j] = [j, n - 1 - i]; return M[j]?.[i] === '#'; }, h = n >> 1; if (sh) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (at(i, j)) put(cx + i - h + 1, cy + j - h - 1, [.34, .24, .36, 1]); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (at(i, j)) { const v = i === h || j === h ? .84 : i + j < n ? 1.06 : .94; put(cx + i - h, cy + j - h, [t[0] * v, t[1] * v, t[2] * v, 1]); } };
  if (kind === 'fallen') for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const h = hash(i, j, 41); leaf(h > .4 ? MAPLE.slice(0, 8).map(r => r.slice(0, 8)) : SMALL, i * 8 + 4 - (h > .4 ? 0 : hash(i, j, 42) * 2 | 0), j * 8 + 4, hash(i, j, 43) * 4 | 0, TONE[hash(i, j, 44) * 6 | 0], false); }
  else { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (hash(x >> 1, y >> 1, 50) > .42) put(x, y, [.42, .3, .42, 1]); for (let i = 0; i < 34; i++) leaf(hash(i, 1, 45) > .3 ? MAPLE : SMALL, hash(i, 2, 46) * TS | 0, hash(i, 3, 47) * TS | 0, hash(i, 4, 48) * 4 | 0, TONE[hash(i, 5, 49) * 6 | 0], true); }
  return LEAFT[kind] = o;
}
export function texPixel(n: number, x: number, y: number): number[] {
  const h = hash(x, y, n * 7 + 1), g = (v: number, a = 1) => [v, v, v, a], name = LIKE[n];
  const blot = (s: number, k: number) => { // tileable blotches
    const f = (a: number, b: number) => noise(a / s, b / s, k), u = x / TS, v = y / TS;
    return (f(x, y) * (1 - u) + f(x + TS, y) * u * 0 + f(x - TS + 64, y) * u) * (1 - v) + (f(x, y + 64 - TS) * (1 - u) + f(x - TS + 64, y + 64 - TS) * u) * v; };
  switch (name) {
    case 'plain': return g(1);
    case 'cloth': return g(h < .18 ? .9 : 1);
    case 'asphalt': return g(.78 + h * .2 + (h > .96 ? .25 : 0) - (blot(9, 3) > .62 ? .1 : 0));
    case 'concrete': return g(.88 + h * .1 - (blot(8, 4) > .6 ? .06 : 0));
    case 'sidewalk': return g((x === 0 || y === 0 || x === 16 || y === 16) ? .62 : .88 + h * .1 - (blot(6, 5) > .62 ? .07 : 0));
    case 'grass': { const b = blot(5, 6); return [.78 + h * .3 * (b > .5 ? 1 : .6), .84 + h * .24, .72 + h * .16, 1]; }
    case 'dirt': return g(.8 + h * .18 - (h > .93 ? .22 : 0) + (blot(7, 7) > .6 ? .08 : 0));
    case 'leaflitter': return h > .72 ? [1.25, .92 + h * .1, .6, 1] : g(.74 + h * .3);
    case 'gravel': return g(h > .7 ? 1.08 : h > .35 ? .9 : .68);
    case 'brick': { const r = y >> 2, bx = (x + (r & 1) * 4) & 31, m = (y & 3) === 0 || (bx & 7) === 0, k = hash(bx >> 3, r, 9); return m ? [.5, .52, .6, 1] : [.78 + k * .4 + h * .06, .72 + k * .32 + h * .05, .78 + k * .3, 1]; }
    case 'cobble': { const r = y >> 2, bx = (x + (r & 1) * 2) & 31, m = (y & 3) === 0 || (bx & 3) === 0; return g(m ? .6 : .82 + hash(bx >> 2, r, 3) * .26); }
    case 'siding': return g((y & 3) === 0 ? .66 : (y & 3) === 1 ? 1.06 : .95 - (h > .95 ? .12 : 0));
    case 'planks': { const c = x >> 2, m = (x & 3) === 0, e = ((y + c * 11) & 15) === 0; return g(m || e ? .62 : .84 + hash(c, (y + c * 11) >> 4, 5) * .22 + (hash(c, y >> 1, 6) > .8 ? -.07 : 0)); }
    case 'tile': return ((x >> 3) + (y >> 3)) & 1 ? g((x & 7) === 0 || (y & 7) === 0 ? .8 : 1) : g((x & 7) === 0 || (y & 7) === 0 ? .6 : .72);
    case 'carpet': return g(.9 + ((x + y) & 1) * .06 + h * .06);
    case 'rug': { const e = Math.min(x, y, 31 - x, 31 - y); return e === 2 || e === 5 ? g(1.25) : ((x + y) % 8 === 0 || (x - y + 64) % 8 === 0) ? g(1.12) : g(.9); }
    case 'shingle': { const r = y >> 2, bx = (x + (r & 1) * 2) & 31; return g((y & 3) === 3 ? .62 : (bx & 3) === 0 ? .74 : .86 + hash(bx >> 2, r, 8) * .22); }
    case 'corrugated': return g([1.05, .95, .78, .7, .84, .98][x % 6 % 6] * (h > .96 ? .85 : 1));
    case 'glass': return ((x + y) & 15) < 3 ? g(1.3) : g(1);
    case 'bark': return g((x + (noise(y / 5, x / 3, 2) * 4 | 0)) % 4 === 0 ? .62 : .88 + h * .14);
    case 'leaves': case 'fallen': { const o = leafTile(name), i = (y * TS + x) * 4; return [o[i] * .8, o[i + 1] * .8, o[i + 2] * .8, o[i + 3]]; }
    case 'plaid': { const a = (x % 6) < 2, b = (y % 6) < 2; return a && b ? g(.34) : a || b ? g(.62) : (x % 6 === 4 || y % 6 === 4) ? g(1.22) : g(1.02); }
    case 'knit': return g(((x + (y & 1)) & 1) ? .86 : 1.08);
    case 'leather': return g(.88 + h * .16 - (blot(5, 23) > .6 ? .12 : 0));
    case 'coping': return g((x & 15) === 0 ? .6 : .9 + h * .1 - (blot(6, 21) > .6 ? .08 : 0));
    case 'needles': return (h > .3 || (x + y) % 5 === 0) ? g(.68 + h * .5) : g(.5, 0);
    case 'metal': return g(.95 + (h > .9 ? -.12 : 0) + (y === 15 ? -.1 : 0));
    case 'wallpaper': return g((x & 7) === 3 ? .88 : ((x & 7) === 7 && (y & 7) < 3) ? 1.15 : 1);
    case 'water': return g(blot(5, 12) > .55 ? 1.12 : .92);
    case 'crop': return g((x & 7) < 3 ? .66 : .9 + h * .16);
    case 'tar': return g(.85 + h * .14 - (y === 0 ? .15 : 0));
    case 'plaster': return g(.95 + h * .05 - (blot(9, 13) > .66 ? .05 : 0));
    case 'stone': { const r = y >> 3, bx = (x + (r & 1) * 5) & 31, m = (y & 7) === 0 || bx % 11 === 0; return g(m ? .58 : .84 + hash(bx / 11 | 0, r, 4) * .2 + h * .06); }
    case 'frost': return g(.92 + h * .16 + (h > .93 ? .2 : 0));
    case 'mud': return g(.72 + h * .12 + (blot(6, 14) > .58 ? .18 : 0));
    case 'char': return g(h > .9 ? 1.5 : .7 + h * .3);
    case 'fur': return g(.86 + (hash(x >> 1, y, 5)) * .2);
    case 'stripes': return x % 16 < 8 ? [.86, .79, .66, .6] : g(.96 + h * .06);
    case 'tiger': return (x + (noise(y / 4, 3, 3) * 5 | 0)) % 7 < 2 ? [.16, .14, .15, 1] : g(.95 + h * .1);
    case 'spots': return noise(x / 2.6, y / 2.6, 17) > .56 ? [.4, .3, .24, 1] : g(1);
    case 'asphalt2': { const c = Math.abs(blot(7, 31) - .5) < .025; return g(c ? .5 : .76 + h * .2); }
    case 'brick2': { const r = y >> 2, bx = (x + (r & 1) * 4) & 31, m = (y & 3) === 0 || (bx & 7) === 0, p = blot(6, 32) > .55; return p ? [.98 + h * .06, .82, .74, 1] : g(m ? .74 : 1.02 + h * .05); }
    case 'siding2': return g((y & 3) === 0 ? .6 : (blot(6, 33) > .6 ? .72 : .96) - (h > .9 ? .14 : 0));
    case 'logs': return g([.6, .82, 1, 1.06, 1, .88, .74, .62][y & 7] + h * .06);
    case 'block': { const r = y >> 3, bx = (x + (r & 1) * 8) & 31; return g((y & 7) === 0 || (bx & 15) === 0 ? .66 : .9 + h * .1); }
    case 'rust': { const v = blot(6, 34); return v > .55 ? [1.1, .7, .5, 1] : g([1, .92, .8, .74, .84, .94][x % 6] - h * .06); }
    case 'slate': { const r = y >> 2, bx = (x + (r & 1) * 3) & 31; return g((y & 3) === 3 ? .6 : (bx % 6) === 0 ? .72 : .84 + hash(bx / 6 | 0, r, 12) * .26); }
    case 'checker': return g(((x >> 3) + (y >> 3)) & 1 ? 1.12 : .42);
    case 'floor': { const c = y >> 2; return g((y & 3) === 0 || ((x + c * 13) & 15) === 0 ? .7 : .86 + hash((x + c * 13) >> 4, c, 15) * .2 + h * .04); }
    case 'panel': return g(x % 8 === 0 ? .62 : x % 8 === 1 ? 1.1 : y === 2 || y === 3 ? .72 : .94 + h * .06);
    case 'floral': { const a = (x + ((y >> 3) & 1) * 4) & 7, b = y & 7, q = Math.abs(a - 3) + Math.abs(b - 3); return q === 0 ? [1.25, 1.1, .8, 1] : q < 2 ? [1.12, .8, .8, 1] : g(.96 + h * .04); }
    case 'lino': return g(((x >> 2) + (y >> 2)) & 1 ? .94 : 1.02 - ((x & 3) === 0 && (y & 3) === 0 ? .2 : 0));
    case 'plate': return g((x & 15) === 0 || (y & 15) === 0 ? .66 : ((x & 15) === 2 || (x & 15) === 14) && ((y & 15) === 2 || (y & 15) === 14) ? 1.2 : .92 + h * .06);
    case 'grating': return g((x & 3) === 0 || (y & 7) === 0 ? 1.15 : .42);
    case 'hazard': return ((x + y) & 15) < 8 ? [1.2, 1.1, .5, 1] : g(.34 + h * .06);
    case 'steelpanel': return g((x & 15) === 0 || y === 0 ? .6 : (x & 15) === 1 || y === 1 ? 1.14 : .94 + h * .05);
    case 'hexfloor': { const r = y >> 2, bx = (x + (r & 1) * 4) & 7; return g((y & 3) === 0 && bx > 1 || bx === 0 ? .66 : .94 + hash((x + (r & 1) * 4) >> 3, r, 16) * .1); }
    case 'circuit': { const a = hash(x >> 2, y >> 3, 17) > .45 && (x & 3) === 1, b = hash(x >> 3, y >> 2, 18) > .55 && (y & 3) === 2; return a && b ? [1.6, 1.6, 1.2, 1] : a || b ? [.9, 1.5, 1.4, 1] : g(.8 + h * .05); }
    case 'solar': return g((x & 7) === 0 || (y & 7) === 0 ? 1.5 : .84 + ((x + y) & 7) * .03);
    case 'chainlink': return (x + y) % 6 === 0 || (x - y + 60) % 6 === 0 || y < 2 ? g(1) : g(.5, 0);
  }
  return g(1);
}
