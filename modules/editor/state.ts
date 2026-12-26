// The document being edited, with undo. No screen and no mouse in here, so it can be tested without a browser.
// Entries are never changed in place: an edit puts a new entry where the old one was. That makes undo a matter of keeping the older document.
import { unpack } from '../towns/lie';
import type { BuildingDoc, MapDoc, PaintDoc, PatchDoc, PropDoc, SpotDoc, StairDoc, Street, TreeDoc, WallDoc, WaterDoc } from '../towns/types';

/** The lists a person can click on, in the order they lie on top of each other. */
export const LISTS = ['water', 'streets', 'patches', 'buildings', 'walls', 'stairs', 'props', 'trees', 'paint', 'spots'] as const;
export type List = (typeof LISTS)[number];
export interface Entry { water: WaterDoc; streets: Street; patches: PatchDoc; buildings: BuildingDoc; walls: WallDoc; stairs: StairDoc; props: PropDoc; trees: TreeDoc; paint: PaintDoc; spots: SpotDoc }
export type Any = Entry[List];
export interface Ref<L extends List = List> { list: L; it: Entry[L] }
/** x0, y0, x1, y1 in world metres */
export type Box = [number, number, number, number];
/** The lists of a document; one made by layMap() has no stairs of its own. */
export const listOf = <L extends List>(doc: MapDoc, l: L): Entry[L][] => (doc[l] || []) as Entry[L][];
/** the level an entry is on; stairs count for the one they start from */
export const levelOf = (it: any): number => it.lv || 0;
const ALL: Box = [-1e6, -1e6, 1e6, 1e6];

/** The ground an entry takes up. */
export function boxOf(list: List, it: any): Box {
  switch (list) {
    case 'streets': { const w = it.look.half + it.look.walk, X = it.pts.map((p: number[]) => p[0]), Y = it.pts.map((p: number[]) => p[1]), r = it.disc ? w * 2 : w; return [Math.min(...X) - r, Math.min(...Y) - r, Math.max(...X) + r, Math.max(...Y) + r]; }
    case 'water': { const X = it.pts.map((p: number[]) => p[0]), Y = it.pts.map((p: number[]) => p[1]), a = it.rx ?? it.w / 2, b = it.ry ?? it.w / 2; return [Math.min(...X) - a, Math.min(...Y) - b, Math.max(...X) + a, Math.max(...Y) + b]; }
    case 'walls': return it.side === 'n' ? [it.x, it.y, it.x + it.len, it.y] : [it.x, it.y, it.x, it.y + it.len];
    case 'stairs': return [it.x, it.y, it.x + (it.up === 'e' || it.up === 'w' ? 4 : 1), it.y + (it.up === 'e' || it.up === 'w' ? 1 : 4)];
    case 'props': case 'trees': case 'spots': return [it.x - 0.5, it.y - 0.5, it.x + 0.5, it.y + 0.5];
    default: return [it.x, it.y, it.x + it.w, it.y + it.h];
  }
}
/** Moves an entry. Whatever lies on whole tiles stays on whole tiles. */
export function moved<L extends List>(list: L, it: Entry[L], dx: number, dy: number): Entry[L] {
  const o: any = { ...it }, r = (v: number) => Math.round(v * 100) / 100;
  if (o.pts) o.pts = o.pts.map((p: number[]) => [r(p[0] + dx), r(p[1] + dy)]); else { o.x = r(o.x + dx); o.y = r(o.y + dy); }
  if (o.rows) o.rows = o.rows.map((q: number[]) => [q[0] + dx, q[1] + dy, q[2]]); return o;
}
/** Everything that hangs on an entry: the garden and fence of a house, for example. */
export function family(doc: MapDoc, r: Ref): Ref[] {
  if (r.list !== 'buildings') return [r]; const of = 'b' + (r.it as BuildingDoc).id, out: Ref[] = [r];
  for (const l of LISTS) for (const it of listOf(doc, l) as any[]) if (it.of === of) out.push({ list: l, it }); return out;
}
/** Where two documents differ, as boxes. Null when everything may look different. */
export function changes(a: MapDoc, b: MapDoc): Box[] | null {
  if (a === b) return []; if (a.seed !== b.seed || a.cells !== b.cells || a.land !== b.land || a.lie !== b.lie || a.country !== b.country || a.quarters !== b.quarters || a.sites !== b.sites) return null;
  const out: Box[] = []; for (const l of LISTS) if (a[l] !== b[l]) { const A = new Set<any>(a[l] || []), B = new Set<any>(b[l] || []); for (const v of A) if (!B.has(v)) out.push(boxOf(l, v)); for (const v of B) if (!A.has(v)) out.push(boxOf(l, v)); }
  return out;
}
export const joined = (b: Box[]): Box => b.length ? b.reduce((p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]) : ALL;

