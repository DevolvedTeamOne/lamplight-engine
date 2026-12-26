// Little pictures for the palettes, drawn from the same box lists the world is built from.
import { PROPS } from '../../src/props';
import { SCENERY } from '../../src/mesh';
import { GROUND, TEX, texPixel } from '../../src/tex';
import { plants } from '../../src/flora';
import { portrait } from '../../src/flora/portrait';
import type { Kind } from '../towns/types';

const cache = new Map<string, HTMLCanvasElement>(); const UP = 1.2247;
function canvas(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  let s = cache.get(key); if (!s) { s = document.createElement('canvas'); s.width = w; s.height = h; draw(s.getContext('2d')!); cache.set(key, s); }
  const o = document.createElement('canvas'); o.width = w; o.height = h; o.style.width = w / 2 + 'px'; o.getContext('2d')!.drawImage(s, 0, 0); return o;
}
const rgb = (c: number[], k: number) => `rgb(${c.map((v) => Math.min(255, Math.round(v * 255 * k))).join()})`;
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
type B = { x: number; y: number; z: number; w: number; d: number; h: number; c: number[] };
/** Draws boxes as the game sees them, fitted into the picture. Back ones first. */
function iso(c: CanvasRenderingContext2D, W: number, H: number, boxes: B[], more?: (p: (x: number, y: number, z: number) => number[]) => void) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const raw = (x: number, y: number, z: number) => [x - y, (x + y) / 2 - z * UP];
  for (const b of boxes) for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) for (const z of [b.z, b.z + b.h]) { const [a, e] = raw(b.x + b.w * sx, b.y + b.d * sy, z); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, e); y1 = Math.max(y1, e); }
  const k = Math.min((W - 6) / (x1 - x0 || 1), (H - 6) / (y1 - y0 || 1), 60), p = (x: number, y: number, z: number) => { const [a, e] = raw(x, y, z); return [W / 2 + (a - (x0 + x1) / 2) * k, H / 2 + (e - (y0 + y1) / 2) * k]; };
  const face = (q: number[][], f: string) => { c.fillStyle = f; c.beginPath(); q.forEach(([a, e], i) => (i ? c.lineTo(a, e) : c.moveTo(a, e))); c.closePath(); c.fill(); c.strokeStyle = f; c.lineWidth = 0.6; c.stroke(); };
  for (const b of [...boxes].sort((a, e) => a.z - e.z || a.x + a.y + (a.w + a.d) / 2 - (e.x + e.y + (e.w + e.d) / 2))) {
    const X = b.x + b.w / 2, x = b.x - b.w / 2, Y = b.y + b.d / 2, y = b.y - b.d / 2, z = b.z, Z = b.z + b.h;
    face([p(X, y, z), p(X, Y, z), p(X, Y, Z), p(X, y, Z)], rgb(b.c, 0.72)); face([p(x, Y, z), p(X, Y, z), p(X, Y, Z), p(x, Y, Z)], rgb(b.c, 0.92)); face([p(x, y, Z), p(X, y, Z), p(X, Y, Z), p(x, Y, Z)], rgb(b.c, 1.15));
  }
  more?.(p); return { p, face };
}
export const prop = (k: string, W = 104, H = 84) => canvas('p' + k + W, W, H, (c) => {
  const car = SCENERY[k]; if (car) { const t = hex(car); iso(c, W, H, [{ x: 0, y: 0, z: 0.3, w: 1.8, d: 4.4, h: 0.55, c: t }, { x: 0, y: 0.2, z: 0.85, w: 1.6, d: 2.2, h: 0.5, c: [0.2, 0.24, 0.32] }, { x: 0, y: 0.2, z: 1.35, w: 1.5, d: 2, h: 0.06, c: t }]); return; }
  const D = PROPS[k]; if (D?.b.length) iso(c, W, H, D.b.map((b) => ({ x: b[0], y: b[1], z: b[2], w: b[3], d: b[4], h: b[5], c: b.slice(6, 9) })));
});
/** a surface as ground, coloured the way the world colours it */
export const surface = (n: string, W = 72, H = 40) => canvas('s' + n, W, H, (c) => {
  const id = c.createImageData(W, H), t = TEX.indexOf(n), g = hex(GROUND[n] || '#777777'); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = texPixel(t, x >> 1, y >> 1), i = (y * W + x) * 4; for (let j = 0; j < 3; j++) id.data[i + j] = Math.min(255, q[j] * g[j] * 1.3 * 255); id.data[i + 3] = 255; } c.putImageData(id, 0, 0);
});
export const tree = (k: string, W = 104, H = 84) => canvas('t' + k, W, H, (c) => {
  if (!plants.plain(0, 0)) return c.putImageData(portrait(k, W, H), 0, 0);
  const trunk: B = { x: 0, y: 0, z: 0, w: 0.3, d: 0.3, h: 2, c: hex(k === 'birch' ? '#d8d4c8' : '#5d412c') }, leaf = hex({ oak: '#5a8f3c', birch: '#8fae4a', pine: '#3a6a4a', bush: '#5f8f44', corn: '#a8a848', reed: '#8a9a58' }[k] || '#5a8f3c');
  if (k === 'dead') iso(c, W, H, [{ ...trunk, h: 2.6 }, { x: 0.4, y: 0, z: 2, w: 0.9, d: 0.14, h: 0.14, c: trunk.c }, { x: -0.2, y: 0.4, z: 1.5, w: 0.14, d: 0.9, h: 0.14, c: trunk.c }]);
  else if (k === 'bush') iso(c, W, H, [{ x: 0, y: 0, z: 0, w: 1, d: 1, h: 0.55, c: leaf }, { x: 0, y: 0, z: 0.55, w: 0.6, d: 0.6, h: 0.25, c: leaf }]);
  else if (k === 'corn' || k === 'reed') iso(c, W, H, [-0.5, 0, 0.5].flatMap((x) => [-0.4, 0.3].map((y) => ({ x, y, z: 0, w: 0.12, d: 0.12, h: 1.5 + x * y, c: leaf }))));
  else if (k === 'pine') iso(c, W, H, [{ ...trunk, h: 1 }, ...[0, 1, 2, 3].map((i) => ({ x: 0, y: 0, z: 0.9 + i * 0.8, w: 2 - i * 0.5, d: 2 - i * 0.5, h: 0.75, c: leaf }))]);
  else iso(c, W, H, [trunk, { x: 0, y: 0, z: 1.7, w: 2, d: 2, h: 1, c: leaf }, { x: 0, y: 0, z: 2.7, w: 1.3, d: 1.3, h: 0.6, c: leaf }]);
});
export const house = (id: string, k: Kind, W = 104, H = 84) => canvas('h' + id, W, H, (c) => {
  const w = (k.w[0] + k.w[1]) / 2, d = (k.d[0] + k.d[1]) / 2, n = Math.max(1, Math.round(((k.storeys?.[0] || 1) + (k.storeys?.[1] || 1)) / 2)), h = n * (k.storey || 3), wall = hex(k.cols?.[0] || ({ home: '#b8a88e', shop: '#8a6a5c', food: '#a8745a', drink: '#7a5a48', work: '#8a92a0', store: '#7a8494', care: '#c4ccc8', order: '#8c96a8', fun: '#6a5a88', faith: '#a8a69e' }[k.use] || '#a09a8c')), roof = hex(k.roofs?.[0] || '#5a4a50');
  const { p, face } = iso(c, W, H, [{ x: 0, y: 0, z: 0, w, d, h, c: wall }, ...(k.roof === 'flat' ? [] : [{ x: 0, y: 0, z: h, w: 0.1, d: 0.1, h: w * 0.4, c: roof }])]);
  if (k.roof !== 'flat') { const z = h + d * 0.38, X = w / 2 + 0.3, Y = d / 2 + 0.3; face([p(-X, -Y, h), p(X, -Y, h), p(X, 0, z), p(-X, 0, z)], rgb(roof, 0.8)); face([p(X, -Y, h), p(X, Y, h), p(X, 0, z)], rgb(wall, 0.72)); face([p(-X, Y, h), p(X, Y, h), p(X, 0, z), p(-X, 0, z)], rgb(roof, 1.1)); } else face([p(-w / 2, -d / 2, h), p(w / 2, -d / 2, h), p(w / 2, d / 2, h), p(-w / 2, d / 2, h)], rgb(roof, 1.05));
  for (let s = 0; s < n; s++) { const z = s * (k.storey || 3) + 1; for (let i = -w / 2 + 1.4; i < w / 2 - 1.2; i += 3) { if (!s && Math.abs(i) < 1.6) continue; face([p(i, d / 2, z), p(i + 1.2, d / 2, z), p(i + 1.2, d / 2, z + 1.2), p(i, d / 2, z + 1.2)], '#ffd890'); } }
  const g = k.gate ? 1.6 : 0.7; face([p(-g, d / 2, 0), p(g, d / 2, 0), p(g, d / 2, 2.2), p(-g, d / 2, 2.2)], '#4a3430');
});
