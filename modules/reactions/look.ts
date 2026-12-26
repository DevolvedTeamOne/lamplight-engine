// How it looks: puddles as crisp patches of small pixels, steam and gas as puffs, current as short zigzags. Nothing here changes the world.
import type { Game } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';
import { feeds, type Book, type Cell, type Field } from './sim';

/** pixels to a metre, metres to a block */ const PX = 8, BLOCK = 4, N = BLOCK * PX;
interface Run { x: number; y: number; w: number; s: number; tone: number; ind: number }
const CHAR = -1, key = (i: number, j: number) => j * 65536 + i;

export class Look {
  private blocks = new Map<number, Run[]>(); private of: Field | null = null; private order: number[]; private rgb: number[][][]; private thin: number[]; private glow: number[]; private puff = 0;
  constructor(private book: Book) {
    const hex = (h: string) => { const v = h.length === 4 ? '#' + [...h.slice(1)].map((q) => q + q).join('') : h; return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255); }; this.rgb = book.list.map((s) => s.look.col.map(hex)); this.thin = book.list.map((s) => s.look.thin ?? 0.1); this.glow = book.list.map((s) => s.look.glow ?? 0);
    // what lies on top is drawn: foam, then what floats, then the rest, with water at the bottom
    const rank = (i: number) => { const t = book.list[i].tags; return t.includes('smothers') ? 0 : t.includes('eats') ? 1 : t.includes('floats') ? 2 : t.includes('wets') ? 9 : 5; }; this.order = book.list.map((_, i) => i).filter((i) => book.list[i].phase !== 'gas').sort((a, b) => rank(a) - rank(b));
  }
  reset() { this.blocks.clear(); this.of = null; }
  /** A block of four metres, as rows of equal pixels. */
  private paint(F: Field, bi: number, bj: number, indoor: (x: number, y: number) => boolean): Run[] {
    const out: Run[] = [], S = this.order, C: (Cell | undefined)[] = [], W = BLOCK * 2 + 2; let any = 0; const list = this.book.list;
    for (let j = -1; j <= BLOCK * 2; j++) for (let i = -1; i <= BLOCK * 2; i++) { const c = F.cells.get(key(bi * 8 + i, bj * 8 + j)); C.push(c); if (c) { if (c.ash || c.fire) any |= 1 << 30; for (const s of S) if (c.n[s] > 0.01) any |= 1 << s; } } if (!any) return out; const here = S.filter((s) => any & (1 << s));
    const row = new Int16Array(N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = (x + 0.5) / 4 + 0.5, v = (y + 0.5) / 4 + 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, a = C[j * W + i], b = C[j * W + i + 1], c = C[(j + 1) * W + i], d = C[(j + 1) * W + i + 1]; row[x] = 0; if (!a && !b && !c && !d) continue;
        const X = bi * N + x, Y = bj * N + y, rough = hash(X >> 1, Y >> 1, 5) * 0.16 + hash(X, Y, 6) * 0.08;
        for (const s of here) {
          const q = ((a ? a.n[s] : 0) * (1 - fu) + (b ? b.n[s] : 0) * fu) * (1 - fv) + ((c ? c.n[s] : 0) * (1 - fu) + (d ? d.n[s] : 0) * fu) * fv, k = q / list[s].film; if (k < 0.12 + rough) continue;
          const deep = k - 0.12 - rough; let tone = deep < 0.1 ? 0 : 1; if (deep > 0.16 && (hash((X + Y) >> 2, (X - Y) >> 1, 9) < 0.09 || (list[s].tags.includes('floats') && hash((X - Y) >> 2, Y >> 1, 3) < 0.13))) tone = 2; row[x] = s * 3 + tone + 1; break;
        }
        if (!row[x] && any >> 30) { const e = (o?: Cell) => (o && (o.ash || o.fire) ? 1 : 0), k = (e(a) * (1 - fu) + e(b) * fu) * (1 - fv) + (e(c) * (1 - fu) + e(d) * fu) * fv; if (k > 0.42 + rough) row[x] = CHAR; }
      }
      for (let x = 0; x < N; ) { const v = row[x]; let e = x + 1; const cut = (Math.floor(x / PX) + 1) * PX; while (e < cut && row[e] === v) e++; if (v) { const wx = bi * BLOCK + (x + e) / 2 / PX, wy = bj * BLOCK + (y + 0.5) / PX, last = out[out.length - 1], ind = indoor(wx, wy) ? 1 : 0; if (last && last.y === wy && last.s === (v < 0 ? CHAR : Math.floor((v - 1) / 3)) && last.tone === (v < 0 ? 0 : (v - 1) % 3) && last.ind === ind && Math.abs(last.x + last.w / 2 - (wx - (e - x) / 2 / PX)) < 0.001) { last.w += (e - x) / PX; last.x += (e - x) / 2 / PX; } else out.push({ x: wx, y: wy, w: (e - x) / PX, s: v < 0 ? CHAR : Math.floor((v - 1) / 3), tone: v < 0 ? 0 : (v - 1) % 3, ind }); } x = e; }
    }
    return out;
  }
  draw(g: Game, F: Field) {
    if (this.of !== F) { this.blocks.clear(); this.of = F; F.touched.clear(); for (const c of F.all) F.touched.add(key(c.i >> 3, c.j >> 3)); }
    const cam = (g as any).cam || g.player, cx = cam.x, cy = cam.y, R = 34; let n = 0; const back: number[] = [];
    for (const k of F.touched) { const bj = Math.round(k / 65536), bi = k - bj * 65536; if (Math.abs(bi * BLOCK + 2 - cx) + Math.abs(bj * BLOCK + 2 - cy) > R * 1.6) { back.push(k); this.blocks.delete(k); continue; } if (n++ >= 7) { back.push(k); continue; } const w = g.world, p = (i: number, j: number) => { const r = this.paint(F, i, j, (x, y) => w.indoor(x, y)), q = key(i, j); r.length ? this.blocks.set(q, r) : this.blocks.delete(q); }; p(bi, bj); // pixels at the border belong to the neighbour as well
      const near = (i: number, j: number) => { if (this.blocks.has(key(i, j)) && n < 7) { p(i, j); n++; } }; if (F.cells.has(key(bi * 8, bj * 8 + 3))) near(bi - 1, bj); if (F.cells.has(key(bi * 8 + 3, bj * 8))) near(bi, bj - 1); }
    F.touched.clear(); for (const k of back) F.touched.add(k);
    const P = g.fx.parts; P.reset(); P.shadow = 0;
    for (const [k, L] of this.blocks) { const bj = Math.round(k / 65536), bi = k - bj * 65536; if (Math.abs(bi * BLOCK + 2 - cx) + Math.abs(bj * BLOCK + 2 - cy) > R * 1.5) continue;
      for (const r of L) { P.indoor = r.ind; if (r.s === CHAR) { P.dissolve = 0.25; P.add(0, [r.w, 0, 0, 0, 0.126, 0, 0, 0, 0.004, r.x, r.y, 0.013], '#1b1614', 0, T.char); continue; } P.dissolve = r.tone === 2 ? 0 : this.thin[r.s] * (r.tone ? 1 : 1.35); P.add(0, [r.w, 0, 0, 0, 0.126, 0, 0, 0, 0.004, r.x, r.y, 0.016 + r.tone * 0.0006], this.rgb[r.s][r.tone], this.glow[r.s] * (0.7 + r.tone * 0.2), 0); } }
    P.reset();
  }
  /** steam, gas, flames on burning ground, and current */
  air(g: Game, F: Field, dt: number, sparks: { x: number; y: number; k: number }[]) {
    const A = (g as any).atmos, p = g.player, B = this.book; this.puff += dt * 10; let flames = 0;
    if (this.puff >= 1) { this.puff = Math.min(1, this.puff - 1); const G = B.gases; if (G.length && F.size) for (let q = 0, L = F.all, m = Math.min(L.length, 420); q < m; q++) { const c = L[(Math.random() * L.length) | 0], x = c.i / 2 + Math.random() / 2, y = c.j / 2 + Math.random() / 2; if (Math.abs(x - p.x) + Math.abs(y - p.y) > 34) continue; for (const s of G) { const k = c.n[s] / B.list[s].film; if (k < 0.04 || Math.random() > Math.min(0.5, k) * (L.length / m) * 0.16) continue; const col = B.list[s].look.col[(Math.random() * 3) | 0]; if (A) A.puff(s === B.at.steam ? 'steam' : 'fog', x, y, 0.2 + Math.random() * 0.8, { c: col, s: 0.22, s1: 0.95, life: s === B.at.steam ? 1.5 : 2.6, a: Math.min(0.5, 0.16 + k * 0.4), vz: s === B.at.steam ? 0.7 : 0.08 }); else g.fx.burst('steam', x, y, 0.4, 1, { c: col }); } } }
    if (A) for (const c of F.all) { if (c.fire < 0.12 || flames > 110) continue; const x = c.i / 2 + 0.25, y = c.j / 2 + 0.25; if (Math.abs(x - p.x) + Math.abs(y - p.y) > 32) continue; const h = hash(c.i, c.j, 3); if (h > 0.72) continue; flames++; A.tongue(x + (h - 0.36) * 0.5, y + (hash(c.i, c.j, 4) - 0.5) * 0.4, 0.02, 0.13 + c.fire * 0.09, (0.3 + 0.55 * hash(c.i, c.j, 5)) * (0.35 + c.fire * 0.75) * (0.85 + 0.15 * Math.sin(g.t * 11 + h * 40)), 0.95, h, feeds(B, c) || 1); }
    const P = g.fx.parts; P.reset(); P.shadow = 0; let lights = 0;
    for (const s of sparks) { const f = Math.floor(g.t * 18), a = hash(Math.floor(s.x * 8), Math.floor(s.y * 8), f) * 6.283, L = 0.35 + 0.5 * s.k; let x = s.x, y = s.y, z = 0.05; for (let i = 0; i < 4; i++) { const b = a + (hash(f, i, Math.floor(s.x * 16)) - 0.5) * 2.2, l = L * 0.32, nx = x + Math.cos(b) * l, ny = y + Math.sin(b) * l, nz = Math.max(0.03, 0.05 + hash(f, i, Math.floor(s.y * 16)) * 0.2 * (3 - i)); P.limb([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] as any, [x, y, z], [nx, ny, nz], 0.035, 0.035, i & 1 ? '#8fdcff' : '#f2fdff', 0, 1, 0); x = nx; y = ny; z = nz; } if (lights++ < 3) g.fx.light({ x: s.x, y: s.y, z: 0.5, r: 3.6, c: [0.5, 0.8, 1], i: 0.9 + 0.7 * hash(f, lights) }); }
    P.reset();
  }
}
