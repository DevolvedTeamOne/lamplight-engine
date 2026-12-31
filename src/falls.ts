// What comes down when walls are gone. A wide gap in the outer walls takes the roof over it along, and on lower storeys the floors above as well.
// The rule is a plain one: everything over a tile falls when a gap is much nearer to it than any wall that still stands. Stairs hold what they lead to.
// world.falls keeps one byte for each tile, and world.ts lays the level out by it, so the rest of the engine needs no code for it: open sky, no floor, no walls up there.
import type { Building, Impact } from './api';
import { LH } from './api';
import { MATTER } from './matter';
import { R, col, hyp } from './util';
import { VOID, OPEN } from './world';
import { T } from './tex';
import { Scar, matterOf, scarOf, stageOf, unheld, wasOf, type Post } from './damage';

/** x, y and the lowest level that loses what is over it */ export type Tile = [number, number, number];
/** a part of a house that is about to come down */ interface Drop { b: Building; lv: number; tiles: Tile[]; t: number }
interface Bit { x: number; y: number; z: number; vz: number; a: number; va: number; l: number; w: number; h: number; c: number[]; lay: number }
const WALLS = new Set([1, 2, 3, 8, 12]), N = 4096;
/** seconds of dust and creaking before it falls */ const WARN = 1.1;

/** Runs of equal tiles, three numbers each: first tile, how many, level. A whole house takes one run for each of its rows. */
export function packFalls(falls: Record<string, Uint8Array>): Record<string, number[]> {
  const o: Record<string, number[]> = {};
  for (const k in falls) { const F = falls[k], L: number[] = []; for (let i = 0; i < N;) { const v = F[i]; let j = i + 1; while (j < N && F[j] === v) j++; if (v) L.push(i, j - i, v - 1); i = j; } if (L.length) o[k] = L; } return o;
}
export function unpackFalls(saved: any): Record<string, Uint8Array> {
  const o: Record<string, Uint8Array> = {}; if (saved && typeof saved === 'object') for (const k in saved) { const L = saved[k]; if (!Array.isArray(L)) continue; const F = o[k] = new Uint8Array(N); for (let i = 0; i + 2 < L.length; i += 3) F.fill(L[i + 2] + 1, L[i], L[i] + L[i + 1]); } return o;
}

export class Falls {
  /** what has begun to give way and is not down yet */ due: Drop[] = [];
  /** houses and levels to look at again, and when */ private look = new Map<string, number>(); private bits: Bit[] = [];
  /** from a save, until the map around the player is laid out */ private late: { b: number; lv: number; tiles: Tile[] }[] = [];
  constructor(private g: any) {
    g.bus.on('broke', (e: any) => { const p = e.piece; if (!g.breaking || g.breaking.falls === false || e.what !== 'edge' || !p || e.stage < Scar.Open || e.lv < 0) return; const w = g.world; for (const b of [w.building(p.x, p.y), w.building(p.x - +(p.d === 'w'), p.y - +(p.d === 'n'))]) if (b) this.look.set(b.id + '@' + e.lv, g.t + 0.15); });
    g.bus.on('impact', (e: Impact) => { if (g.breaking && g.breaking.falls !== false && e.kind === 'blast') this.punch(e); });
  }
  reset() { this.due = []; this.late = []; this.look.clear(); this.bits = []; }
  /** what is about to fall, for the save. After loading it comes down in the first frame, along with whoever and whatever stands on it */
  save() { return [...this.late, ...this.due.map((d) => ({ b: d.b.id, lv: d.lv, tiles: d.tiles }))]; }
  load(saved: any) { this.reset(); for (const d of Array.isArray(saved) ? saved : []) if (Array.isArray(d?.tiles) && d.tiles.length) this.late.push({ b: +d.b, lv: +d.lv || 0, tiles: d.tiles }); }

