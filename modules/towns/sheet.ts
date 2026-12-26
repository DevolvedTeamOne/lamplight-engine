// Writes into a MapDoc with the same words the cell pen uses: floor, shape, ring, prop. Grounds and the planner draw with it.
import { hash } from '../../src/util';
import type { Tree } from './pen';
import type { MapDoc } from './types';

const r2 = (v: number) => Math.round(v * 100) / 100;
export class Sheet {
  /** what the next entries belong to, see MapDoc */ of?: string;
  constructor(public doc: MapDoc) { }
  private tie<V extends object>(o: V): V { return this.of ? { ...o, of: this.of } : o; }
  /** Everything drawn inside f belongs to `of`. */
  for(of: string, f: () => void) { const was = this.of; this.of = of; f(); this.of = was; }
  floor(x: number, y: number, w: number, h: number, mat?: string) { const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.ceil(x + w), y1 = Math.ceil(y + h); if (x1 > x0 && y1 > y0) this.doc.patches.push(this.tie({ ...(mat ? { mat } : {}), x: x0, y: y0, w: x1 - x0, h: y1 - y0 })); }
  /** ground wherever the test says yes at the middle of a tile */
  shape(x: number, y: number, w: number, h: number, mat: string | undefined, test: (x: number, y: number) => boolean) {
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.ceil(x + w), y1 = Math.ceil(y + h), rows: [number, number, number][] = [];
    for (let j = y0; j < y1; j++) { let a = -1; for (let i = x0; i <= x1; i++) { const on = i < x1 && test(i + 0.5, j + 0.5); if (on && a < 0) a = i; if (!on && a >= 0) { rows.push([a, j, i - a]); a = -1; } } }
    if (rows.length) this.doc.patches.push(this.tie({ ...(mat ? { mat } : {}), x: x0, y: y0, w: x1 - x0, h: y1 - y0, rows }));
  }
  /** a run of walls or fence: `len` tiles east along their north side, or south along their west side */
  wall(x: number, y: number, side: 'n' | 'w', len: number, code: number) { if (len > 0) this.doc.walls.push(this.tie({ x, y, side, len, code })); }
  edge(x: number, y: number, side: 'n' | 'w', code: number) { this.wall(x, y, side, 1, code); }
  ring(x: number, y: number, w: number, h: number, code: number) { this.wall(x, y, 'n', w, code); this.wall(x, y + h, 'n', w, code); this.wall(x, y, 'w', h, code); this.wall(x + w, y, 'w', h, code); }
  prop(k: string, x: number, y: number, rot = 0, o: { s?: number; tint?: string; tag?: string } = {}) { this.doc.props.push(this.tie({ k, x: r2(x), y: r2(y), rot: rot & 3, ...o })); }
  tree(k: Tree, x: number, y: number, s = 1) { this.doc.trees.push(this.tie({ k, x: r2(x), y: r2(y), s: r2(s) })); }
  paint(x: number, y: number, w: number, h: number, c: string) { this.doc.paint.push(this.tie({ x: r2(x), y: r2(y), w, h, c })); }
  spot(tag: string, x: number, y: number, data?: any) { this.doc.spots.push(this.tie({ tag, x: r2(x), y: r2(y), ...(data ? { data } : {}) })); }
  /** the same number from 0 to 1 every time for a place and a purpose */
  rnd(x: number, y: number, k = 0) { return hash(Math.round(x * 4), Math.round(y * 4), 900 + k); }
}
