// The pen that draws one cell. It takes world metres and leaves out whatever lies in another cell, so everything can be drawn as if the map were one sheet.
import { CELL, type Building, type Cell, type Stair } from '../../src/api';
import { newFloor } from '../../src/floors';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

export type Tree = Cell['trees'][number]['k'];
export class Pen {
  cell: Cell; /** the north-west corner of the cell in world metres */ ox: number; oy: number; /** 1 where no wild tree should grow */ taken = new Uint8Array(CELL * CELL);
  constructor(ci: number, cj: number, district: string, kind: string) {
    this.ox = ci * CELL; this.oy = cj * CELL; const n = CELL * CELL;
    this.cell = { ci, cj, district, kind, mat: new Uint8Array(n), fl: new Uint8Array(n), bid: new Uint16Array(n), wn: new Uint8Array(n), ww: new Uint8Array(n), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
  }
  private level = 0; /** what the pen writes to: the ground, or an upper floor or cellar inside on() */ private get at() { return this.level ? ((this.cell.floors ||= {})[this.level] ||= newFloor()) : this.cell; }
  /** Everything drawn inside f goes to another level: 1 is upstairs, -1 the cellar. */
  on(level: number, f: () => void) { const was = this.level; this.level = level; f(); this.level = was; }
  /** a flight of four tiles from level lv to the next; x, y is its north-west tile, up the way you walk */
  stairs(x: number, y: number, lv: number, up: Stair['up']) { if (this.has(x, y)) (this.cell.stairs ||= []).push({ x: x - this.ox, y: y - this.oy, lv, up }); }
  has(x: number, y: number) { return x >= this.ox && y >= this.oy && x < this.ox + CELL && y < this.oy + CELL; }
  index(x: number, y: number) { return (Math.floor(y) - this.oy) * CELL + Math.floor(x) - this.ox; }
  touches(x: number, y: number, w: number, h: number) { return x + w >= this.ox && y + h >= this.oy && x <= this.ox + CELL && y <= this.oy + CELL; }
  /** every tile of a box that lies in this cell */
  each(x: number, y: number, w: number, h: number, f: (x: number, y: number, i: number) => void) {
    const x0 = Math.max(Math.floor(x), this.ox), x1 = Math.min(Math.ceil(x + w), this.ox + CELL), y0 = Math.max(Math.floor(y), this.oy), y1 = Math.min(Math.ceil(y + h), this.oy + CELL);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) f(i, j, (j - this.oy) * CELL + i - this.ox);
  }
  /** ground of one material. Under the ground, and with a tint, it is a room */
  floor(x: number, y: number, w: number, h: number, mat: string, tint?: number) { const m = T[mat]; this.each(x, y, w, h, (_x, _y, i) => { const a = this.at; a.mat[i] = m; if (tint !== undefined) a.fl[i] = 1 | (tint << 1); else if (this.level < 0) a.fl[i] |= 1; if (!this.level) this.taken[i] = 1; }); }
  /** ground wherever the test says yes, for round and ragged shapes */
  shape(x: number, y: number, w: number, h: number, mat: string, test: (x: number, y: number) => boolean) { const m = T[mat]; this.each(x, y, w, h, (a, b, i) => { if (test(a + 0.5, b + 0.5)) { this.cell.mat[i] = m; this.taken[i] = 1; } }); }
  /** the north ('n') or west ('w') side of one tile; code is an Edge from api.ts */
  edge(x: number, y: number, side: 'n' | 'w', code: number) { if (this.has(x, y)) (side === 'n' ? this.at.wn : this.at.ww)[this.index(x, y)] = code; }
  /** a wall or fence around a box */
  ring(x: number, y: number, w: number, h: number, code: number) { for (let i = x; i < x + w; i++) { this.edge(i, y, 'n', code); this.edge(i, y + h, 'n', code); } for (let j = y; j < y + h; j++) { this.edge(x, j, 'w', code); this.edge(x + w, j, 'w', code); } }
  prop(k: string, x: number, y: number, rot = 0, o: { s?: number; tint?: string; tag?: string } = {}) { if (this.has(x, y)) { if (!this.level) this.taken[this.index(x, y)] = 1; this.at.props.push({ k, x: x - this.ox, y: y - this.oy, rot: rot & 3, ...o }); } }
  tree(k: Tree, x: number, y: number, s = 1) { if (this.has(x, y)) this.cell.trees.push({ k, x: x - this.ox, y: y - this.oy, s }); }
  paint(x: number, y: number, w: number, h: number, c: string) { if (this.has(x, y)) this.cell.decals.push({ x: x - this.ox, y: y - this.oy, w, h, c }); }
  spot(tag: string, x: number, y: number, data?: any) { if (this.has(x, y)) (this.at.spots ||= []).push({ tag, x: x - this.ox, y: y - this.oy, ...(data ? { data } : {}) }); }
  /** marks a box as rooms of a building: n is what building() returned, tint an index into GTINT in world.ts */
  rooms(x: number, y: number, w: number, h: number, n: number, mat: string, tint = 0) { const m = T[mat]; this.each(x, y, w, h, (_x, _y, i) => { const a = this.at; a.mat[i] = m; a.fl[i] = 1 | (tint << 1); a.bid[i] = n; if (!this.level) this.taken[i] = 1; }); }
  /** enters a building in the cell's list; returns the number for `bid` */
  building(b: Building) { return this.cell.buildings.push(b); }
  /** the same number from 0 to 1 every time for a place and a purpose */
  rnd(x: number, y: number, k = 0) { return hash(Math.round(x * 4), Math.round(y * 4), 900 + k); }
}