/** One edit in the making: a copy of the document whose lists are copied when they are first touched. */
export class Draft {
  doc: MapDoc; private own = new Set<string>(); sel: Ref[] = [];
  constructor(base: MapDoc) { this.doc = { ...base }; }
  list<L extends List>(l: L): Entry[L][] { if (!this.own.has(l)) { this.own.add(l); (this.doc as any)[l] = (listOf(this.doc, l) as any[]).slice(); } return this.doc[l] as any; }
  add<L extends List>(l: L, it: Entry[L]): Ref<L> { this.list(l).push(it); const r = { list: l, it }; this.sel.push(r as any); return r; }
  drop(r: Ref) { const L = this.list(r.list) as any[], i = L.indexOf(r.it); if (i >= 0) L.splice(i, 1); }
  /** puts a new entry in the place of an old one */
  swap<L extends List>(r: Ref<L>, it: Entry[L]): Ref<L> { const L = this.list(r.list), i = L.indexOf(r.it); if (i >= 0) L[i] = it; else L.push(it); return { list: r.list, it }; }
  /** entries to change, each once, with their families */
  whole(refs: Ref[]): Ref[] { const seen = new Set<any>(), out: Ref[] = []; for (const r of refs) for (const q of family(this.doc, r)) if (!seen.has(q.it)) { seen.add(q.it); out.push(q); } return out; }
  /** the next free number for a building or a street */
  nextId(l: 'buildings' | 'streets') { let n = 0; for (const b of this.doc[l]) if (b.id > n) n = b.id; return n + 1; }
}
interface Step { doc: MapDoc; sel: Ref[]; label: string }

export class Store {
  sel: Ref[] = []; private past: Step[] = []; private future: Step[] = []; private base: Step | null = null;
  /** called after every change with the places that look different, or null for all of them */ onChange: (where: Box[] | null) => void = () => { };
  /** counts up with every change; the file is saved when it differs from what was saved last */ rev = 0;
  constructor(public doc: MapDoc) { }
  private put(doc: MapDoc, sel: Ref[]) { const was = this.doc; this.doc = doc; this.sel = sel; if (was !== doc) { this.rev++; this.onChange(changes(was, doc)); } }
  /** One edit, one step of undo. What the draft adds or lists in `sel` is selected afterwards. */
  edit(label: string, f: (d: Draft) => void, keep = false) { if (this.base) this.end(); const from: Step = { doc: this.doc, sel: this.sel, label }, d = new Draft(this.doc); f(d); this.past.push(from); if (this.past.length > 200) this.past.shift(); this.future = []; this.put(d.doc, keep ? this.here(d.doc) : d.sel); }
  /** Several edits in a row that undo as one: begin(), any number of show(), then end() or cancel(). Every show() starts again from the document as it was at begin(). */
  begin(label: string) { if (this.base) this.end(); this.base = { doc: this.doc, sel: this.sel, label }; }
  show(f: (d: Draft) => void) { const b = this.base; if (!b) return; const d = new Draft(b.doc); f(d); this.put(d.doc, d.sel); }
  end() { const b = this.base; this.base = null; if (b && b.doc !== this.doc) { this.past.push(b); this.future = []; } }
  cancel() { const b = this.base; this.base = null; if (b) this.put(b.doc, b.sel); }
  get busy() { return !!this.base; }
  private here(doc: MapDoc) { return this.sel.filter((r) => (listOf(doc, r.list) as any[]).includes(r.it)); }
  select(refs: Ref[]) { this.sel = refs; }
  has(it: any) { return this.sel.some((r) => r.it === it); }
  /** the name of the step that would be undone, or null */ get canUndo() { return this.past.at(-1)?.label ?? null; } get canRedo() { return this.future.at(-1)?.label ?? null; }
  undo() { if (this.base) { this.cancel(); return; } const s = this.past.pop(); if (!s) return; this.future.push({ doc: this.doc, sel: this.sel, label: s.label }); this.put(s.doc, s.sel); }
  redo() { const s = this.future.pop(); if (!s) return; this.past.push({ doc: this.doc, sel: this.sel, label: s.label }); this.put(s.doc, s.sel); }
  /** another document altogether; undo starts afresh */
  open(doc: MapDoc) { this.past = []; this.future = []; this.base = null; this.doc = doc; this.sel = []; this.rev++; this.onChange(null); }
}

