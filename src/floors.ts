// Levels above and below the ground: who is on which, how they get from one to the next, and what the others do meanwhile.
// The world, the actor lists and the fires of the level the player is on are the ones every other file works with. The rest wait here.
import type { Game } from './game';
import { LH, CELL } from './api';
import type { Floor } from './api';
import { VOID } from './world';
import type { Ramp } from './world';
import { R, damp, hash, hyp } from './util';
import { go, step, mkFoe } from './actors';
import * as D from '../game/data';

/** An empty level for a cell, for the map to fill in. */
export function newFloor(): Floor { const n = CELL * CELL; return { mat: new Uint8Array(n).fill(VOID), fl: new Uint8Array(n), bid: new Uint16Array(n), wn: new Uint8Array(n), ww: new Uint8Array(n), props: [] }; }

const LISTS = ['foes', 'people', 'animals', 'bodies', 'drops', 'thrown', 'tracers', 'fuses', 'flashes'] as const, FIRE = ['fires', 'clouds', 'decals'] as const;
type Lists = Record<(typeof LISTS)[number] | (typeof FIRE)[number], any[]>;
const empty = () => Object.fromEntries([...LISTS, ...FIRE].map((k) => [k, []])) as unknown as Lists;
/** how long somebody keeps looking for a player who left by the stairs */
const HUNT = 16;

export class Floors {
  private parked = new Map<number, Lists>(); private stockT = 0;
  constructor(private g: Game) { }
  private swap(from: number, to: number) {
    const g = this.g as any, x = g.fx, b = this.parked.get(to) || empty(); this.parked.delete(to); // the two change places, and what held the lists of one level holds those of the other
    for (const k of LISTS) { const a = g[k]; g[k] = b[k]; b[k] = a; } for (const k of FIRE) { const a = x[k]; x[k] = b[k]; b[k] = a; } this.parked.set(from, b);
  }
  /** Run f as if the player were on level l: the world and the lists are that level's. */
  on<T>(l: number, f: () => T): T { const c = this.g.world.cur; if (l === c) return f(); this.swap(c, l); try { return this.g.world.at(l, f); } finally { this.swap(l, c); } }
  /** How far above (or, below zero, below) the player's own floor something at x, y on the level in use shows. Outside one sees down from a balcony and up from the street; undefined when a floor, a ceiling or the earth hides it. */
  sight(x: number, y: number): number | undefined { const w = this.g.world, l = w.cur, me = w.level; if (l === me) return 0; return l < 0 || me < 0 || w.indoor(x, y) || l > me && this.g.player.inside ? undefined : (l - me) * LH; }
  /** once for every level that has anybody or anything on it */
  each(f: (l: number) => void) { const c = this.g.world.cur; f(c); for (const l of [...this.parked.keys()]) if (l !== c) this.on(l, () => f(l)); }
  /** the first one in a list, such as 'people', that fits: on this level, or else on any other. Much cheaper than each(), but f only gets to see the one it is asked about */
  find(list: string, f: (o: any) => boolean): any { const r = (this.g as any)[list].find(f); if (r) return r; for (const p of this.parked.values()) { const q = (p as any)[list].find(f); if (q) return q; } return undefined; }
  /** everything on the other levels is forgotten */
  clear() { const keep = new Map<number, any[]>(); for (const [l, p] of this.parked) keep.set(l, p.people); this.parked.clear(); for (const [l, people] of keep) if (people.length) this.parked.set(l, { ...empty(), people }); }
  /** moves somebody to another level; x and y stay */
  put(list: 'foes' | 'people' | 'animals', o: any, l: number) {
    const g = this.g as any; let has = false; this.on(l, () => { has = g[list].includes(o); }); o.lv = l; if (has) return;
    this.each((k) => { const i = g[list].indexOf(o); if (i >= 0 && k !== l) g[list].splice(i, 1); }); o.path = null; this.on(l, () => g[list].push(o));
  }
  /** The player changes level. Stairs call this on their own; a module may too, for a lift or a ladder. */
  go(l: number, x?: number, y?: number) {
    const g = this.g, w = g.world, p = g.player, was = w.level; if (x !== undefined) { p.x = x; p.y = y!; w.focus(p.x, p.y); } if (l === was) return; if (w.cur !== was) throw new Error('goLevel was called from inside at()');
    const d = (l - was) * LH; for (const f of g.foes) f.hold = false; p.drag = null; p.grab = 0; g.lock = null; this.swap(was, l); w.setLevel(l); p.lv = l; p.ground = w.height(p.x, p.y); g.cam.z -= d; g.fx.ps.length = 0; g.flowT = 0; this.stockT = 0;
    if (x !== undefined) { const s = w.slide(p.x, p.y, p.r); p.x = s.x; p.y = s.y; } g.pack = g.animals.filter((a) => a.ally && !a.dead); g.bus.emit('level', { from: was, to: l });
  }
  /** Where the player's feet are: on stairs, on the floor, or on the way down past it. Called while they move. */
  feet(dt: number) {
    const g = this.g, w = g.world, p = g.player; if (p.fall > 0) { p.fallV += 20 * dt; p.fall -= p.fallV * dt; if (p.fall > 0) { p.z = p.fall; return; } p.fall = 0; p.z = 0; this.land(); return; }
    if (p.anim.k === 'vault') return;
    if (!w.ramps.size) { p.ground = 0; return; } const r = w.ramp(p.x, p.y), k = r && this.over(r, p); if (k) this.go(w.level + k); p.ground = w.height(p.x, p.y); p.z += p.ground;
  }
  /** has somebody on these stairs passed the middle: 1 up, -1 down */
  private over(r: Ramp, o: any) { const w = this.g.world, t = w.climb(r, o.x, o.y); return r.lv === w.cur ? (t > 0.55 ? 1 : 0) : t < 0.45 ? -1 : 0; }
  /** over the edge: down to the first level with a floor */
  drop() { const g = this.g, w = g.world, p = g.player; let n = 0; while (w.level > 0 && !w.solid(p.x, p.y) && !w.ramp(p.x, p.y)) { this.go(w.level - 1); n++; } if (n) { p.fall = n * LH; p.fallV = 0; p.fell = n; p.z = p.fall; } }
  private land() { const g = this.g, p = g.player, n = p.fell || 1; const s = g.world.slide(p.x, p.y, p.r); p.x = s.x; p.y = s.y; g.sound.play('vault', p); g.fx.shake(0.3 + n * 0.15); g.fx.burst('dust', p.x, p.y, 0.1, 10); g.noise(p.x, p.y, 8 + n * 3, 'player'); g.bus.emit('fell', { levels: n }); g.hurtPlayer(n * n * 14, null, 'fall'); }

