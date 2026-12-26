// The land around the player: streams cells, answers "what is here", handles walls, sight and doors.
import { hasShore, shoreOf } from './shore';
import { CH, Mesh, Gfx, Light } from './gfx'; import { T, TEX, MARKS, GROUND } from './tex'; import { PROPS } from './props'; import { buildChunk, buildMarks } from './mesh'; import { SOLID, type Tree, type PlantLook, type GroundLook } from './flora'; import { touched } from './marks'; import { Sight } from './sight'; import { col, hash, clamp, hyp } from './util';
import type { Cell, Floor, Land, Made, Building, Prints, Prop, Spot, Stair } from './api'; import { LH } from './api';
const CELL = 64, WC = 5, WT = WC * CH; // window: 5x5 chunks
export const GTINT = ['#7a5a3e', '#a98658', '#543a28', '#c9c9c0', '#7fa08c', '#7f9db0', '#a8584a', '#b9b6ac', '#8d8f8e', '#5f5f60', '#a5967a', '#6f5842', '#566a50', '#7d3d3a', '#4c5a72', '#77787a', '#a9a698', '#9dbdb0', '#93adb8', '#7f5a44', '#b19a5c', '#c2b48c', '#8a5243', '#37302e'].map(c => col(c));
export const SIGHT = [0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0], MOVE = [0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1], VAULT = [0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0];
/** in `mat`: there is no floor on this tile */ export const VOID = 255;
/** in `fl`: the floor is open here, because stairs come up through it */ export const HOLE = 64;
/** is there ground at this place of `mat` and `fl`? Nothing grows or lies about where there is none */ export const there = (w: { mat: Uint8Array; fl: Uint8Array }, k: number) => w.mat[k] !== VOID && !(w.fl[k] & HOLE);
/** in `fl`: the roof over this tile has come down. The bit for indoors is gone, the floor and its tint stay */ export const OPEN = 128;
/** the edge code of the side of a flight of stairs, set by the engine */ export const SIDE = 15;
/** things that hang from a ceiling and go with it */ const HANGS = new Set(Object.keys(PROPS).filter(k => PROPS[k].light?.z > 2 && !PROPS[k].hw));
/** which stretch of which level a key belongs to: nothing for the ground, so keys in old saves still fit */
const at = (l: number) => l ? '@' + l : '';
const keyAt = (k: string) => { const [p, l] = k.split('@'), [i, j] = p.split(','); return { cx: +i, cy: +j, lv: +(l || 0) }; };
/** A flight of stairs in world tiles, from level lv up to lv + 1. (ux, uy) is the way up. */
export interface Ramp { x: number; y: number; w: number; h: number; lv: number; ux: number; uy: number; len: number }
/** Everything about one level of the loaded window. The World's own fields are the level in use. */
class Layer { mat = new Uint8Array(WT * WT); fl = new Uint8Array(WT * WT); wn = new Uint8Array(WT * WT); ww = new Uint8Array(WT * WT); bi = new Int32Array(WT * WT); cols: (Box[] | null)[] = new Array(WT * WT).fill(null); props: any[] = []; trees: any[] = []; decals: any[] = []; spots: Spot[] = []; lights: PLight[] = []; ramps = new Map<number, Ramp>(); }
type Fields = { [K in keyof Layer]: Layer[K] };
/** Moves the arrays and lists of a level from one place to another. Written out, because it happens hundreds of times a frame. */
function put(a: Fields, b: Fields) { b.mat = a.mat; b.fl = a.fl; b.wn = a.wn; b.ww = a.ww; b.bi = a.bi; b.cols = a.cols; b.props = a.props; b.trees = a.trees; b.decals = a.decals; b.spots = a.spots; b.lights = a.lights; b.ramps = a.ramps; }
/** the same bytes, four at a time. Cells and the window both start at multiples of four, so rows can be copied that way */
const words = (a: Uint8Array | Uint16Array) => { if (a.byteOffset & 3) a = a.slice(); return new Int32Array(a.buffer, a.byteOffset, a.byteLength >> 2); };
/** a block of tiles, from a cell into the window. All numbers are in words */
function block(a: Int32Array, b: Int32Array, from: number, to: number, n: number, rows: number) { for (; rows > 0; rows--, from += CELL >> 2, to += WT >> 2) for (let i = 0; i < n; i++) b[to + i] = a[from + i]; }
/** the same for buildings, whose numbers in a cell stand for names that hold on the whole map */
function names(a: Uint16Array, b: Int32Array, from: number, to: number, n: number, rows: number, ids: number[]) { for (; rows > 0; rows--, from += CELL, to += WT) for (let i = 0; i < n; i++) { const q = a[from + i]; b[to + i] = q === 0 ? 0 : ids[q - 1] || 0; } }
/** Which tiles of a level have anything on them at all, as columns and rows, the end not included, in steps of four. Most upper floors and cellars fill a corner of their cell. */
function extent(c: Floor): [number, number, number, number] {
  const mat = words(c.mat), fl = words(c.fl), wn = words(c.wn), ww = words(c.ww), bid = words(c.bid), W = CELL >> 2; let x0 = W, y0 = CELL, x1 = 0, y1 = 0;
  for (let y = 0, k = 0; y < CELL; y++) for (let x = 0; x < W; x++, k++) if (mat[k] !== -1 || (wn[k] | ww[k] | fl[k] | bid[k * 2] | bid[k * 2 + 1]) !== 0) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1; } return [x0 * 4, y0, x1 * 4, y1];
}
interface Box { x0: number; y0: number; x1: number; y1: number; h: number; p?: any }
/** A module that looks after what grows (modules/nature). Without one, trees stand as the map has them. How they look is up to plantLook and groundLook. */
export interface Green {
  /** the ground has just been laid out around the player: change `mat` and `trees`, and put things in the way with addBox() */ laid(w: World): void;
  /** this tree of the map no longer stands */ gone(x: number, y: number): boolean; /** nobody bumps into this kind */ soft(k: string): boolean;
}
export interface PLight extends Light { kind: string; bid: number; key: string; fy?: number; wk?: number }
export class World {
  wx = 1e9; wy = 1e9; mat = new Uint8Array(WT * WT); fl = new Uint8Array(WT * WT); wn = new Uint8Array(WT * WT); ww = new Uint8Array(WT * WT); bi = new Int32Array(WT * WT); buildings = new Map<number, Building>(); cells = new Map<string, Cell>();
  cols: (Box[] | null)[] = new Array(WT * WT).fill(null); props: any[] = []; trees: any[] = []; decals: any[] = []; spots: Spot[] = []; lights: PLight[] = []; meshes = new Map<string, Mesh>(); queue: string[] = []; version = 0; power = true; stage = 0;
  /** the level the player is on: 0 is the ground, 1 the floor above, -1 the first cellar */ level = 0;
  /** the level the fields above belong to right now; only at() makes it differ from `level` */ cur = 0;
  /** how plants are doing, asked for every plant and every tile when a chunk is built (see src/flora). A module sets these and calls fill() when the answers change */ plantLook?: (t: Tree) => PlantLook | undefined; groundLook?: (x: number, y: number) => GroundLook | undefined; /** how many leaves lie about, as a factor, and in which colours */ litter?: { k: number; cols: string[] | null };
  ramps = new Map<number, Ramp>(); stairs: Ramp[] = []; layers = new Map<number, Layer>(); /** the highest level each building has rooms on */ tops = new Map<number, number>();
  private ground = this.keep(new Layer(), 0);
  private keep(l: Layer, n: number) { this.layers.set(n, l); put(l, this); return l; }
  private use(l: number) { if (l === this.cur) return; put(this, this.layers.get(this.cur)!); this.cur = l; let n = this.layers.get(l); if (!n) { n = new Layer(); n.mat.fill(VOID); this.layers.set(l, n); } put(n, this); }
  /** Ask about another level: every question inside f is answered for level l. */
  at<R>(l: number, f: () => R): R { const c = this.cur; if (c === l) return f(); this.use(l); try { return f(); } finally { this.use(c); } }
  /** the player changes level; Game.goLevel does the rest */
  setLevel(l: number) { this.level = l; this.use(l); this.version++; }
  get levels() { return [...this.layers.keys()].sort((a, b) => a - b); }
  /** is there a floor here, on the level in use */
  solid(x: number, y: number) { const k = this.idx(Math.floor(x), Math.floor(y)); return k >= 0 && this.mat[k] !== VOID && !(this.fl[k] & HOLE); }
  ramp(x: number, y: number) { return this.ramps.size ? this.ramps.get(this.idx(Math.floor(x), Math.floor(y))) || null : null; }
  /** how far up the stairs a point is, 0 at the foot and 1 at the top */
  climb(r: Ramp, x: number, y: number) { const u = r.ux ? r.ux > 0 ? x - r.x : r.x + r.w - x : r.uy > 0 ? y - r.y : r.y + r.h - y; return clamp(u / r.len); }
  /** height of the ground under a point, from the level in use; only stairs are not 0 */
  height(x: number, y: number) { const r = this.ramp(x, y); return r ? (this.climb(r, x, y) - (r.lv < this.cur ? 1 : 0)) * LH : 0; }
  /** traces that stay for the whole game, per chunk, five whole numbers each: picture, x and y in sixteenths of a metre, size in tenths, turn in twentieths */
  marks: Record<string, number[]> = {}; markMeshes = new Map<string, Mesh>(); private markQ = new Set<string>();
  /** Leave something on the ground for good. k is a name from tex.ts MARKS, size the longer side in metres. Saved. The oldest go first when one place gets crowded. */
  mark(k: string, x: number, y: number, size = 1, a = Math.random() * 6.283) { if (this.prints?.take(k, x, y, size, a, this.cur)) return; const n = MARKS.indexOf(k); if (n < 0) return; const i0 = this.idx(Math.floor(x), Math.floor(y)); if (i0 >= 0 && this.mat[i0] === T.water && !(this.fl[i0] & 1)) return; const cx = Math.floor(x / CH), cy = Math.floor(y / CH), q = cx + ',' + cy + at(this.cur), L = this.marks[q] ||= this.room(), X = Math.round((x - cx * CH) * 16), Y = Math.round((y - cy * CH) * 16); for (let i = 0; i < L.length; i += 5) if (L[i] === n && hyp(L[i + 1] - X, L[i + 2] - Y) < size * 5) return; L.push(n, X, Y, Math.round(size * 10), Math.round(((a % 6.283) + 6.283) % 6.283 * 20)); this.prints?.made(q, L.length - 5); if (L.length > 450) { L.splice(0, 5); this.prints?.lost(q, 1); } touched(L); this.markQ.add(q); }
  /** what becomes of prints and marks, once modules/ground looks after them. take: true when it keeps this one itself; made: a new mark at the end of a page; lost: so many of the oldest marks (not numbers) have left the front of a page */ prints: Prints | null = null;
  /** how old, dripped on, handled and damp a wall or floor is, 0 to 127, asked while a chunk is built: see src/patina */ wearOf?: (b: Building | null, x: number, y: number, z0: number, z1: number) => number;
  /** a new page for a chunk; past 2,500 of them the oldest is forgotten */
  private room(): number[] { const K = Object.keys(this.marks); if (K.length > 2500) delete this.marks[K[0]]; return []; }
  /** Marks near a point, for tracking and for looking closer. */
  marksNear(x: number, y: number, r: number) { const o: { k: string; x: number; y: number; s: number; a: number }[] = []; for (let cy = Math.floor((y - r) / CH); cy <= (y + r) / CH; cy++) for (let cx = Math.floor((x - r) / CH); cx <= (x + r) / CH; cx++) { const L = this.marks[cx + ',' + cy + at(this.cur)]; if (L) for (let i = 0; i < L.length; i += 5) { const X = cx * CH + L[i + 1] / 16, Y = cy * CH + L[i + 2] / 16; if (hyp(X - x, Y - y) < r) o.push({ k: MARKS[L[i]], x: X, y: Y, s: L[i + 3] / 10, a: L[i + 4] / 20 }); } } return o; }
  /** what grows, once a module looks after it: see modules/nature */ nature: Green | null = null;
  edits: Record<string, Record<string, number>> = {}; gone: Record<string, 1> = {};
  /** what blows have left of walls, doors and fences: see wreck.ts. Saved, keyed like `edits` */ scars: Record<string, Record<string, number>> = {};
  private slot(x: number, y: number, d: 'n' | 'w'): [string, number] { const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL), i = (y - cj * CELL) * CELL + x - ci * CELL; return [ci + ',' + cj + at(this.cur), d === 'n' ? i : -i - 1]; }
  /** the scar on a piece of wall on the level in use, 0 when it is whole */ scar(x: number, y: number, d: 'n' | 'w') { const [c, i] = this.slot(x, y, d); return this.scars[c]?.[i] || 0; }
  /** right after setEdge(), which takes scars away: whoever sets a wall anew has mended it */ setScar(x: number, y: number, d: 'n' | 'w', s: number) { const [c, i] = this.slot(x, y, d); (this.scars[c] ||= {})[i] = s; }
  /** every scar in one chunk of the level in use */ scarsIn(cx: number, cy: number): [number, number, 'n' | 'w', number][] { const ci = Math.floor(cx * CH / CELL), cj = Math.floor(cy * CH / CELL), S = this.scars[ci + ',' + cj + at(this.cur)], o: [number, number, 'n' | 'w', number][] = []; if (S) for (const k in S) { const n = +k, i = n < 0 ? -n - 1 : n, x = ci * CELL + i % CELL, y = cj * CELL + (i / CELL | 0); if (Math.floor(x / CH) === cx && Math.floor(y / CH) === cy) o.push([x, y, n < 0 ? 'w' : 'n', S[k]]); } return o; }
  /** where houses have come down, per cell, one byte for a column of tiles: 0 for whole, else 1 + the lowest level that lost what was over it. See falls.ts */ falls: Record<string, Uint8Array> = {};
  /** the lowest level of this column with nothing over it any more, -1 where nothing came down */ fallen(x: number, y: number) { const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL), F = this.falls[ci + ',' + cj]; return F ? F[(Math.floor(y) - cj * CELL) * CELL + Math.floor(x) - ci * CELL] - 1 : -1; }
  /** Everything over these tiles, from the ceiling of level lv upwards, is gone for good. house: where its roof is drawn from. */
  fall(tiles: [number, number, number][], house: Building) { const S = new Set([Math.floor(house.x / CH) + ',' + Math.floor(house.y / CH)]); for (const [x, y, lv] of tiles) { const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL), F = this.falls[ci + ',' + cj] ||= new Uint8Array(CELL * CELL), i = (y - cj * CELL) * CELL + x - ci * CELL; F[i] = F[i] ? Math.min(F[i], lv + 1) : lv + 1; for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) S.add(Math.floor((x + a) / CH) + ',' + Math.floor((y + b) / CH)); }
    this.fill(false); if (this.gfx) for (const k of this.meshes.keys()) if (S.has(k.split('@')[0]) && !k.includes('@-') && !this.queue.includes(k)) this.queue.unshift(k); this.fresh = false; this.pump(4); /* in the same frame as the light that now falls in, or the room changes its brightness twice */ }
  /** what came down in this box stands again, for somebody who builds it anew */ rise(x0: number, y0: number, x1: number, y1: number) { let n = 0; for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) { if (this.fallen(x, y) < 0) continue; const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL); this.falls[ci + ',' + cj][(y - cj * CELL) * CELL + x - ci * CELL] = 0; n++; } if (n) this.refresh(x0, y0, x1, y1); }
  /** the wall a house wears its sign on still stands */
  signUp(b: Building) { let n = 0; for (let x = b.x; x < b.x + b.w; x++) n += +((this.scar(x, b.y + b.h, 'n') >> 4 & 7) > 2 || this.fallen(x, b.y + b.h - 1) >= 0); return n < 2 || n * 4 < b.w; }
  /** Called for every cell the map has just made, before what the player changed is laid over it: modules/building adds floors, rooms and stairs here. After a change, refresh() asks for the cells again */ patches: ((c: Cell) => void)[] = [];
  /** walls and doors that somebody put up while playing, by 'x,y' + side + tag: what they are made of and look like. Not saved here */ made = new Map<string, Made>();
  madeAt(x: number, y: number, d: 'n' | 'w') { return this.made.size ? this.made.get(x + ',' + y + d + at(this.cur)) : undefined; }
  onCell: (c: Cell) => void = () => { };
  constructor(public land: Land, public gfx: Gfx | null) { if (gfx) { const g = gfx.groundCol; TEX.forEach((n, i) => { const c = col(GROUND[n] || '#777777'); g[i * 3] = c[0]; g[i * 3 + 1] = c[1]; g[i * 3 + 2] = c[2]; }); } }
  cell(ci: number, cj: number): Cell { const k = ci + ',' + cj; let c = this.cells.get(k); if (!c) { if (this.cells.size > 90) { for (const [q, v] of this.cells) if (Math.abs(v.ci - ci) > 6 || Math.abs(v.cj - cj) > 6) this.cells.delete(q); } c = this.land.genCell(ci, cj); for (const f of this.patches) f(c); for (const l of [0, ...Object.keys(c.floors || {}).map(Number)]) { const e = this.edits[k + at(l)], f = l ? c.floors![l] : c; if (e) for (const i in e) { const n = +i; if (n < 0) f.ww[-n - 1] = e[i]; else f.wn[n] = e[i]; } } this.cells.set(k, c); } return c; }
  idx(x: number, y: number) { const i = x - this.wx, j = y - this.wy; return i < 0 || j < 0 || i >= WT || j >= WT ? -1 : j * WT + i; }
  bAt(k: number): Building | null { return this.bi[k] ? this.buildings.get(this.bi[k]) || null : null; }
  propsIn(x: number, y: number, s: number) { return this.props.filter(p => p.x >= x && p.x < x + s && p.y >= y && p.y < y + s); }
  treesIn(x: number, y: number, s: number) { return this.trees.filter(p => p.x >= x && p.x < x + s && p.y >= y && p.y < y + s); }
  decalsIn(x: number, y: number, s: number) { return this.decals.filter(p => p.x >= x && p.x < x + s && p.y >= y && p.y < y + s); }
  live(p: { st?: [number, number] }) { return !p.st || (this.stage >= p.st[0] && this.stage <= p.st[1]); }
  focus(x: number, y: number, force = false) {
    const cx = Math.floor(x / CH), cy = Math.floor(y / CH), nx = (cx - 2) * CH, ny = (cy - 2) * CH; // hold on to the window until the player is a good way into the next chunk
    if (!force && nx === this.wx && ny === this.wy) return; if (!force) { const px = x - this.wx, py = y - this.wy; if (px > 56 && px < 104 && py > 56 && py < 104) return; }
    this.wx = nx; this.wy = ny; this.fill(force);
  }
  /** lay out one cell ahead of the player, nearest first in the direction of travel, so crossing into it costs nothing */
  prefetch(x: number, y: number, vx: number, vy: number) {
    const X = x + vx * 4, Y = y + vy * 4, i0 = Math.floor((x - 112) / CELL), i1 = Math.floor((x + 112) / CELL), j0 = Math.floor((y - 112) / CELL), j1 = Math.floor((y + 112) / CELL); let b: [number, number] | null = null, bd = 1e9;
    for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) { if (this.cells.has(i + ',' + j)) continue; const d = Math.hypot((i + .5) * CELL - X, (j + .5) * CELL - Y); if (d < bd && d < 235) { bd = d; b = [i, j]; } } if (b) { this.cell(b[0], b[1]); return true; }
    /* all laid out: then the banks of one cell, before the water asks for a whole row of them */ for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!hasShore(this.cell(i, j))) { this.banks(i, j); return true; } return false;
  }
  /** places that change while you play: props, walls and clearings laid over the map's own, by name. Not saved here; whoever laid it lays it again after a load */
  /** (lv: the level they are on, the ground when left out) */ overs = new Map<string, any>();
  overlay(id: string, o: any) { const old = this.overs.get(id); if (!old && !o) return; if (o) this.overs.set(id, o); else this.overs.delete(id); const xs: number[] = [], ys: number[] = []; for (const v of [old, o]) if (v) { for (const p of v.props || []) { xs.push(p.x - 3, p.x + 3); ys.push(p.y - 3, p.y + 3); } for (const e of v.edges || []) { xs.push(e[0], e[0] + 1); ys.push(e[1], e[1] + 1); } if (v.hide) for (const h of [v.hide].flat()) { xs.push(h.x0, h.x1); ys.push(h.y0, h.y1); } } if (!xs.length) return; const x0 = xs.reduce((a, b) => Math.min(a, b)), x1 = xs.reduce((a, b) => Math.max(a, b)), y0 = ys.reduce((a, b) => Math.min(a, b)), y1 = ys.reduce((a, b) => Math.max(a, b)); if (o) o.box = [x0, y0, x1, y1]; if (this.wx > 1e8 || x1 < this.wx || y1 < this.wy || x0 > this.wx + WT || y0 > this.wy + WT) return;
    this.fill(false); if (!this.gfx) return; for (let j = Math.floor(y0 / CH); j <= y1 / CH; j++) for (let i = Math.floor(x0 / CH); i <= x1 / CH; i++) for (const l of new Set([old?.lv || 0, o?.lv || 0])) { const k = i + ',' + j + at(l); if (this.meshes.has(k) && !this.queue.includes(k)) this.queue.unshift(k); } }
  /** The map itself has changed inside this box, as it does in an editor: ask for its cells again and rebuild what is in view. */
  refresh(x0: number, y0: number, x1: number, y1: number) { for (let j = Math.floor(y0 / CELL); j <= y1 / CELL; j++) for (let i = Math.floor(x0 / CELL); i <= x1 / CELL; i++) this.cells.delete(i + ',' + j); if (this.wx > 1e8 || x1 < this.wx || y1 < this.wy || x0 > this.wx + WT || y0 > this.wy + WT) return; this.fill(false); if (!this.gfx) return; const Q = new Set(this.queue); for (const k of this.meshes.keys()) { const { cx, cy } = keyAt(k); if ((cx + 1) * CH >= x0 && cx * CH <= x1 && (cy + 1) * CH >= y0 && cy * CH <= y1) Q.add(k); } this.queue = [...Q]; }
  private hid(x: number, y: number) { for (const o of this.overs.values()) if (o.hide && (o.lv || 0) === this.cur) for (const h of [o.hide].flat()) if (x >= h.x0 && x < h.x1 && y >= h.y0 && y < h.y1) return true; return false; }
  private lay() { const { wx, wy } = this; for (const o of this.overs.values()) { if ((o.lv || 0) !== this.cur) continue; const b = o.box; if (b && (b[2] < wx || b[3] < wy || b[0] > wx + WT || b[1] > wy + WT)) continue; for (const e of o.edges || []) { const k = this.idx(e[0], e[1]); if (k < 0) continue; const ci = Math.floor(e[0] / CELL), cj = Math.floor(e[1] / CELL), n = (e[1] - cj * CELL) * CELL + e[0] - ci * CELL; if (this.edits[ci + ',' + cj + at(this.cur)]?.[e[2] === 'n' ? n : -n - 1] !== undefined) continue; (e[2] === 'n' ? this.wn : this.ww)[k] = e[3]; } for (const p of o.props || []) if (p.x >= wx && p.x < wx + WT && p.y >= wy && p.y < wy + WT && this.live(p)) this.addProp({ rot: 0, ...p }); for (const s of o.spots || []) this.spots.push({ ...s }); } }
  fill(all: boolean) {
    const { wx, wy } = this; this.buildings.clear(); this.tops.clear(); this.stairs = []; this.version++; const back = this.cur;
    const c0 = Math.floor(wx / CELL), d0 = Math.floor(wy / CELL), c1 = Math.floor((wx + WT - 1) / CELL), d1 = Math.floor((wy + WT - 1) / CELL), cells: Cell[] = [], floors = new Set([0, this.level]);
    for (let cj = d0; cj <= d1; cj++) for (let ci = c0; ci <= c1; ci++) { const c: any = this.cell(ci, cj), fresh = !c.met; c.met = 1; if (fresh) this.onCell(c); cells.push(c); for (const b of c.buildings) this.buildings.set(b.id, b); for (const l in c.floors) floors.add(+l);
      for (const s of (c.stairs || []) as Stair[]) { const len = s.len || 4, w = s.w || 1, ns = s.up === 'n' || s.up === 's'; floors.add(s.lv).add(s.lv + 1); this.stairs.push({ x: ci * CELL + s.x, y: cj * CELL + s.y, w: ns ? w : len, h: ns ? len : w, lv: s.lv, ux: s.up === 'e' ? 1 : s.up === 'w' ? -1 : 0, uy: s.up === 's' ? 1 : s.up === 'n' ? -1 : 0, len }); } }
    for (const l of [...this.layers.keys()]) if (!floors.has(l) && l !== back) this.layers.delete(l);
    this.lost = false; for (const _ in this.gone) { this.lost = true; break; } const order = [...floors].sort((a, b) => a - b); for (const l of order) { this.use(l); this.fillLevel(l, cells); } this.lost = true;
    for (const l of order) { this.use(l); this.lightLevel(l); } this.use(back);
    if (!this.gfx) return; const want = new Set<string>(); for (let j = 0; j < WC; j++) for (let i = 0; i < WC; i++) for (const l of order) if (!l || this.anything(l, i, j)) want.add((wx / CH + i) + ',' + (wy / CH + j) + at(l));
    for (const [k, m] of this.meshes) if (!want.has(k)) { this.gfx.meshFree(m); this.meshes.delete(k); const q = this.markMeshes.get(k); if (q) { this.gfx.meshFree(q); this.markMeshes.delete(k); } } const due = new Set(this.queue); this.queue = [...want].filter(k => all || !this.meshes.has(k) || due.has(k)); this.fresh = true; const px = wx / CH + 2, py = wy / CH + 2; this.queue.sort((a, b) => { const d = (s: string) => { const { cx, cy, lv } = keyAt(s); return Math.abs(cx - px) + Math.abs(cy - py) + Math.abs(lv - this.level) * .1; }; return d(a) - d(b); });
  }
  private anything(l: number, i: number, j: number) { return this.at(l, () => { for (let y = j * CH; y < (j + 1) * CH; y++) for (let k = y * WT + i * CH, e = k + CH; k < e; k++) if (this.mat[k] !== VOID || this.wn[k] || this.ww[k]) return true; return false; }); }
  private fillLevel(l: number, cells: Cell[]) {
    const { wx, wy } = this; this.props = []; this.trees = []; this.decals = []; this.spots = []; this.lights = []; this.ramps.clear(); const hollow: number[] = []; this.cols.fill(null); if (l) { this.mat.fill(VOID); this.fl.fill(0); this.wn.fill(0); this.ww.fill(0); this.bi.fill(0); }
    for (const cell of cells) { const c: Cell | Floor | undefined = l ? cell.floors?.[l] : cell; if (!c) continue; const bx = cell.ci * CELL, by = cell.cj * CELL;
      const e = l ? extent(c as Floor) : [0, 0, CELL, CELL], x0 = Math.max(wx, bx + e[0]), x1 = Math.min(wx + WT, bx + e[2]), y0 = Math.max(wy, by + e[1]), y1 = Math.min(wy + WT, by + e[3]), ids = cell.buildings.map(b => b.id), n = x1 - x0, rows = y1 - y0; if (n > 0 && rows > 0) { const from = (y0 - by) * CELL + x0 - bx, to = (y0 - wy) * WT + x0 - wx; for (const [a, b] of [[c.mat, this.mat], [c.fl, this.fl], [c.wn, this.wn], [c.ww, this.ww]]) block(words(a), words(b), from >> 2, to >> 2, n >> 2, rows); names(c.bid, this.bi, from, to, n, rows, ids);
        if (l > 0) for (let y = 0; y < rows; y++) for (let i = 0, last = 0, k = to + y * WT, q = from + y * CELL; i < n; i++) { const id = this.bi[k + i]; if (id && id !== last && c.fl[q + i] & 1) this.tops.set(last = id, l); } }
      // what has come down: open sky where the roof was, nothing at all higher up
      const F = l < 0 ? undefined : this.falls[cell.ci + ',' + cell.cj], down = (p: any) => F ? F[Math.floor(p.y) * CELL + Math.floor(p.x)] : 0; if (F) for (let y = Math.max(wy, by); y < Math.min(wy + WT, by + CELL); y++) for (let x = Math.max(wx, bx); x < Math.min(wx + WT, bx + CELL); x++) { const f = F[(y - by) * CELL + x - bx]; if (!f || l < f - 1) continue; const k = (y - wy) * WT + x - wx; if (l >= f) { this.mat[k] = VOID; this.fl[k] = 0; this.bi[k] = 0; hollow.push(k); } else if (this.fl[k] & 1) this.fl[k] = this.fl[k] & ~1 | OPEN; }
      const lost = (p: any) => { const f = down(p); return f > 0 && (l >= f || l === f - 1 && HANGS.has(p.k)); };
      const inW = (p: any) => { const X = p.x + bx, Y = p.y + by; return X >= wx && X < wx + WT && Y >= wy && Y < wy + WT; };
      const hides = [...this.overs.values()].some(o => o.hide); for (const p of c.props) if (inW(p) && this.live(p) && !(F && lost(p)) && !(hides && this.hid(p.x + bx, p.y + by))) this.addProp({ ...p, x: p.x + bx, y: p.y + by });
      if (!l) for (const t of cell.trees) if (inW(t) && !(hides && this.hid(t.x + bx, t.y + by)) && !this.nature?.gone(t.x + bx, t.y + by)) { const X = t.x + bx, Y = t.y + by; this.trees.push({ ...t, x: X, y: Y }); if (this.nature ? !this.nature.soft(t.k) : SOLID.has(t.k)) { const r = .2 * (t.s || 1); this.addBox({ x0: X - r, y0: Y - r, x1: X + r, y1: Y + r, h: 3 }); } }
      for (const d of c.decals || []) if (inW(d) && !(F && lost(d))) this.decals.push({ ...d, x: d.x + bx, y: d.y + by }); for (const s of c.spots || []) if (this.live(s) && !(F && lost(s))) this.spots.push({ ...s, x: s.x + bx, y: s.y + by }); }
    this.lay(); for (const p of this.laid) if ((p.lv || 0) === l && p.x >= wx && p.x < wx + WT && p.y >= wy && p.y < wy + WT) this.show(p);
    // walls that stood on a floor that is gone, and with nothing left on the other side either
    for (const k of hollow) for (const [E, i, o] of [[this.wn, k, k - WT], [this.ww, k, k - 1], [this.wn, k + WT, k + WT], [this.ww, k + 1, k + 1]] as const) if (i < WT * WT && (o < 0 || this.mat[o] === VOID)) E[i] = 0; if (!l) this.nature?.laid(this);
    // stairs: open floor above, and sides that nobody can step through
    const side = (E: Uint8Array, x: number, y: number) => { const k = this.idx(x, y); if (k >= 0 && !E[k]) E[k] = SIDE; };
    for (const r of this.stairs) if (r.lv === l || r.lv === l - 1) { const up = r.lv < l; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const k = this.idx(x, y); if (k < 0) continue; this.ramps.set(k, r); if (up) { this.fl[k] |= HOLE; if (this.mat[k] === VOID) this.mat[k] = T.concrete; } }
      // up is the open end on the upper level, down on the lower one
      const ox = up ? r.ux : -r.ux, oy = up ? r.uy : -r.uy; for (let x = r.x; x < r.x + r.w; x++) { if (oy !== -1) side(this.wn, x, r.y); if (oy !== 1) side(this.wn, x, r.y + r.h); } for (let y = r.y; y < r.y + r.h; y++) { if (ox !== -1) side(this.ww, r.x, y); if (ox !== 1) side(this.ww, r.x + r.w, y); } }
  }
  private lightLevel(l: number) {
    if (l < 0) return; if (!l) for (const b of this.buildings.values()) if (b.sign?.lit && this.signUp(b)) this.lights.push({ x: b.x + b.w / 2, y: b.y + b.h + 1, z: 2.6, r: 6, c: col(b.sign.col), i: .9, kind: 'sign', bid: 0, key: 's' + b.id });
    for (const b of this.buildings.values()) if (!l || (this.tops.get(b.id) || 0) >= l) for (const d of [0, 1]) { const L = d ? b.h : b.w; let a = -1; for (let i = 0; i <= L; i++) { const k = i < L ? d ? this.idx(b.x + b.w, b.y + i) : this.idx(b.x + i, b.y + b.h) : -1, c = k < 0 ? 0 : d ? this.ww[k] : this.wn[k], w = c === 2; if (w && a < 0) a = i; if ((!w || i - a > 4) && a >= 0) { const m = (a + i) / 2, X = d ? b.x + b.w + .5 : b.x + m, Y = d ? b.y + m : b.y + b.h + .5; this.lights.push({ x: X, y: Y, z: 1.45, r: 4.6, c: [1, .66, .28], i: .75, kind: 'window', bid: b.id, wk: Math.floor(((d ? Y : X) % 32 + 32) % 32 / 2) + l * 16, key: 'w' + b.id + '_' + d + a + at(l) }); a = w ? i : -1; } } }
  }
  pkey(p: any) { return p.k + Math.round(p.x * 4) + '_' + Math.round(p.y * 4) + at(this.cur); }
  /** what to add to a key of your own for something on the level in use: nothing on the ground */ get tag() { return at(this.cur); }
  /** whether anything on this map is gone for good. Looked up once for a whole window, since a name for every prop takes longer than all the rest */ private lost = true;
  /** Things that were put down while playing and belong to no map: modules/loose lays them here. A thing is a prop that knows its level `lv`; with `m`, a frame, it may lie at any angle, `parts` replaces the boxes of its kind, and `box` says what it blocks. Not saved here */
  laid = new Set<any>();
  put(p: any) { this.laid.add(p); this.at(p.lv || 0, () => { if (this.idx(Math.floor(p.x), Math.floor(p.y)) >= 0 && !this.props.includes(p)) { this.show(p); this.version++; this.redo(p.x, p.y); } }); }
  take(p: any) { if (this.laid.delete(p)) this.at(p.lv || 0, () => { const i = this.props.indexOf(p); if (i < 0) return; this.props.splice(i, 1); if (p.box) this.dropBox(p.box); this.version++; this.redo(p.x, p.y); }); }
  private show(p: any) { this.props.push(p); if (p.box) this.addBox(p.box); }
  /** builds the picture of this place again, on the level in use */ private redo(x: number, y: number) { const q = this.chunkAt(x, y); if (this.gfx && this.meshes.has(q) && !this.queue.includes(q)) this.queue.unshift(q); }
  private chunkAt(x: number, y: number) { return Math.floor(x / CH) + ',' + Math.floor(y / CH) + at(this.cur); }
  /** is the picture of this place still waiting to be built? */ stale(x: number, y: number) { return this.queue.includes(this.chunkAt(x, y)); }
  dropBox(b: Box) { for (let y = Math.floor(b.y0); y <= Math.floor(b.y1); y++) for (let x = Math.floor(b.x0); x <= Math.floor(b.x1); x++) { const k = this.idx(x, y), c = k >= 0 ? this.cols[k] : null, n = c ? c.indexOf(b) : -1; if (n >= 0) c!.splice(n, 1); } }
  /** removes a prop for good */
  breakProp(p: any) { if (this.laid.has(p)) { this.take(p); p.lost?.(); } else this.lift(p); }
  /** takes a prop of the map away without breaking it, for good: it goes on as something else, in somebody's hands or rolling down the street */
  lift(p: any) { this.gone[this.pkey(p)] = 1; const i = this.props.indexOf(p); if (i < 0) return; this.props.splice(i, 1); const S = p.s || 1; for (let y = Math.floor(p.y - 5 * S); y <= p.y + 5 * S; y++) for (let x = Math.floor(p.x - 5 * S); x <= p.x + 5 * S; x++) { const k = this.idx(x, y), c = k >= 0 ? this.cols[k] : null; if (c) { const n = c.findIndex(b => b.p === p); if (n >= 0) c.splice(n, 1); } } this.version++; const q = Math.floor(p.x / CH) + ',' + Math.floor(p.y / CH) + at(this.cur); if (this.gfx && this.meshes.has(q) && !this.queue.includes(q)) this.queue.unshift(q); }
  addProp(p: any) { if (this.lost && this.gone[this.pkey(p)]) return; this.props.push(p); const D = PROPS[p.k]; if (!D) return; const S = p.s || 1, r = ((p.rot % 4) + 4) % 4; if (!D.soft && D.hw > 0) { const hx = (r & 1 ? D.hd : D.hw) * S, hy = (r & 1 ? D.hw : D.hd) * S; this.addBox({ x0: p.x - hx, y0: p.y - hy, x1: p.x + hx, y1: p.y + hy, h: D.h * S, p }); }
    if (D.light) { const l = D.light, fy = (l.fy || 0) * S, dx = [0, -1, 0, 1][r] * fy, dy = [1, 0, -1, 0][r] * fy, k = this.idx(Math.floor(p.x), Math.floor(p.y)); this.lights.push({ x: p.x + dx, y: p.y + dy, z: l.z, r: l.r, c: l.c, i: l.i, kind: l.kind, bid: k >= 0 ? this.bi[k] : 0, key: 'p' + Math.round(p.x * 8) + '_' + Math.round(p.y * 8) + at(this.cur) }); } }
  addBox(b: Box) { for (let y = Math.floor(b.y0); y <= Math.floor(b.y1); y++) for (let x = Math.floor(b.x0); x <= Math.floor(b.x1); x++) { const k = this.idx(x, y); if (k >= 0) (this.cols[k] ||= []).push(b); } }
  /** build queued chunk meshes, a few per frame */
  /** the window has just moved, which was work enough for one frame */ private fresh = false;
  /** gives back what the graphics card holds. A world is of no use after this */
  free() { for (const L of [this.meshes, this.markMeshes]) { for (const m of L.values()) this.gfx?.meshFree(m); L.clear(); } this.queue = []; this.gfx?.rows.clear(); }
  /** builds the ground at a place again, for something that has changed there: first in the row unless it can wait */
  redraw(x: number, y: number, later = false) { const q = Math.floor(x / CH) + ',' + Math.floor(y / CH) + at(this.cur); if (this.gfx && this.meshes.has(q) && !this.queue.includes(q)) later ? this.queue.push(q) : this.queue.unshift(q); }
  pump(n = 1) { if (this.fresh) { this.fresh = false; return; } if (this.gfx && this.markQ.size) { for (const k of this.markQ) if (this.meshes.has(k)) this.markMesh(k); this.markQ.clear(); } while (n-- > 0 && this.queue.length && this.gfx) this.mesh(this.queue.shift()!); }
  mesh(k: string) { const { cx, cy, lv } = keyAt(k), { m, mat } = this.at(lv, () => buildChunk(this, cx, cy)), old = this.meshes.get(k); if (old) this.gfx!.meshFree(old); this.meshes.set(k, this.gfx!.meshCreate(m.ab, m.q, mat, cx * CH, cy * CH, lv)); this.markMesh(k); }
  private markMesh(k: string) { const g = this.gfx!, old = this.markMeshes.get(k); if (old) { g.meshFree(old); this.markMeshes.delete(k); } if (!this.marks[k]) return; const { cx, cy, lv } = keyAt(k), m = this.at(lv, () => buildMarks(this, cx, cy, this.marks[k])); this.markMeshes.set(k, g.meshCreate(m.ab, m.q, new Uint8Array((CH + 2) * (CH + 2) * 2), cx * CH, cy * CH, lv)); }
  setPower(on: boolean) { if (on === this.power) return; this.power = on; this.version++; this.queue = [...new Set([...this.queue, ...this.meshes.keys()])]; }
  setStage(n: number) { if (n === this.stage) return; this.stage = n; if (this.wx < 1e8) this.fill(true); }
  // ---- questions
  material(x: number, y: number) { const k = this.idx(Math.floor(x), Math.floor(y)); if (k < 0) return T.grass; const m = this.mat[k]; if (m === VOID) return T.concrete; return (this.land as any).like?.[m] ?? m; }
  indoor(x: number, y: number) { const k = this.idx(Math.floor(x), Math.floor(y)); return k >= 0 && (this.fl[k] & 1) === 1; }
  building(x: number, y: number) { const k = this.idx(Math.floor(x), Math.floor(y)); return k < 0 ? null : this.bAt(k); }
  /** half metres from a tile of water to the bank, 0 on land */ bank(x: number, y: number) { const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL); return this.banks(ci, cj)[(y - cj * CELL) * CELL + x - ci * CELL]; }
  /** the same for a whole cell, for whoever asks about many tiles: row after row, CELL wide */ banks(ci: number, cj: number) { return shoreOf(this.cell(ci, cj), (i, j) => this.cell(i, j)); }
  /** metres from a place in the water to the nearest bank, up to 15; 0 on land. Pools in cellars and on roofs count as shallow */
  shore(x: number, y: number) { const X = Math.floor(x), Y = Math.floor(y), k = this.idx(X, Y); if (k < 0 || this.mat[k] !== T.water) return 0; if (this.cur) return 1; const u = x - .5, v = y - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return Math.max(.05, ((this.bank(i, j) * (1 - a) + this.bank(i + 1, j) * a) * (1 - b) + (this.bank(i, j + 1) * (1 - a) + this.bank(i + 1, j + 1) * a) * b) / 2); }
  buildingById(id: number) { return this.buildings.get(id) || null; }
  edge(x: number, y: number, d: 'n' | 'w') { const k = this.idx(x, y); return k < 0 ? 0 : d === 'n' ? this.wn[k] : this.ww[k]; }
  /** told before a piece is set, for whoever keeps something about it: see signs.ts */ onEdge?: (x: number, y: number, d: 'n' | 'w', code: number) => void;
  setEdge(x: number, y: number, d: 'n' | 'w', code: number) { this.onEdge?.(x, y, d, code); const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL), c = this.cell(ci, cj), i = (y - cj * CELL) * CELL + x - ci * CELL, k = this.idx(x, y), f = this.cur ? c.floors?.[this.cur] : c; if (f) (d === 'n' ? f.wn : f.ww)[i] = code; if (k >= 0) (d === 'n' ? this.wn : this.ww)[k] = code; (this.edits[ci + ',' + cj + at(this.cur)] ||= {})[d === 'n' ? i : -i - 1] = code; const S = this.scars[ci + ',' + cj + at(this.cur)]; if (S) delete S[d === 'n' ? i : -i - 1]; this.version++;
    if (this.gfx) { const s = new Set<string>(); for (const [a, b] of [[0, 0], [-1, 0], [0, -1]]) { const q = Math.floor((x + a) / CH) + ',' + Math.floor((y + b) / CH) + at(this.cur); if (this.meshes.has(q)) s.add(q); } for (const q of s) if (!this.queue.includes(q)) this.queue.unshift(q); } }
  find(tag: string, x = 0, y = 0): Spot | null { let b: Spot | null = null, bd = 1e18; for (const s of this.spots) if (s.tag === tag) { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; b = s; } } return b; }
  findProp(k: string, x: number, y: number, r: number) { let b: any = null, bd = r * r; for (const s of this.props) if (s.k === k) { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; b = s; } } return b; }
  onGate?: (x: number, y: number) => void;
  slide(x: number, y: number, r: number, o: any = {}) { let hit = false; const n = Math.ceil(r); for (let it = 0; it < 3; it++) { let mv = false; const tx = Math.floor(x), ty = Math.floor(y); const push = (x0: number, y0: number, x1: number, y1: number) => { const cx = clamp(x, x0, x1), cy = clamp(y, y0, y1); let dx = x - cx, dy = y - cy, d = hyp(dx, dy); if (d >= r) return; if (d < 1e-5) { const l = x - x0, q = x1 - x, u = y - y0, w = y1 - y, m = Math.min(l, q, u, w); if (m === l) x = x0 - r; else if (m === q) x = x1 + r; else if (m === u) y = y0 - r; else y = y1 + r; } else { x = cx + dx / d * r; y = cy + dy / d * r; } mv = hit = true; };
      for (let j = ty - n; j <= ty + n; j++) for (let i = tx - n; i <= tx + n; i++) { const k = this.idx(i, j); if (k < 0) continue; const a = this.wn[k], b = this.ww[k]; if (a === 14 && o.car) { this.setEdge(i, j, 'n', 5); this.onGate?.(i, j); } else if (MOVE[a]) push(i, j - .07, i + 1, j + .07); if (b === 14 && o.car) { this.setEdge(i, j, 'w', 5); this.onGate?.(i, j); } else if (MOVE[b]) push(i - .07, j, i + .07, j + 1); if ((this.mat[k] === T.water || this.mat[k] === VOID) && !o.fly) push(i, j, i + 1, j + 1); const c = this.cols[k]; if (c) for (const q of c) push(q.x0, q.y0, q.x1, q.y1); } if (!mv) break; } return { x, y, hit }; }
  blocked(x: number, y: number, r = .3) { return this.slide(x, y, r).hit; }
  /** distance along a ray to the first thing that blocks sight */
  cast(x: number, y: number, dx: number, dy: number, max: number, tab = SIGHT) { if (Number.isNaN(x + y + dx + dy)) return 0; /* a broken number would never get anywhere, and the page would stand still for good */ let i = Math.floor(x), j = Math.floor(y); const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ax = Math.abs(1 / (dx || 1e-9)), ay = Math.abs(1 / (dy || 1e-9)); let tx = (dx > 0 ? i + 1 - x : x - i) * ax, ty = (dy > 0 ? j + 1 - y : y - j) * ay; const { wx, wy, wn, ww } = this; for (; ;) { if (tx < ty) { if (tx > max) return max; const k = dx > 0 ? i + 1 : i, a = k - wx, b = j - wy; if (a < 0 || b < 0 || a >= WT || b >= WT) return max; if (tab[ww[b * WT + a]]) return tx; i += sx; tx += ax; } else { if (ty > max) return max; const k = dy > 0 ? j + 1 : j, a = i - wx, b = k - wy; if (a < 0 || b < 0 || a >= WT || b >= WT) return max; if (tab[wn[b * WT + a]]) return ty; j += sy; ty += ay; } } }
  ray(x: number, y: number, tx: number, ty: number) { const d = hyp(tx - x, ty - y); return d < .01 || this.cast(x, y, (tx - x) / d, (ty - y) / d, d) >= d - .01; }
  /** like cast, but tall props stop it too: for bullets */
  castShot(x: number, y: number, dx: number, dy: number, max: number) { let m = this.cast(x, y, dx, dy, max); for (let t = .7; t < m; t += .25) { const X = x + dx * t, Y = y + dy * t, k = this.idx(Math.floor(X), Math.floor(Y)), c = k >= 0 ? this.cols[k] : null; if (c) for (const b of c) if (b.h > 1.15 && X > b.x0 && X < b.x1 && Y > b.y0 && Y < b.y1) return t; } return m; }
  clearWalk(x: number, y: number, tx: number, ty: number) { const d = hyp(tx - x, ty - y); if (d < .01) return true; if (this.cast(x, y, (tx - x) / d, (ty - y) / d, d, MOVE) < d - .01) return false; const n = Math.ceil(d * 2); for (let i = 1; i < n; i++) { const k = this.idx(Math.floor(x + (tx - x) * i / n), Math.floor(y + (ty - y) * i / n)); if (k < 0 || this.solidTile(k)) return false; } return true; }
  /** how far one sees from a light, or with the player's eyes, in n directions. Exactly on a corner of the tiles it goes ray by ray */
  polar(l: { x: number; y: number; r: number }, out: Float32Array, o: number, n = 512) {
    const { x, y, r } = l, X = x - this.wx, Y = y - this.wy; if (X > 0 && Y > 0 && X < WT && Y < WT && (X !== Math.floor(X) || Y !== Math.floor(Y))) { let q = this.sights.get(this.wn); if (!q) this.sights.set(this.wn, (q = new Sight(WT, this.wn, this.ww, SIGHT))); q.around(X, Y, r, out, o, n, this.version); return; }
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2831853; out[o + i] = this.cast(x, y, Math.cos(a), Math.sin(a), r); }
  }
  /** by the walls of a level, since each has its own */ private sights = new WeakMap<Uint8Array, Sight>();
  /** tiles of the player's level where the water is too deep to choose that way, or null: see modules/water */ deep: Uint8Array | null = null;
  solidTile(k: number) { if (this.mat[k] === T.water || this.mat[k] === VOID || this.deep !== null && this.deep[k] && this.cur === this.level) return true; const c = this.cols[k]; if (!c) return false; const i = k % WT + this.wx + .5, j = Math.floor(k / WT) + this.wy + .5; for (const b of c) if (i > b.x0 - .25 && i < b.x1 + .25 && j > b.y0 - .25 && j < b.y1 + .25) return true; return false; }
  /** flood fill of walking distance from a point; used by foes to come around corners */
  flow(x: number, y: number, max: number, out: Uint16Array, open = false) { out.fill(65535); const s = this.idx(Math.floor(x), Math.floor(y)); if (s < 0) return; const q = new Int32Array(WT * WT); let h = 0, t = 0; q[t++] = s; out[s] = 0; const bl = (c: number) => MOVE[c] && !(open && (c === 4 || c === 14 || c === 11)) && !(!open && (c === 4 || c === 6 || c === 9 || c === 3 || c === 2)); while (h < t) { const k = q[h++], d = out[k]; if (d >= max) continue; const i = k % WT, j = (k / WT) | 0; if (i > 0 && !bl(this.ww[k]) && out[k - 1] === 65535 && !this.solidTile(k - 1)) { out[k - 1] = d + 1; q[t++] = k - 1; } if (i < WT - 1 && !bl(this.ww[k + 1]) && out[k + 1] === 65535 && !this.solidTile(k + 1)) { out[k + 1] = d + 1; q[t++] = k + 1; } if (j > 0 && !bl(this.wn[k]) && out[k - WT] === 65535 && !this.solidTile(k - WT)) { out[k - WT] = d + 1; q[t++] = k - WT; } if (j < WT - 1 && !bl(this.wn[k + WT]) && out[k + WT] === 65535 && !this.solidTile(k + WT)) { out[k + WT] = d + 1; q[t++] = k + WT; } } }
  downhill(f: Uint16Array, x: number, y: number) { const i = Math.floor(x), j = Math.floor(y), k = this.idx(i, j); if (k < 0) return null; let b = f[k], r: { x: number; y: number } | null = null; const chk = (dx: number, dy: number, c: number) => { const q = this.idx(i + dx, j + dy); if (q >= 0 && f[q] < b && c !== 1 && c !== 13 && c !== 7 && c !== SIDE) { b = f[q]; r = { x: i + dx + .5, y: j + dy + .5 }; } }; chk(-1, 0, this.ww[k]); if (k + 1 < WT * WT) chk(1, 0, this.ww[k + 1]); chk(0, -1, this.wn[k]); if (k + WT < WT * WT) chk(0, 1, this.wn[k + WT]); return r; }
  pf = new Uint16Array(WT * WT);
  path(x: number, y: number, tx: number, ty: number) { this.flow(tx, ty, 140, this.pf, true); const out: { x: number; y: number }[] = []; let c: { x: number; y: number } | null = { x, y }; for (let i = 0; i < 160; i++) { const n = this.downhill(this.pf, c!.x, c!.y); if (!n) break; out.push(n); c = n; } if (!out.length) return hyp(tx - x, ty - y) < 2 ? [{ x: tx, y: ty }] : null; out.push({ x: tx, y: ty }); const s = [out[0]]; let a = 0; while (a < out.length - 1) { let b = Math.min(out.length - 1, a + 12); while (b > a + 1 && !this.clearWalk(out[a].x, out[a].y, out[b].x, out[b].y)) b--; s.push(out[b]); a = b; } return s; }
}
export { WT };
