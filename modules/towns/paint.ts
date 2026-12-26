// The map screen: land, water, streets, buildings. Any size, any part.
import { GROUND } from '../../src/tex';
import { hash, noise } from '../../src/util';
import { lieOf, type Lie } from './lie';
import type { LandLook, MapDoc } from './types';

const USE: Record<string, string> = { barn: '#8a7a66', warehouse: '#7a7f88', factory: '#7a7f88', church: '#8a6a8e', hall: '#a05048', clinic: '#5a94a0', police: '#4a6aa0' };
const lift = (h: string, k: number) => { const n = parseInt(h.slice(1), 16), f = (s: number) => Math.round(((n >> s) & 255) * (1 - k) + 232 * k); return `rgb(${f(16)},${f(8)},${f(0)})`; };
/** what a country looks like from above: its ground, and what grows on it */
const FROM: Record<string, [string, string]> = { green: ['#a3bd78', '#6f9a5c'], pines: ['#8fae86', '#4f7d62'], desert: ['#ecd3a0', '#d8b478'], snow: ['#eef4fb', '#c3d3e6'], waste: ['#a9a2ac', '#837c88'], jungle: ['#86b558', '#3f8a4c'], farmland: ['#c6cb7a', '#dcc270'], marsh: ['#98a56a', '#647f58'], crag: ['#c4bcb0', '#9d958e'], snowcrag: ['#d3d6de', '#a3a6b2'], beach: ['#f6e3b4', '#ecd49a'], shingle: ['#d9d3c4', '#c0b9aa'], meadow: ['#b9d084', '#9cbd6c'], scrub: ['#d3c288', '#aaa868'], woods: ['#8db06a', '#5f8f52'], oasis: ['#a9c878', '#5fa05c'] };
const SEA = [[150, 208, 204], [104, 174, 188], [74, 140, 172], [58, 112, 152]];
/** The lie of the land as pixels: countries, sea in bands of depth, hills lit from the upper left. Four bytes a pixel, no canvas needed. */
export function relief(lie: Lie, x0: number, y0: number, x1: number, y1: number, w: number, h: number): Uint8ClampedArray {
  const o = new Uint8ClampedArray(w * h * 4), sx = (x1 - x0) / w, sy = (y1 - y0) / h, step = Math.max(10, sx * 1.5), cols = lie.looks.map((l, i) => (FROM[lie.names[i]] || [lift(GROUND[l.ground] || '#777777', 0.45), lift(GROUND[l.patch] || '#777777', 0.45)]).map((c) => (c[0] === '#' ? [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)) : c.match(/\d+/g)!.map(Number))));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) * sx, y = y0 + (j + 0.5) * sy, d = lie.shore(x, y), k = (j * w + i) * 4; o[k + 3] = 255;
    if (d > 0) { const c = SEA[d < 14 ? 0 : d < 44 ? 1 : d < 100 ? 2 : 3], q = hash(i, j, 5) < 0.06 ? 7 : 0; o[k] = c[0] + q; o[k + 1] = c[1] + q; o[k + 2] = c[2] + q; continue; }
    const n = lie.which(x, y), l = lie.looks[n], wood = Math.min(1, l.woods * l.treesPer * 0.75), tuft = l.fields > 0.5 ? hash(Math.floor(x / 74), Math.floor(y / 58), 6) < 0.6 : hash(i, j, 6) < 0.12 + wood * noise(x / 90, y / 90, 21) * 0.9, c = cols[n][tuft ? 1 : 0], up = lie.high(x - step, y - step) - lie.high(x + step, y + step), s = 1 - Math.max(-3, Math.min(3, Math.round((up * 260) / step))) * 0.055, edge = d > -sx * 1.6 ? 0.72 : 1;
    for (let q = 0; q < 3; q++) o[k + q] = c[q] * s * edge;
  }
  return o;
}
export function paintMap(doc: MapDoc, look: LandLook, g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, h: number) {
  const kx = w / (x1 - x0), ky = h / (y1 - y0), X = (x: number) => (x - x0) * kx, Y = (y: number) => (y - y0) * ky, seen = (x: number, y: number, a: number, b: number) => x + a >= x0 && y + b >= y0 && x <= x1 && y <= y1, box = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(X(x)), Math.round(Y(y)), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); };
  g.save(); g.fillStyle = lift(GROUND[look.ground] || '#777777', 0.35); g.fillRect(0, 0, w, h); const lie = lieOf(doc), S = 5; if (lie) { const q = w > 500 ? 3 : 2, a = Math.ceil(w / q), b = Math.ceil(h / q), c = document.createElement('canvas'), k = (c.width = a, c.height = b, c.getContext('2d')!), px = k.createImageData(a, b); px.data.set(relief(lie, x0, y0, x0 + (a * q) / kx, y0 + (b * q) / ky, a, b)); k.putImageData(px, 0, 0); const was = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, a * q, b * q); g.imageSmoothingEnabled = was; } else { g.fillStyle = 'rgba(30,40,50,.05)'; for (let j = 0; j < h; j += S) for (let i = 0; i < w; i += S) if (hash(Math.floor(i / S), Math.floor(j / S), 8) < 0.3) g.fillRect(i, j, S, S); }
  g.lineJoin = g.lineCap = 'round'; const line = (p: [number, number][], c: string, l: number) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); };
  for (const p of doc.patches) if (p.mat && seen(p.x, p.y, p.w, p.h) && p.w * kx > 2) { const c = lift(GROUND[p.mat] || '#777777', 0.45); if (!p.rows) box(p.x, p.y, p.w, p.h, c); else { g.fillStyle = c; const step = Math.max(1, Math.floor(1 / ky)); for (const [x, y, n] of p.rows) if (y % step === 0) g.fillRect(X(x), Y(y), Math.max(1, n * kx), Math.max(1, step * ky)); } }
  for (const q of doc.water) if (q.rx) { g.fillStyle = '#5f93a8'; g.beginPath(); const [cx, cy] = q.pts[0]; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, r = 1 + 0.09 * Math.sin(a * 3 + cx) + 0.05 * Math.sin(a * 7 + cy); g.lineTo(X(cx + Math.cos(a) * r * q.rx), Y(cy + Math.sin(a) * r * q.ry!)); } g.fill(); } else line(q.pts, '#5f93a8', Math.max(1.5, q.w * kx));
  const wide = (s: MapDoc['streets'][number]) => Math.max(s.cls === 'highway' ? 2.4 : s.cls === 'side' || s.cls === 'track' ? 0.8 : 1.5, s.look.half * 2 * kx); for (const s of doc.streets) if (s.disc) line(s.pts, '#59606e', s.look.half * 2 * kx); else line(s.pts, '#59606e', wide(s) + 1); for (const s of doc.streets) line(s.pts, s.cls === 'track' ? '#a08c6c' : s.cls === 'highway' ? '#e0c27a' : '#dcdfe2', wide(s));
  if (kx > 0.12) { for (const b of doc.buildings) if (seen(b.x, b.y, b.w, b.h)) box(b.x, b.y, b.w, b.h, USE[b.kind] || '#6f7788'); for (const v of doc.walls) if (v.code === 13 || v.code === 7) box(v.x, v.y, v.side === 'n' ? v.len : 0, v.side === 'n' ? 0 : v.len, v.code === 13 ? '#3c4048' : '#8a4a4a'); }
  g.restore();
}