  /** Which tiles of a house lose what is over them, by what is left of the walls of one level. */
  reach(b: Building, lv: number): Tile[] {
    const w = this.g.world, top = w.tops.get(b.id) || 0; if (lv < 0 || lv > top) return [];
    return w.at(lv, () => {
      const inside = (x: number, y: number) => { const k = w.idx(x, y); return k >= 0 && w.bi[k] === b.id && (w.fl[k] & (1 | OPEN)) > 0; }, posts: Post[] = [], tiles: [number, number][] = [], out: Tile[] = [];
      for (let y = b.y; y <= b.y + b.h; y++) for (let x = b.x; x <= b.x + b.w; x++) for (const d of ['n', 'w'] as const) {
        const s = inside(x, y), o = d === 'n' ? inside(x, y - 1) : inside(x - 1, y); if (!s && !o) continue; const c = w.edge(x, y, d), gone = stageOf(w.scar(x, y, d)) >= Scar.Open; if (c || gone) posts.push({ x, y, d, outer: s !== o, gone, holds: c === 1 });
      }
      for (let y = b.y - 3; y < b.y + b.h + 3; y++) for (let x = b.x - 3; x < b.x + b.w + 3; x++) if (inside(x, y) || this.above(b, x, y, lv)) tiles.push([x, y]);
      for (const [x, y] of unheld(posts, tiles, lv < top)) { const t = this.tile(b, x, y, lv); if (t) out.push(t); }
      return out;
    });
  }
  /** a balcony or the edge of a roof terrace over this place */
  private above(b: Building, x: number, y: number, lv: number) { const w = this.g.world; for (const l of w.layers.keys()) if (l > lv && w.at(l, () => { const k = w.idx(x, y); return k >= 0 && w.mat[k] !== VOID && w.bi[k] === b.id; })) return true; return false; }
  /** a tile that may fall, or null where stairs hold everything or it is down already */
  private tile(b: Building, x: number, y: number, lv: number): Tile | null {
    const w = this.g.world; for (const r of w.stairs) if (x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h) lv = Math.max(lv, r.lv + 1);
    if (lv > (w.tops.get(b.id) || 0)) return null; const f = w.fallen(x, y); if (f >= 0 && f <= lv) return null; for (const d of this.due) for (const t of d.tiles) if (t[0] === x && t[1] === y && t[2] <= lv) return null; return [x, y, lv];
  }
  /** a big blast right under a roof goes through it */
  private punch(e: Impact) {
    const g = this.g, w = g.world, b = w.building(e.x, e.y); if (!b || w.cur < 0 || !w.indoor(e.x, e.y) || w.cur !== (w.tops.get(b.id) || 0) || b.H - w.cur * LH > 5 || e.dmg < (b.roof === 'gable' ? 80 : 115)) return;
    const r = Math.min(2, (e.r || 3) * 0.36), L: Tile[] = []; for (let y = Math.floor(e.y - r); y <= e.y + r; y++) for (let x = Math.floor(e.x - r); x <= e.x + r; x++) { if (hyp(x + 0.5 - e.x, y + 0.5 - e.y) > r || w.building(x, y) !== b || !w.indoor(x, y)) continue; if (g.breaking.can && !g.breaking.can({ x, y, d: 'n', lv: w.cur, code: 0, matter: 'roof', building: b })) continue; const t = this.tile(b, x, y, w.cur); if (t) L.push(t); }
    if (L.length) this.due.push({ b, lv: w.cur, tiles: L, t: g.t + 0.12 });
  }
  /** height of the ceiling over a level, as the player's level sees it */
  private ceiling(b: Building, lv: number) { return (lv < (this.g.world.tops.get(b.id) || 0) ? (lv + 1) * LH : b.H) - this.g.world.level * LH; }

