// What every surface does with the years and the rain. Numbers only: no drawing and no page, so it runs in node as well.
// How to change one from a game: g.patina = { skins: { brick: { depth: 2 } } }. See README.md beside this file.
import type { Skin } from '../api';
import { hash, hex } from '../util';

type Cut = NonNullable<Skin['cut']>;
/** a shift of 255: every line starts somewhere else, for boards that have no ends in the picture */ export const FREE = 255;
/** Kinds, in the order the shader counts them. */
export const KINDS = ['none', 'paint', 'rust', 'stone', 'wood', 'tile', 'soft'] as const;
const is = (kind: Skin['kind'], depth: number, gloss: number, moss: number, cut?: Cut, under?: string): Skin => ({ depth, gloss, kind, moss, cut, under });
const BRICK: Cut = [4, 8, 4, 2, 0], BOARD: Cut = [4, 32, FREE, 1, 0], RAW = '#8b7460', STEEL = '#8a4a2c';

/** Every surface of game/art.ts by its name. A new one takes the skin of the pattern it is drawn with. */
export const SKINS: Record<string, Skin> = {
  plain: is('paint', 1, .5, 0, undefined, RAW), cloth: is('none', 1, 0, 0), plaid: is('none', 1, 0, 0), knit: is('none', 1, 0, 0), leather: is('none', 1, 0, 0), fur: is('none', 1, 0, 0), stripes: is('none', 1, 0, 0), spots: is('none', 1, 0, 0), tiger: is('none', 1, 0, 0),
  // walls
  brick: is('stone', 1.7, .5, .8, BRICK), brick2: is('stone', 1.5, .5, .7, BRICK), block: is('stone', 1.4, .5, .7, [8, 16, 8, 2, 0]), stone: is('stone', 1.9, .5, 1, [8, 11, 5, 2, 0]), concrete: is('stone', 1.2, .6, .6), plaster: is('stone', 1, .4, .5, undefined, '#8c5546'), coping: is('stone', 1.2, .6, .9, [32, 16, 0, 1, 0]),
  siding: is('paint', 1.5, .8, .5, BOARD, RAW), siding2: is('paint', 1.5, .6, .6, BOARD, RAW), planks: is('wood', 1.5, .5, .6, [4, 16, 11, 8, 1]), logs: is('wood', 1.9, .5, .9, [8, 32, FREE, 1, 0]), bark: is('none', 1, 0, 0),
  corrugated: is('rust', 1.6, 1, .1, [32, 16, 0, 1, 0]), rust: is('rust', 1.7, .7, .2, [32, 16, 0, 1, 0]), metal: is('paint', .9, 1, .1, [32, 32, 0, 1, 0], STEEL), plate: is('paint', 1.5, 1, .1, [16, 16, 0, 1, 0], STEEL), steelpanel: is('paint', 1.3, 1, .1, [32, 16, 0, 1, 0], STEEL), hazard: is('paint', 1, 1, 0, undefined, STEEL), grating: is('rust', 1.6, 1, 0),
  wallpaper: is('paint', .6, .1, 0, undefined, '#b7aa94'), floral: is('paint', .6, .1, 0, undefined, '#b7aa94'), panel: is('wood', 1.2, .4, 0, [32, 8, 0, 1, 0]),
  // roofs
  shingle: is('tile', 1.8, .7, .9, [4, 4, 2, 2, 0]), slate: is('tile', 1.8, 1, 1, [4, 6, 3, 2, 0]), tar: is('soft', 1.2, 1, .5),
  // floors
  floor: is('wood', 1.1, .5, 0, [4, 16, 13, 8, 0]), tile: is('tile', 1.1, 1, .2, [8, 8, 0, 1, 0]), checker: is('tile', 1, 1, .1, [8, 8, 0, 1, 0]), labtile: is('tile', 1, 1, .1, [8, 8, 0, 1, 0]), lino: is('soft', .8, .8, 0), carpet: is('soft', 1, 0, 0), rug: is('none', 1, 0, 0), hexfloor: is('paint', 1.2, 1, .1, BRICK, STEEL), circuit: is('none', 1, .5, 0), solar: is('none', 1, 1, 0), resin: is('soft', .8, 1, .1),
  // roads and ground
  asphalt: is('stone', 1.1, 1, .3), asphalt2: is('stone', 1.2, 1, .4), cobble: is('stone', 2, .9, 1, [4, 4, 2, 2, 0]), sidewalk: is('stone', 1.4, .8, .6, [16, 16, 0, 1, 0]), gravel: is('soft', 1.8, .4, .3), rubble: is('soft', 1.9, .3, .3), dirt: is('soft', 1.3, .2, 0), sand: is('soft', 1, .1, 0), ash: is('soft', 1, .1, 0), mud: is('soft', 1.5, .8, 0),
  // grows, flows or melts: the years do not touch it
  ...Object.fromEntries('grass leaves needles fallen leaflitter moss crop plow snow frost char water ice glass chainlink'.split(' ').map((n) => [n, is('none', 1, 0, 0)])),
};
/** Their pieces are not swapped for others of the picture, or a chequered floor and a wave of metal would fall apart. Each still gets a tone of its own. */
export const KEEP = new Set(['tile', 'checker', 'labtile', 'corrugated', 'rust', 'metal', 'panel', 'coping']);
/** the skin of a surface: its own, or that of the pattern it is drawn with, or none, with the changes of a game on top */
export const skinOf = (name: string, like = name, own?: Record<string, Partial<Skin>>): Skin => ({ ...(SKINS[name] || SKINS[like] || SKINS.grass), ...own?.[name] });
const divides = (n: number) => n > 0 && 32 % n === 0;
/** may the pieces of this surface trade places? */ export const swaps = (name: string, like: string, s: Skin, painted = false) => !!s.cut && !painted && !KEEP.has(name) && !KEEP.has(like) && divides(s.cut[0]) && divides(s.cut[1]);

