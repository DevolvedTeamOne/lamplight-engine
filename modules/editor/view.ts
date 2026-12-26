// The camera of the editor, and what lies under the mouse.
import { WT } from '../../src/world';
import { PROPS } from '../../src/props';
import { TALL } from '../../src/flora/trees';
import { SCENERY } from '../../src/mesh';
import { VEHICLES } from '../vehicles/data';
import { carOf } from './life';
import { reach } from './make';
import { boxOf, levelOf, listOf, type Any, type Box, type List, type Ref } from './state';
import type { BuildingDoc, MapDoc, PatchDoc } from '../towns/types';

/** pixels for a metre, from far to near */ const ZOOM = [6, 8, 10, 12, 14, 18, 22, 28, 36, 48];
/** how far a point moves along x and y while the line of sight rises one metre */ const RISE = Math.SQRT2 * 0.8660254;
const LOW: Record<string, number> = { corn: 1.6, reed: 1.4, wheat: 1, tomato: 0.9, fern: 0.6, flower: 0.6, grass: 0.8, cabbage: 0.4, pumpkin: 0.4, shroom: 0.3 };
const within = (p: PatchDoc, x: number, y: number) => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h && (!p.rows || p.rows.some((r) => r[1] === Math.floor(y) && x >= r[0] && x < r[0] + r[2]));

/** half sizes and height of a prop as it stands */
export function sizeOfProp(k: string, rot = 0, s = 1): [number, number, number] { const D = PROPS[k]; if (SCENERY[k] && !D?.b.length) return rot & 1 ? [2.2, 0.95, 1.4] : [0.95, 2.2, 1.4]; let hw = 0.25, hd = 0.25, h = 0.4; for (const b of D?.b || []) { hw = Math.max(hw, Math.abs(b[0]) + b[3] / 2); hd = Math.max(hd, Math.abs(b[1]) + b[4] / 2); h = Math.max(h, b[2] + b[5]); } hw = Math.min(hw, 3); hd = Math.min(hd, 3); return rot & 1 ? [hd * s, hw * s, h * s] : [hw * s, hd * s, h * s]; }