// ---------- brushes ----------
/** Tiles painted in one stroke, as the rows a patch is made of. */
export class Stroke {
  private t = new Set<string>(); get size() { return this.t.size; }
  /** a round dab of n tiles across, or a square one */
  dab(x: number, y: number, n: number, round = true) { const h = (n - 1) / 2, cx = Math.floor(x - (n % 2 ? 0 : 0.5)), cy = Math.floor(y - (n % 2 ? 0 : 0.5)), a = -Math.floor(h), b = Math.ceil(h); for (let j = a; j <= b; j++) for (let i = a; i <= b; i++) { const u = i - (b + a) / 2, v = j - (b + a) / 2; if (!round || n < 3 || u * u + v * v <= (n / 2) * (n / 2)) this.t.add(cx + i + ',' + (cy + j)); } }
  /** dabs along a line, so a fast hand leaves no gaps */
  line(x0: number, y0: number, x1: number, y1: number, n: number, round = true) { const k = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(0.5, n / 3))); for (let i = 0; i <= k; i++) this.dab(x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k, n, round); }
  addRows(rows: [number, number, number][]) { for (const [x, y, n] of rows) for (let i = 0; i < n; i++) this.t.add(x + i + ',' + y); }
  rows(max = 1e9): [number, number, number][] {
    const by = new Map<number, number[]>(); for (const k of this.t) { const [x, y] = k.split(',').map(Number); if (x < 0 || y < 0 || x >= max || y >= max) continue; const l = by.get(y); if (l) l.push(x); else by.set(y, [x]); }
    const out: [number, number, number][] = []; for (const y of [...by.keys()].sort((a, b) => a - b)) { const X = by.get(y)!.sort((a, b) => a - b); let s = X[0], e = s; for (const x of X.slice(1)) { if (x === e + 1) { e = x; continue; } out.push([s, y, e - s + 1]); s = e = x; } out.push([s, y, e - s + 1]); } return out;
  }
}
/** A patch from rows, with the box around them. */
export function patchOf(mat: string | undefined, rows: [number, number, number][]): PatchDoc { const x0 = Math.min(...rows.map((r) => r[0])), y0 = Math.min(...rows.map((r) => r[1])), x1 = Math.max(...rows.map((r) => r[0] + r[2])), y1 = Math.max(...rows.map((r) => r[1])) + 1; return { ...(mat ? { mat } : {}), x: x0, y: y0, w: x1 - x0, h: y1 - y0, rows }; }
/** An empty map. */
export function blank(o: Partial<MapDoc> = {}): MapDoc { const cells = o.cells || 16, m = cells * 32; return { v: 1, seed: 1, cells, land: 'green', country: { name: 'Open country', region: 'home' }, start: [m, m], home: [m, m], towns: [], quarters: [], water: [], streets: [], patches: [], buildings: [], walls: [], props: [], trees: [], paint: [], spots: [], stairs: [], sites: [], ...o }; }
/** Says what is wrong with a file somebody wants to open, or null. Missing lists are filled in. */
export function mend(d: any): { doc: MapDoc } | { error: string } {
  if (!d || typeof d !== 'object') return { error: 'This is not a map file.' }; if (d.v !== 1) return { error: d.v ? `This map was made with a newer version (${d.v}).` : 'This is not a map file: it has no version number.' };
  if (!(d.cells >= 1 && d.cells <= 512)) return { error: 'The size of the map (cells) has to be from 1 to 512.' };
  const doc: any = { ...blank({ cells: d.cells }), ...d }; for (const l of [...LISTS, 'quarters', 'sites', 'towns']) if (!Array.isArray(doc[l])) return { error: `"${l}" should be a list.` };
  if (doc.lie) { const l = doc.lie, q = l.n * l.n; try { if (!(l.n >= 2 && l.n <= 4096 && l.step > 0) || !Array.isArray(l.looks) || !l.looks.length || [l.clime, l.sea, l.high].some((t) => atob(t).length < 2) || unpack(l.clime, q).some((v) => v >= l.looks.length)) throw 0; } catch { return { error: 'The lie of the land in this file (lie) cannot be read.' }; } } return { doc };
}
