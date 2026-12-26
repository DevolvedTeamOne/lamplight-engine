// A map as pixels straight from genCell, without a browser: what the engine will really get. tools/map.cjs writes it to a file.
import { CELL, type Cell, type Land } from '../../src/api';
import { PROPS } from '../../src/props';
import { SOLID } from '../../src/flora/trees';
import { GROUND, TEX } from '../../src/tex';
import { hash } from '../../src/util';

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const TREE: Record<string, string> = { oak: '#3f7a42', birch: '#7fa04a', pine: '#2c5440', maple: '#4f8a44', poplar: '#4d8446', willow: '#8aa04a', cherry: '#d08aa0', apple: '#5a8f3c', fir: '#28503f', scots: '#3f6c4e', palm: '#6a9c44', sapling: '#74a848', berry: '#4a7a44', bush: '#5a8f3c', dead: '#6a5a50', corn: '#b09a48', reed: '#8a8a50' }, EDGE: Record<number, string> = { 1: '#22242c', 2: '#7fb6d8', 3: '#7fb6d8', 4: '#ff5a3a', 5: '#ff5a3a', 6: '#d8d0bc', 7: '#c05050', 8: '#5a4030', 9: '#dfe4ea', 10: '#2c5a30', 11: '#ff9a3a', 13: '#101218', 14: '#ffd24a' };
/** RGB bytes of the box x, y, w, h (metres) at `px` pixels for a metre; below 1 every so many metres are looked at. */
export function picture(land: Land, x: number, y: number, w: number, h: number, px = 1): { w: number; h: number; data: Uint8Array } {
  const W = Math.round(w * px), H = Math.round(h * px), data = new Uint8Array(W * H * 3), ground = TEX.map((n) => rgb(GROUND[n] || '#777777')), put = (X: number, Y: number, c: number[]) => { if (X >= 0 && Y >= 0 && X < W && Y < H) { const o = (Y * W + X) * 3; data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; } };
  const box = (x0: number, y0: number, a: number, b: number, c: number[]) => { const X0 = Math.round((x0 - x) * px), Y0 = Math.round((y0 - y) * px), X1 = Math.max(X0 + 1, Math.round((x0 + a - x) * px)), Y1 = Math.max(Y0 + 1, Math.round((y0 + b - y) * px)); for (let j = Y0; j < Y1; j++) for (let i = X0; i < X1; i++) put(i, j, c); };
  const cells = new Map<string, Cell | null>(), each = (f: (c: Cell, ox: number, oy: number) => void) => { for (let cj = Math.max(0, Math.floor(y / CELL)); cj * CELL < Math.min(y + h, land.N * CELL); cj++) for (let ci = Math.max(0, Math.floor(x / CELL)); ci * CELL < Math.min(x + w, land.N * CELL); ci++) { const k = ci + ',' + cj; let c = cells.get(k); if (!c) cells.set(k, (c = land.genCell(ci, cj))); f(c, ci * CELL, cj * CELL); } };
  each((c, ox, oy) => {
    const step = Math.max(1, Math.floor(1 / px)); for (let j = 0; j < CELL; j += step) for (let i = 0; i < CELL; i += step) { const k = j * CELL + i; let q = ground[c.mat[k]] || [255, 0, 255]; if (c.fl[k] & 1) { const b = c.buildings[c.bid[k] - 1]; q = b ? rgb(b.roofCol).map((v, n) => v * 0.55 + rgb(b.extCol)[n] * 0.45) : q; } const s = 0.96 + hash(ox + i, oy + j, 3) * 0.08; box(ox + i, oy + j, step, step, q.map((v) => Math.min(255, v * s))); }
    for (const d of c.decals) if (px >= 1 && d.c) box(ox + d.x, oy + d.y, d.w, d.h, rgb(d.c));
  });
  each((c, ox, oy) => {
    if (px >= 1) for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) { const k = j * CELL + i, n = c.wn[k], v = c.ww[k], t = 1 / px; if (n && EDGE[n]) box(ox + i, oy + j, 1, t, rgb(EDGE[n])); if (v && EDGE[v]) box(ox + i, oy + j, t, 1, rgb(EDGE[v])); }
    if (px >= 1) for (const p of c.props) { const d = PROPS[p.k]; if (!d || c.fl[Math.floor(p.y) * CELL + Math.floor(p.x)] & 1) continue; const a = p.rot & 1 ? d.hd : d.hw, b = p.rot & 1 ? d.hw : d.hd; box(ox + p.x - a, oy + p.y - b, a * 2, b * 2, d.light ? [255, 214, 120] : [Math.min(255, (d.b[0]?.[6] || 0.5) * 255), Math.min(255, (d.b[0]?.[7] || 0.5) * 255), Math.min(255, (d.b[0]?.[8] || 0.5) * 255)]); }
    if (px > 0.4) for (const t of c.trees) { const r = (SOLID.has(t.k) ? 1.7 : t.k === 'bush' || t.k === 'berry' ? 0.6 : 0.4) * t.s, q = rgb(TREE[t.k] || TREE.reed); for (let j = -r; j <= r; j += 1 / px) for (let i = -r; i <= r; i += 1 / px) if (i * i + j * j <= r * r) put(Math.round((ox + t.x + i - x) * px), Math.round((oy + t.y + j - y) * px), q); }
  });
  return { w: W, h: H, data };
}