export class View {
  x = 0; y = 0; zoom = 1; hour = 13; /** the floor that is being worked on: 0 is the ground, 1 upstairs, -1 the cellar */ level = 0;
  /** the building whose roof is open, and how far */ cut = 0; private k = 0; /** open the roof under the mouse */ peek = true;
  /** where the mouse is */ eye: { x: number; y: number } | null = null;
  constructor(public g: () => any) { }
  get ht() { return ZOOM[this.zoom]; }
  /** Puts the camera where the editor wants it. Called for every frame in place of the game's own camera. */
  apply(dt: number, moved: boolean) {
    const g = this.g(), p = g.player, w = g.world; let z = this.zoom; const W = g.gfx.W, H = g.gfx.H; while (z < ZOOM.length - 1 && (W / 2 + H) / 2 / ZOOM[z] > WT / 2 - 34) z++; this.zoom = z;
    const N = w.land.N * 64; this.x = Math.max(0, Math.min(N, this.x)); this.y = Math.max(0, Math.min(N, this.y));
    g.ht = g.htT = this.ht; g.cam.x = this.x; g.cam.y = this.y; g.cam.z = 0.8; g.hour = this.hour; p.x = this.x; p.y = this.y; p.z = 60; p.vehicle = {}; p.hideIn = true; p.flash = false; /* its lamps are on */ p.inside = this.cut; g.vision.fill(1e5);
    // under the ground no building opens, so the walls in front of the mouse make way as they do for a player
    if (this.level < 0 && this.eye) { p.x = this.eye.x; p.y = this.eye.y; p.z = 0; }
    g.night = Math.max(0, Math.min(1, this.hour > 12 ? (this.hour - 17.9) / 1.6 : (7.2 - this.hour) / 1.5)); Object.assign(g.weather, { rain: 0, wet: 0.1, fog: 0 }); g.deep = [0.5, 0.5, 0.54]; if (moved) w.focus(this.x, this.y);
    this.k = Math.max(0, Math.min(1, this.k + (this.cut ? dt : -dt) * 7)); if (this.cut || this.k > 0) { const keep = this.cut || g.cuts[0]?.id; g.cuts = keep ? [{ id: keep, k: this.k }] : []; } else g.cuts = [];
    for (let n = 0; n < 2; n++) w.pump(1);
  }
  private get org() { const w = this.g().world; return { org: { x: w.wx, y: w.wy }, ht: this.g().ht }; }
  private get scale() { return this.g().gfx.S / (devicePixelRatio || 1); }
  /** a place in the world, as CSS pixels on the screen */
  at(x: number, y: number, z = 0): [number, number] { const q = this.g().gfx.toScreen(x, y, z, this.org), s = this.scale; return [q[0] * s, q[1] * s]; }
  /** the ground under a CSS pixel */
  ground(sx: number, sy: number, z = 0): [number, number] { const s = this.scale, q = this.g().gfx.toWorld(sx / s, sy / s, z, this.org); return [q[0], q[1]]; }
  pan(dx: number, dy: number) { const h = this.ht * this.scale, a = dx / h, b = dy / h * 2; this.x -= (a + b) / 2; this.y -= (b - a) / 2; }
  zoomBy(n: number, sx?: number, sy?: number) { const was = sx === undefined ? null : this.ground(sx, sy!), h0 = this.ht; this.zoom = Math.max(0, Math.min(ZOOM.length - 1, this.zoom + n)); if (was) { const k = 1 - h0 / this.ht; this.x += (was[0] - this.x) * k; this.y += (was[1] - this.y) * k; } }
  /** the box of ground that can be seen */
  seen(): Box { const w = innerWidth, h = innerHeight, c = [this.ground(0, 0), this.ground(w, 0), this.ground(0, h), this.ground(w, h)], X = c.map((p) => p[0]), Y = c.map((p) => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }

  /** A tree, rock or stalk of the open country under a CSS pixel. They are not in the document: the map grows them wherever nothing else lies. */
  wild(doc: MapDoc, sx: number, sy: number): { x: number; y: number; h: number } | null {
    const [gx, gy] = this.ground(sx, sy), w = this.g().world, key = (x: number, y: number) => x.toFixed(1) + ',' + y.toFixed(1), mine = new Set([...doc.trees, ...doc.props].map((t) => key(t.x, t.y))); let best: { x: number; y: number; h: number } | null = null, bz = -1;
    for (let j = Math.floor((gy - 2) / 64); j <= (gy + 10) / 64; j++) for (let i = Math.floor((gx - 2) / 64); i <= (gx + 10) / 64; i++) { if (i < 0 || j < 0 || i >= doc.cells || j >= doc.cells) continue; const c = w.cell(i, j); for (const l of [c.trees, c.props]) for (const t of l) { const x = t.x + i * 64, y = t.y + j * 64; if (Math.abs(x - gx) > 10 || Math.abs(y - gy) > 10 || mine.has(key(x, y)) || this.level || c.fl[Math.floor(t.y) * 64 + Math.floor(t.x)] & 1) continue; const h = l === c.trees ? (TALL[t.k] || LOW[t.k] || 2) * (t.s || 1) : 0.8, r = h > 2 ? 0.8 : 0.5, top = Math.min(h, (x + r - gx) / RISE, (y + r - gy) / RISE), low = Math.max(0, (x - r - gx) / RISE, (y - r - gy) / RISE); if (top >= low && top > bz) { bz = top; best = { x, y, h }; } } }
    return best;
  }
  /** Is an entry on the floor that is being worked on? Roads, water and trees are always on the ground, and stairs join two floors. */
  here(list: List, it: any) { return list === 'stairs' ? it.lv === this.level || it.lv === this.level - 1 : list === 'buildings' ? !this.level || (this.level > 0 ? it.storeys > this.level : (it.cellars || 0) >= -this.level || it.bare === 'all') : levelOf(it) === this.level; }
  /** What stands or lies under a CSS pixel, the front one first. */
  pick(doc: MapDoc, sx: number, sy: number, lists?: List[]): Ref | null {
    const [gx, gy] = this.ground(sx, sy), want = (l: List) => !lists || lists.includes(l); let best: Ref | null = null, bz = -1; const far = (it: { x: number; y: number }, r: number) => Math.abs(it.x - gx) > r || Math.abs(it.y - gy) > r;
    /** the highest point at which the line of sight is inside a box */
    const hit = (x0: number, y0: number, x1: number, y1: number, h: number) => { const top = Math.min(h, (x1 - gx) / RISE, (y1 - gy) / RISE), low = Math.max(0, (x0 - gx) / RISE, (y0 - gy) / RISE); return top >= low ? top : -1; };
    const see = (list: List, it: Any, z: number, bonus = 0) => { if (z >= 0 && z + bonus > bz) { bz = z + bonus; best = { list, it }; } };
    if (want('buildings')) for (const b of doc.buildings) if (!far(b, 60) && this.here('buildings', b)) see('buildings', b, hit(b.x, b.y, b.x + b.w, b.y + b.h, this.level || b.id === this.cut && this.k > 0.3 ? 0.02 : b.H + (b.roof === 'gable' ? 1 : 0)));
    if (want('walls')) for (const w of doc.walls) if (!far(w, 40 + w.len) && w.code && this.here('walls', w)) { const t = 0.3, h = w.code === 6 || w.code === 9 || w.code === 10 ? 1.1 : 2.2; see('walls', w, w.side === 'n' ? hit(w.x, w.y - t, w.x + w.len, w.y + t, h) : hit(w.x - t, w.y, w.x + t, w.y + w.len, h)); }
    if (want('stairs')) for (const s of listOf(doc, 'stairs')) if (!far(s, 14) && this.here('stairs', s)) { const [x0, y0, x1, y1] = boxOf('stairs', s); see('stairs', s, hit(x0, y0, x1, y1, s.lv === this.level ? 1.5 : 0.05)); }
    if (want('props')) for (const p of doc.props) if (!far(p, 14) && this.here('props', p)) { const [a, b, h] = sizeOfProp(p.k, p.rot, p.s); see('props', p, hit(p.x - a, p.y - b, p.x + a, p.y + b, h), 0.1); }
    if (want('trees')) for (const t of doc.trees) if (!far(t, 14) && this.here('trees', t)) { const h = (TALL[t.k] || LOW[t.k] || 2) * t.s, r = h > 2 ? 0.9 : 0.5; see('trees', t, Math.max(hit(t.x - 0.25, t.y - 0.25, t.x + 0.25, t.y + 0.25, h), h > 2 ? hit(t.x - r, t.y - r, t.x + r, t.y + r, h) : -1)); }
    if (want('spots')) for (const s of doc.spots) if (!far(s, 12) && this.here('spots', s)) { const car = carOf(s.tag), v = car ? (VEHICLES as any)[car] : null, r = v ? Math.max(v.L, v.W) / 2.4 : 0.4; see('spots', s, hit(s.x - r, s.y - r, s.x + r, s.y + r, v ? 1.4 : 1.8), 0.2); }
    if (best) return best; if (this.level) { if (want('patches')) for (let i = doc.patches.length - 1; i >= 0; i--) if (this.here('patches', doc.patches[i]) && within(doc.patches[i], gx, gy)) return { list: 'patches', it: doc.patches[i] }; return null; }
    if (want('paint')) for (let i = doc.paint.length - 1; i >= 0; i--) { const p = doc.paint[i]; if (gx >= p.x - 0.1 && gy >= p.y - 0.1 && gx <= p.x + p.w + 0.1 && gy <= p.y + p.h + 0.1) return { list: 'paint', it: p }; }
    if (want('streets')) { let d = 1e9; for (const s of doc.streets) { const b = boxOf('streets', s); if (gx < b[0] || gy < b[1] || gx > b[2] || gy > b[3]) continue; const q = lineDist(s.pts, gx, gy) - reach(s) * (s.disc ? 2 : 1); if (q < 0 && q < d) { d = q; best = { list: 'streets', it: s }; } } if (best) return best; }
    if (want('patches')) for (let i = doc.patches.length - 1; i >= 0; i--) if (!doc.patches[i].lv && within(doc.patches[i], gx, gy)) return { list: 'patches', it: doc.patches[i] };
    if (want('water')) for (const w of doc.water) { const [cx, cy] = w.pts[0]; if (w.rx ? ((gx - cx) / w.rx) ** 2 + ((gy - cy) / (w.ry || w.rx)) ** 2 < 1 : lineDist(w.pts, gx, gy) < w.w / 2) return { list: 'water', it: w }; }
    return null;
  }
  /** the building whose rooms are under a CSS pixel, for opening its roof */
  roofAt(doc: MapDoc, sx: number, sy: number): number { const [x, y] = this.ground(sx, sy), b = doc.buildings.find((q: BuildingDoc) => q.id === this.cut); if (b && x > b.x - 0.5 && y > b.y - 0.5 && x < b.x + b.w + 0.5 && y < b.y + b.h + 0.5) return b.id; const r = this.pick(doc, sx, sy, ['buildings']); return r ? (r.it as BuildingDoc).id : 0; }
}
export function lineDist(p: number[][], x: number, y: number) { if (p.length === 1) return Math.hypot(x - p[0][0], y - p[0][1]); let d = 1e9; for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return d; }