const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Which piece lies at this texel, and where in the piece that is: what patCut() in glsl.ts does, for tests and tools. */
export function pieceAt(cut: Cut, x: number, y: number) {
  const [h, w, shift, R, up] = cut; if (up) [x, y] = [y, x]; const line = Math.floor(y / h), px = x + (shift === FREE ? Math.floor(hash(line, 91) * 32) : shift * mod(line, R));
  return { line, col: Math.floor(mod(px, 32) / w) + Math.floor(px / 32) * Math.ceil(32 / w), u: mod(px, 32) % w, v: mod(y, h) };
}
/** The texel of the picture that shows the same place of another piece: line and column of that one count from 0. */
export function texelOf(cut: Cut, line: number, col: number, u: number, v: number): [number, number] { const [h, w, shift, R, up] = cut, x = mod(col * w + u - (shift === FREE ? 0 : shift * mod(line, R)), 32), y = mod(line * h + v, 32); return up ? [y, x] : [x, y]; }

/** The table as a picture, 256 x 3: depth gloss kind moss, then the colour below and whether there is one, then how it is cut. */
export function skinSheet(names: [name: string, like: string][], own?: Record<string, Partial<Skin>>, painted: ReadonlySet<number> = new Set()): Uint8Array {
  const d = new Uint8Array(256 * 3 * 4), b = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  names.forEach(([name, like], i) => {
    const s = skinOf(name, like, own), c = s.cut, u = s.under && hex(s.under); d.set([b(s.depth / 3 * 255), b(s.gloss * 170), KINDS.indexOf(s.kind), b(s.moss * 255)], i * 4);
    if (u) d.set([b(u[0] * 255), b(u[1] * 255), b(u[2] * 255), 255], (256 + i) * 4);
    if (c && !painted.has(i)) d.set([c[0], c[1], c[2], c[3] | (c[4] ? 128 : 0) | (swaps(name, like, s) ? 0 : 64)], (512 + i) * 4);
  });
  return d;
}