  /** what a save had about to fall falls now. Its house may go by another number after loading: then it is the one that stands there */
  private wake() {
    const w = this.g.world, L = this.late; this.late = [];
    for (const d of L) {
      if (w.idx(d.tiles[0][0], d.tiles[0][1]) < 0) { this.late.push(d); continue; }
      let b: Building | null = w.buildingById(d.b); for (const [x, y, lv] of d.tiles) for (const l of [lv, lv + 1]) if (!b && w.layers.has(l)) b = w.at(l, () => w.building(x, y)); if (b) this.due.push({ b, lv: d.lv, tiles: d.tiles, t: 0 });
    }
  }
  update(dt: number) {
    if (this.late.length) this.wake();
    const g = this.g, w = g.world, P = g.player; if (w.level > 0 && !(P.fall > 0) && P.anim.k !== 'vault' && !w.solid(P.x, P.y) && w.fallen(P.x, P.y) >= 0) g.floors.drop(); // a save from the moment before
    for (const [k, t] of this.look) { if (g.t < t) continue; this.look.delete(k); const [id, lv] = k.split('@').map(Number), b = w.buildingById(id); if (!b || (g.breaking?.can && !g.breaking.can({ x: b.x, y: b.y, d: 'n', lv, code: 0, matter: 'roof', building: b }))) continue; const tiles = this.reach(b, lv); if (!tiles.length) continue; this.due.push({ b, lv, tiles, t: g.t + WARN }); const [x, y] = tiles[tiles.length >> 1]; g.sound.play(b.roof === 'gable' ? 'wreck.creak.wood' : 'wreck.creak.stone', { x, y }); g.fx.shake(0.25); g.bus.emit('giving', { b, lv, tiles }); }
    for (const d of this.due) { if (g.t >= d.t) continue; const z = this.ceiling(d.b, d.lv) - 0.15; for (let n = Math.min(4, 1 + d.tiles.length / 14); n > 0; n--) if (R.ch(dt * 22)) { const [x, y] = R.pick(d.tiles); g.fx.burst('dust', x + R.f(), y + R.f(), z, 2, { sp: 0.25, up: -1.4, life: 1.1, s: 0.05 }); } if (R.ch(dt * 3)) { const [x, y] = R.pick(d.tiles); g.sound.play('wood.break', { x, y, vol: 0.3, pitch: 0.7 }); } }
    const now = this.due.filter((d) => g.t >= d.t); if (now.length) { this.due = this.due.filter((d) => g.t < d.t); for (const d of now) this.drop(d); }
    for (const q of this.bits) { q.vz -= 15 * dt; q.z += q.vz * dt; q.a += q.va * dt; if (q.z < 0.1) { q.z = -9; if (R.ch(0.5)) g.fx.burst('dust', q.x, q.y, 0.15, 3, { sp: 1.4, s: 0.09 }); } } if (this.bits.length) this.bits = this.bits.filter((q) => q.z > -5);
  }
  private drop(d: Drop) {
    const g = this.g, w = g.world, { b, tiles } = d, low = Math.min(...tiles.map((t) => t[2])), P = g.player, over = new Map<string, number>(tiles.map((t) => [t[0] + ',' + t[1], t[2]])), at = (o: any) => over.get(Math.floor(o.x) + ',' + Math.floor(o.y)), M = MATTER[matterOf(1, null, b)] || MATTER.wood;
    // everybody who stood higher up comes down with it, and so does what lay there
    const moved = new Map<number, Record<string, any[]>>(), top = Math.max(...w.levels);
    for (let l = low + 1; l <= top; l++) g.floors.on(l, () => { for (const k of ['foes', 'people', 'animals', 'bodies', 'drops'] as const) for (const o of [...g[k]]) { const to = at(o); if (to === undefined || to >= l || o.z > 1) continue; g[k].splice(g[k].indexOf(o), 1); o.fell = l - to; const m = moved.get(to) || {}; (m[k] ||= []).push(o); moved.set(to, m); } });
    // the last bits of wall over the gap go too: nothing is left for them to hold on to
    for (const [x, y, lv] of tiles) w.at(lv, () => { for (const [i, j, e] of [[x, y, 'n'], [x, y, 'w'], [x, y + 1, 'n'], [x + 1, y, 'w']] as const) { const s = w.scar(i, j, e); if (stageOf(s) === Scar.Open && WALLS.has(wasOf(s))) { w.setEdge(i, j, e, 0); w.setScar(i, j, e, scarOf(wasOf(s), Scar.Razed)); } } });
    this.frames(tiles);
    const z = this.ceiling(b, d.lv); w.fall(tiles, b);
    for (const [lv, m] of moved) g.floors.on(lv, () => { for (const k in m) for (const o of m[k]) { o.lv = lv; o.path = null; o.ground = 0; g[k].push(o); if (k !== 'bodies' && k !== 'drops') this.hurt(o, o.fell * o.fell * 14); } });
    // whoever stood below
    const dmg = (b.roof === 'gable' ? 34 : 48) * (1 + ((w.tops.get(b.id) || 0) - d.lv) * 0.5); for (const lv of new Set(tiles.map((t) => t[2]))) g.floors.on(lv, () => { for (const o of [...g.foes, ...g.people, ...g.animals]) if (!o.dead && !o.riding && !o.fell && at(o) === lv) this.hurt(o, dmg * R.r(0.8, 1.2)); g.fx.fires = g.fx.fires.filter((f: any) => at(f) !== lv || R.ch(0.5)); });
    for (const m of moved.values()) for (const k in m) for (const o of m[k]) delete o.fell; const mine = at(P); if (mine !== undefined && !g.cut) { if (P.lv > mine) { P.anim = { k: 'none', t: 0, d: 1 }; g.floors.drop(); } else if (P.lv === mine && !P.vehicle?.fly) g.hurtPlayer(Math.min(60, dmg), null, 'crush'); }
    // the noise and the look of it
    const mid = tiles.reduce((s, t) => [s[0] + (t[0] + 0.5) / tiles.length, s[1] + (t[1] + 0.5) / tiles.length], [0, 0]), k = Math.min(1, tiles.length / 40), floor = Math.max(0, d.lv - w.level) * LH; g.sound.play(tiles.length > 20 ? 'wreck.fall' : 'wreck.fall.small', { x: mid[0], y: mid[1], vol: 0.75 + k * 0.25 });
    const far = hyp(P.x - mid[0], P.y - mid[1]); if (far < 40) { g.fx.shake((0.35 + k * 0.6) * (1 - far / 50)); g.fx.rumble(0.8, 0.5, 300); } g.floors.on(d.lv, () => g.noise(mid[0], mid[1], 26 + k * 20, 'crash'));
    const wood = b.roof === 'gable' ? [col('#8a6238'), col('#5d412c'), col(b.roofCol)] : [col(M.col[0]), col('#6d6c78'), col(b.roofCol)], few = Math.min(1, 46 / tiles.length); for (const [x, y] of tiles) { if (R.f() < few) g.fx.burst('dust', x + 0.5, y + 0.5, floor + 0.4, 5, { sp: 2.6, up: 1.5, s: 0.14, life: 1.7 }); for (let n = 0; n < 3; n++) if (this.bits.length < 220) this.bits.push({ x: x + R.f(), y: y + R.f(), z: z + R.r(-0.2, 0.3), vz: R.r(-1.5, 0.3), a: R.r(0, 6), va: R.r(-3, 3), l: R.r(0.3, b.roof === 'gable' ? 1.5 : 0.8), w: R.r(0.1, b.roof === 'gable' ? 0.16 : 0.6), h: R.r(0.07, 0.16), c: R.pick(wood), lay: b.roof === 'gable' ? T.planks : T.concrete }); }
    g.bus.emit('collapse', { b, lv: d.lv, x: mid[0], y: mid[1], n: tiles.length, tiles });
  }
  /** a door that stands alone in a gap falls over as well */
  private frames(tiles: Tile[]) { const w = this.g.world; for (const [x, y, lv] of tiles) w.at(lv, () => { for (const [i, j, e] of [[x, y, 'n'], [x, y, 'w'], [x, y + 1, 'n'], [x + 1, y, 'w']] as const) { const s = w.scar(i, j, e), was = s ? wasOf(s) : w.edge(i, j, e), n = e === 'n' ? 1 : 0, open = (k: number) => stageOf(w.scar(i + n * k, j + (1 - n) * k, e)) === Scar.Razed; if ((was === 4 || was === 5 || was === 11) && stageOf(s) < Scar.Razed && open(-1) && open(1)) { w.setEdge(i, j, e, 0); w.setScar(i, j, e, scarOf(was, Scar.Razed)); } } }); }
  private hurt(o: any, dmg: number) { const g = this.g; o.stag = Math.max(o.stag || 0, 1.2); if (o.pid) g.hitPerson(o, dmg, { kind: 'crush', by: 'side', stagger: 1 }); else g.hurt(o, dmg, { kind: 'crush', stagger: 1 }); }
  /** what is in the air right now */
  draw() { const P = this.g.fx.parts; if (!this.bits.length) return; P.reset(); for (const q of this.bits) { const c = Math.cos(q.a), s = Math.sin(q.a), t = Math.sin(q.a * 1.7) * 0.6, u = Math.cos(q.a * 1.7 % 1); P.add(0, [c * q.l * u, s * q.l * u, t * q.l, -s * q.w, c * q.w, 0, -c * t * q.h, -s * t * q.h, q.h, q.x, q.y, q.z], q.c, 0, q.lay); } P.reset(); }
}