  /** a loud noise carries through a floor, weaker */
  hear(x: number, y: number, r: number, src: string) {
    const g = this.g, to = g.world.cur; for (const [l, p] of this.parked) { const q = r * 0.7 ** Math.abs(l - to); if (q < 5) continue; for (const d of p.foes) if (!d.dead && d.st !== 'chase' && hyp(d.x - x, d.y - y) < q) { d.st = 'look'; d.tx = x; d.ty = y; d.goal = to; d.huntT = g.t + HUNT; } if (src === 'player' || src === 'gun' || src === 'step') for (const o of p.people) if (o.fi && !o.dead && o.m === 'idle' && g.isFoe(o) && hyp(o.x - x, o.y - y) < q) { o.m = 'search'; o.mT = g.t + HUNT; o.hx = x; o.hy = y; o.goal = to; o.huntT = o.mT; } }
  }
  update(dt: number) {
    const g = this.g, w = g.world; this.settle(); if ((this.stockT -= dt) <= 0) { this.stockT = 0.5; this.stock(); }
    for (const l of [...this.parked.keys()]) { const p = this.parked.get(l)!; if (l !== w.level && (p.foes.length || p.people.length || p.animals.length || p.bodies.length)) this.on(l, () => { this.away(dt); this.settle(); }); }
  }
  /** heights on stairs, and who has crossed to the next level */
  private settle() {
    const g = this.g, w = g.world; if (!w.ramps.size) return; const move: [any, any, number][] = [];
    for (const k of ['foes', 'people', 'animals'] as const) for (const o of g[k] as any[]) { if (o.dead || o.z > 0.5) continue; const r = w.ramp(o.x, o.y); if (!r) { if (o.ground) o.ground = 0; continue; } o.ground = w.height(o.x, o.y); const n = this.over(r, o); if (n) move.push([k, o, w.cur + n]); }
    for (const [k, o, l] of move) { this.put(k, o, l); o.ground = w.at(l, () => w.height(o.x, o.y)); if (l === g.player.lv && k === 'foes' && o.st === 'chase') { o.lastX = g.player.x; o.lastY = g.player.y; o.lastT = g.t; } }
  }
  /** Foes that live on a level that is not the ground: Floor.foes of them per cell, placed out of sight the first time you come near. */
  private stock() {
    const g = this.g, w = g.world, l = w.level, p = g.player; if (!l || g.flags.noFoes) return; const kf = D.STAGE_FOES[g.stage] * g.foeK, here = new Set(g.foes.filter((d) => d.home).map((d) => d.home.join(':')));
    for (let cj = Math.floor((p.y - 40) / CELL); cj <= (p.y + 40) / CELL; cj++) for (let ci = Math.floor((p.x - 40) / CELL); ci <= (p.x + 40) / CELL; ci++) {
      const f = w.cells.get(ci + ',' + cj)?.floors?.[l] as any; if (!f?.foes) continue; const key = ci + ',' + cj + '@' + l; let any = false; f.tiles ||= [...f.mat.keys()].filter((i: number) => f.mat[i] !== VOID);
      this.each(() => { if (g.foes.some((d) => d.home?.[0] === key)) any = true; }); if (any && f.met) continue; f.met = 1;
      for (let i = 0; i < Math.round(f.foes * kf); i++) { if (here.has(key + ':' + i) || g.slain[key]?.includes(i)) continue; for (let n = 0; n < 12; n++) { const t = f.tiles[Math.floor(hash(ci * 71 + i * 7 + n, cj * 13 + l, g.day) * f.tiles.length)], x = ci * CELL + (t % CELL) + 0.5, y = cj * CELL + Math.floor(t / CELL) + 0.5, k = w.idx(x - 0.5, y - 0.5); if (k < 0 || w.solidTile(k) || w.ramps.has(k) || hyp(x - p.x, y - p.y) < 5 || w.ray(p.x, p.y, x, y)) continue; mkFoe(g, x, y, { home: [key, i], lv: l }); break; } }
    }
  }
  /** What people do on a level the player is not on: come after them, follow them, finish their walk, or stroll about. */
  private away(dt: number) {
    const g = this.g, w = g.world, p = g.player, to = p.lv; g.bodies = g.bodies.filter((b) => g.t - b.dieT < 104);
    g.foes = g.foes.filter((d) => !d.dead && (d.keep || hyp(d.x - p.x, d.y - p.y) < 110));
    for (const d of g.foes) {
      const q = hyp(d.x - p.x, d.y - p.y); let t = dt; if (q > 30) { if ((d.id + g.frame) % 4) continue; t = Math.min(0.12, dt * 4); } d.wx = d.wy = 0; d.flash = 0; d.stag = Math.max(0, d.stag - t);
      for (const k of ['burn', 'poison', 'bleed']) { const s = d.status[k]; if (s) { d.hp -= s.p * t; if ((s.t -= t) <= 0) delete d.status[k]; } } if (d.hp <= 0) { g.kill(d, 'skill', d.a, false, false, false); continue; }
      if (d.st === 'chase' && g.t - (d.lastT || 0) > HUNT) { d.st = 'idle'; d.aware = 0; } const hunting = d.st === 'chase' ? to : d.st === 'look' && d.goal !== undefined && d.huntT > g.t ? d.goal : undefined;
      if (hunting !== undefined && hunting !== w.cur && climb(g, d, hunting, (d.st === 'chase' ? 1.95 : 1) * d.spd * g.foeSpd, t)) { /* on the way */ }
      else { if (d.st === 'look') { d.st = 'idle'; d.goal = undefined; } d.wT -= t; if (d.wT <= 0) { d.tx = d.x + R.r(-6, 6); d.ty = d.y + R.r(-6, 6); d.wk = R.r(2, 6); d.wT = R.r(6, 14); } if ((d.wk = (d.wk || 0) - t) > 0 && !w.ramp(d.tx, d.ty)) go(g, d, d.tx, d.ty, 0.8 * d.spd, t, 3); }
      step(g, d, t);
    }
    for (const o of g.people as any[]) {
      if (o.dead || o.riding || o.m === 'down') continue; o.wx = o.wy = 0; if (o.say && (o.say.t -= dt) <= 0) o.say = undefined; const follow = o.mode === 'follow', hunt = o.fi && g.isFoe(o) && (o.m === 'fight' && o.tgt === p || o.m === 'search' && o.goal !== undefined);
      if (hunt) { if (o.huntT === undefined || o.huntT < o.mT - 60) o.huntT = g.t + HUNT; if (g.t > o.huntT || !climb(g, o, to, 3.2, dt)) { o.m = 'idle'; o.tgt = null; o.sus = 0; o.goal = o.huntT = undefined; } }
      else if (follow) { const q = hyp(o.x - p.x, o.y - p.y); o.lostT = (o.lostT || 0) + dt; if (q > 40 || o.lostT > 14 || !climb(g, o, to, q > 4 ? 4.4 : 3, dt)) this.join('people', o); }
      else if (o.mode === 'walk' && o.tx !== undefined) { const l = o.tl ?? w.cur; if (l !== w.cur) climb(g, o, l, o.pace || 1.5, dt); else if (hyp(o.tx - o.x, o.ty - o.y) < 0.5) { o.mode = 'stand'; if (o.ta !== undefined) o.a = o.ta; g.bus.emit('personAt', { pid: o.pid }); } else walkTo(g, o, o.tx, o.ty, o.pace || 1.5, dt); }
      if (o.wx || o.wy) { o.gait = 2.75; step(g, o, dt, 9); openDoor(g, o); } else o.amp = damp(o.amp || 0, 0, 8, dt);
    }
    for (const a of [...g.animals]) { if (a.dead) continue; if (a.ally) { a.wx = a.wy = 0; a.lostT = (a.lostT || 0) + dt; if (a.z > 0.5 || a.lostT > 10 || !climb(g, a, to, 4, dt)) this.join('animals', a); else { step(g, a, dt); openDoor(g, a); } } }
  }
  /** a follower who can't find the way turns up next to you */
  private join(k: 'people' | 'animals', o: any) { const p = this.g.player, w = this.g.world; o.lostT = 0; this.put(k, o, p.lv); const s = w.at(p.lv, () => w.slide(p.x - Math.cos(p.a) * 0.9, p.y - Math.sin(p.a) * 0.9, 0.28)); o.x = s.x; o.y = s.y; o.ground = 0; }
}
/** walk to a point on the level you are on, around things */
function walkTo(g: Game, o: any, x: number, y: number, sp: number, dt: number) {
  const w = g.world; if (w.clearWalk(o.x, o.y, x, y)) { o.path = null; go(g, o, x, y, sp, dt); return true; }
  o.pt = (o.pt || 0) - dt; if (!o.path || o.pt <= 0 || o.pathTo !== x + y * 1e4) { o.path = w.path(o.x, o.y, x, y); o.pt = R.r(1.4, 2); o.pathTo = x + y * 1e4; } const n = o.path?.[0]; if (!n) return false;
  if (hyp(n.x - o.x, n.y - o.y) < 0.4) o.path.shift(); else go(g, o, n.x, n.y, sp, dt); return true;
}
/** Head for another level by the nearest stairs. Sets the walking direction like go(); false when there is no way. */
export function climb(g: Game, o: any, to: number, sp: number, dt: number): boolean {
  const w = g.world, up = to > w.cur, lv = up ? w.cur : w.cur - 1, on = w.ramp(o.x, o.y); let r: Ramp | null = on && on.lv === lv ? on : null, bd = 70;
  if (!r) for (const q of w.stairs) if (q.lv === lv) { const d = hyp(q.x + q.w / 2 - o.x, q.y + q.h / 2 - o.y); if (d < bd) { bd = d; r = q; } } if (!r) return false;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, s = up ? 1 : -1, end = (k: number) => ({ x: cx + r!.ux * s * k, y: cy + r!.uy * s * k }), half = r.len / 2;
  if (on === r) { const e = end(half + 0.6); go(g, o, e.x, e.y, sp, dt, 12); return true; }
  const a = end(-half - 0.5), b = end(-half + 0.6); if (hyp(a.x - o.x, a.y - o.y) < 0.45) o.enter = g.t + 1.5; if (o.enter > g.t) { go(g, o, b.x, b.y, sp, dt, 12); return true; } return walkTo(g, o, a.x, a.y, sp, dt);
}
function openDoor(g: Game, o: any) { if (o.moved > 0.004 || !(o.wx || o.wy)) return; const w = g.world, X = Math.abs(o.wx) > Math.abs(o.wy), e = g.edgeBetween(o.x, o.y, o.x + (X ? Math.sign(o.wx) * 0.9 : 0), o.y + (X ? 0 : Math.sign(o.wy) * 0.9)); if (e && w.edge(e.x, e.y, e.d) === 4) w.setEdge(e.x, e.y, e.d, 5); }