const N = 256;
/** Smooth noise that starts again after 256 texels. */
function field(cx: number, cy: number, seed: number) {
  const X = N / cx, Y = N / cy, L = new Float32Array(X * Y), o = new Float32Array(N * N); for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) L[j * X + i] = hash(i, j, seed);
  const I = new Uint16Array(N), K = new Uint16Array(N), U = new Float32Array(N); for (let x = 0; x < N; x++) { const g = (x % cx) / cx; I[x] = x / cx; K[x] = (I[x] + 1) % X; U[x] = g * g * (3 - 2 * g); }
  for (let y = 0, k = 0; y < N; y++) { const j = (y / cy) | 0, f = (y % cy) / cy, v = f * f * (3 - 2 * f), a = j * X, b = ((j + 1) % Y) * X; for (let x = 0; x < N; x++) { const i = I[x], n = K[x], u = U[x], p = L[a + i] + (L[a + n] - L[a + i]) * u, q = L[b + i] + (L[b + n] - L[b + i]) * u; o[k++] = p + (q - p) * v; } }
  return o;
}
/** Spreads values evenly over 0 to 255, so that "over .8" is a fifth of the wall. */
function even(f: Float32Array) {
  const B = 4096, n = new Uint32Array(B + 1), o = new Uint8Array(f.length); let lo = Infinity, hi = -Infinity; for (let i = 0; i < f.length; i++) { const v = f[i]; if (v < lo) lo = v; if (v > hi) hi = v; } const k = (B - 1) / (hi - lo || 1);
  for (let i = 0; i < f.length; i++) n[(((f[i] - lo) * k) | 0) + 1]++; for (let i = 1; i <= B; i++) n[i] += n[i - 1]; for (let i = 0; i < f.length; i++) o[i] = Math.min(255, (n[((f[i] - lo) * k) | 0] / f.length) * 256); return o;
}
/** The wear itself, 256 x 256, made from hash() alone. Red: patches. Green: small clusters. Blue: streaks that hang down. Alpha: cracks one texel wide, the oldest strongest. */
export function wearSheet(): Uint8Array {
  const mix = (...L: [Float32Array, number][]) => { const o = L[0][0]; for (let i = 0; i < o.length; i++) o[i] *= L[0][1]; for (const [f, k] of L.slice(1)) for (let i = 0; i < o.length; i++) o[i] += f[i] * k; return o; };
  const R = even(mix([field(32, 32, 201), .45], [field(8, 8, 202), .35], [field(4, 4, 203), .2])), G = even(mix([field(4, 4, 204), .5], [field(2, 2, 205), .5])), B = even(mix([field(2, 64, 206), .5], [field(8, 32, 207), .3], [field(1, 16, 208), .2])), A = new Uint8Array(N * N);
  const put = (x: number, y: number, v: number) => { const i = mod(y, N) * N + mod(x, N); if (A[i] < v) A[i] = v; };
  const walk = (s: number, x: number, y: number, a: number, n: number, v: number) => { const a0 = a; let px = Math.floor(x), py = Math.floor(y); for (let i = 0; i < n; i++) { /* straight for a few texels, then a kink: stone breaks in angles, a soft bend looks like a hair */ if (hash(s, i, 210) < .3) a = a0 + (hash(s, i, 214) - .5) * (hash(s, i, 215) < .2 ? 3.4 : 1.9); x += Math.cos(a); y += Math.sin(a); const X = Math.floor(x), Y = Math.floor(y); /* seen from the camera, texels that meet at their sharp corners fall apart into dots */ if ((X - px) * (Y - py) < 0) put(px, Y, v); put(X, Y, v); px = X; py = Y; if (n > 24 && hash(s, i, 211) < .07) walk(s * 31 + i, x, y, a + (hash(s, i, 212) < .5 ? 1.1 : -1.1), 5 + Math.floor(hash(s, i, 213) * 13), Math.max(40, v - 40)); } };
  for (let i = 0; i < 46; i++) walk(i + 1, hash(i, 1, 209) * N, hash(i, 2, 209) * N, hash(i, 3, 209) * 6.283, 26 + Math.floor(hash(i, 4, 209) * 60), 255 - i * 4);
  const o = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { o[i * 4] = R[i]; o[i * 4 + 1] = G[i]; o[i * 4 + 2] = B[i]; o[i * 4 + 3] = A[i]; } return o;
}
