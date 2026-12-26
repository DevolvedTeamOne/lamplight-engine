// Cages, pens and bait: what a player can turn on somebody. What is inside belongs to nobody until the gate is open, then wild.ts lets it loose. Once open, a cage stays open.
import type { Game } from '../../src/api';
import { def } from '../../src/props';
import { type Rng, TAU, angDiff, clamp, damp, hyp, tr } from '../../src/util';
import type { Bait, Cage, Content } from './types';
import type { wild } from './wild';

type Any = any;
const IRON = '#4a4e57', IRON2 = '#6a707c', RUST = '#7c4a34', STEEL = '#9aa0a8';
const upright = (n: number, w: number, h: number, c: string) => Array.from({ length: n }, (_, i) => `${((i + .5) / n - .5) * w} 0 .1 .04 .04 ${h} ${c} metal`).join(', ');
// metre by metre, front at +y. Bars are higher than a shot, so they stop it; rails are not
def('cagebars', .5, .05, 2, `0 0 .02 1 .07 .1 ${IRON} metal, 0 0 1.05 1 .05 .06 ${IRON} metal, 0 0 1.92 1 .08 .09 ${IRON} metal, ${upright(3, 1, 1.85, IRON2)}`);
def('cagepost', .06, .06, 2.05, `0 0 0 .12 .12 2.04 ${IRON} metal`);
def('cagetop', .5, .5, 0, `${Array.from({ length: 2 }, (_, i) => `${(i + .5) / 2 - .5} 0 1.96 .04 1 .04 ${IRON2} metal`).join(', ')}, 0 0 1.95 1 .05 .05 ${IRON} metal`, { soft: 1 });
def('cagefloor', .5, .5, .04, `0 0 0 1 1 .05 #c2a968 cloth, .2 -.1 .05 .3 .24 .02 #dcc684, -.24 .2 .05 .24 .3 .02 #a8904f`, { soft: 1 });
def('cagegate', 1, .06, 2, `-.96 0 .02 .08 .1 1.96 ${RUST} metal, .96 0 .02 .08 .1 1.96 ${RUST} metal, 0 0 .06 1.9 .06 .09 ${RUST} metal, 0 0 1.05 1.9 .06 .08 ${RUST} metal, 0 0 1.9 1.9 .08 .1 ${RUST} metal, ${upright(6, 1.84, 1.8, IRON2)}`);
def('cageleaf', .5, .05, 2, `0 0 .06 1 .06 .09 ${RUST} metal, 0 0 1.05 1 .06 .08 ${RUST} metal, 0 0 1.9 1 .08 .1 ${RUST} metal, ${upright(3, 1, 1.8, IRON2)}`);
def('cagelock', .1, .1, 1.3, `0 .02 .92 .26 .1 .24 #d8b23c metal .25, -.07 .02 1.14 .04 .05 .12 #c8ccd2 metal, .07 .02 1.14 .04 .05 .12 #c8ccd2 metal, 0 .02 1.24 .18 .05 .04 #c8ccd2 metal, 0 .08 .99 .05 .02 .09 #22242a`, { soft: 1 });
def('penrail', .5, .05, 1.1, `-.46 0 0 .1 .1 1.1 #6d5138 planks, 0 0 .3 1 .06 .1 #8a6a48 planks, 0 0 .62 1 .06 .1 #8a6a48 planks, 0 0 .94 1 .06 .1 #9a7850 planks`);
def('pengate', 1, .06, 1.1, `-.96 0 0 .1 .1 1.15 ${IRON} metal, .96 0 0 .1 .1 1.15 ${IRON} metal, 0 0 .22 1.86 .05 .06 ${STEEL} metal, 0 0 .52 1.86 .05 .06 ${STEEL} metal, 0 0 .82 1.86 .05 .06 ${STEEL} metal, 0 0 1.02 1.86 .05 .06 ${STEEL} metal, 0 0 .22 .06 .05 .84 ${STEEL} metal`);
def('penleaf', .5, .05, 1.1, `0 0 .22 1 .05 .06 ${STEEL} metal, 0 0 .52 1 .05 .06 ${STEEL} metal, 0 0 .82 1 .05 .06 ${STEEL} metal, 0 0 1.02 1 .05 .06 ${STEEL} metal, .46 0 .2 .06 .06 .86 ${STEEL} metal`);

/** the way out: a unit step through the gate */ const OUT = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] } as const;
export interface Place { w: number; d: number; dx: number; dy: number; /** the lock, in the middle of the gate */ gx: number; gy: number; angle: number }
/** where the gate is and how far the walls are, from the middle */
export function plan(c: Cage): Place { const [dx, dy] = OUT[c.gate || 's'], [w, d] = c.size || (c.look === 'rails' ? [8, 6] : dx ? [3, 2] : [2, 3]); return { w, d, dx, dy, gx: c.x + dx * w / 2, gy: c.y + dy * d / 2, angle: Math.atan2(dy, dx) }; }
/** everything a cage is built of, as props of the map */
export function build(c: Cage, open: boolean): { k: string; x: number; y: number; rot: number }[] {
  const { w, d, dx, dy, gx, gy } = plan(c), rails = c.look === 'rails', L: { k: string; x: number; y: number; rot: number }[] = [], put = (k: string, x: number, y: number, rot = 0) => L.push({ k, x, y, rot }), wall = rails ? 'penrail' : 'cagebars';
  for (const [sx, sy] of Object.values(OUT)) { const n = sx ? d : w, gate = sx === dx && sy === dy; for (let i = 0; i < n; i++) { const o = i + .5 - n / 2; if (gate && Math.abs(o) < 1) continue; put(wall, c.x + (sx ? sx * w / 2 : o), c.y + (sx ? o : sy * d / 2), sx ? 1 : 0); } }
  const turn = { s: 0, w: 1, n: 2, e: 3 }[c.gate || 's']; if (!open) { put(rails ? 'pengate' : 'cagegate', gx, gy, dx ? 1 : 0); put('cagelock', gx + dx * .08, gy + dy * .08, turn); } else for (const s of [-1, 1]) put(rails ? 'penleaf' : 'cageleaf', gx + dx * .5 + dy * s, gy + dy * .5 + dx * s, dx ? 0 : 1);
  if (!rails) { for (const sx of [-1, 1]) for (const sy of [-1, 1]) put('cagepost', c.x + sx * w / 2, c.y + sy * d / 2); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const x = c.x + i + .5 - w / 2, y = c.y + j + .5 - d / 2; put('cagetop', x, y); put('cagefloor', x, y); } } return L;
}
interface Pen { c: Cage; p: Place; open: boolean; list: Any[]; t: number; mine: number }

export function cages(C: Content, beasts: ReturnType<typeof wild>, R: Rng) {
  let g: Any, pens = new Map<string, Pen>(), saved: Record<string, 1> = {}, baits: Any[] = [], slow = 0; const B = C.bait, roll = (a: number, b: number) => R.r(a, b), tell = (e: string, d: Any) => g.bus.emit(e, d);
  const isFoe = (c: Cage): c is Cage & { holds: { foes: number; as?: Any } } => typeof c.holds !== 'string', here = (q: Pen) => (q.c.lv || 0) === g.world.cur, near = (q: Pen, r: number) => here(q) && hyp(q.c.x - g.player.x, q.c.y - g.player.y) < r;
  function show(q: Pen) { const { c, p } = q; g.world.overlay('cage:' + c.id, { lv: c.lv || 0, props: build(c, q.open), hide: { x0: c.x - p.w / 2 - .8 - Math.max(0, -p.dx) * 1.5, y0: c.y - p.d / 2 - .8 - Math.max(0, -p.dy) * 1.5, x1: c.x + p.w / 2 + .8 + Math.max(0, p.dx) * 1.5, y1: c.y + p.d / 2 + .8 + Math.max(0, p.dy) * 1.5 } }); }
  const tellAll = () => { beasts.boxes = [...pens.values()].map(({ c, p }) => ({ x: c.x - p.w / 2, y: c.y - p.d / 2, w: p.w, h: p.d, lv: c.lv || 0 })); };
  function place(c: Cage): Pen { const q: Pen = { c, p: plan(c), open: !!saved[c.id], list: [], t: 0, mine: 0 }; const old = pens.get(c.id); if (old) empty(old); pens.set(c.id, q); show(q); tellAll(); return q; }
  function empty(q: Pen) { for (const a of q.list) if (a.caged === q) { a.gone = a.dead = true; a.dieT = -1e9; } q.list = []; }
  /** the ones inside exist only while somebody is near enough to see them */
  function fill(q: Pen) {
    const { c, p } = q, foe = isFoe(c), n = foe ? c.holds.foes : c.n || 1; for (let i = 0; i < n; i++) { const x = c.x + roll(-.5, .5) * Math.max(0, p.w - 1.6), y = c.y + roll(-.5, .5) * Math.max(0, p.d - 1.6), a: Any = foe ? g.spawnFoe(x, y, { lvl: 1, ...c.holds.as, keep: true }) : g.spawnAnimal(c.holds as string, x, y, { keep: true }); a.caged = q; a.immortal = !foe; a.a = p.angle + roll(-1, 1); a.x = a.tx = x; a.y = a.ty = y; q.list.push(a); }
  }
  function open(id: string, by: 'player' | 'shot' | 'blast' | null = null): boolean {
    const q = pens.get(id); if (!q || q.open) return false; if (!q.list.length) fill(q); const { c, p } = q, mine = by === 'player' || by === 'shot', secs = c.rage ?? 90, thanks = c.thanks ?? 20, kind = isFoe(c) ? 'foes' : c.holds, L = q.list.filter((a) => !a.dead && !a.gone); q.open = true; q.mine = mine ? 1 : 0; saved[id] = 1; show(q);
    g.sound.play('hit.metal', { x: p.gx, y: p.gy, vol: by === 'player' ? .6 : 1 }); g.sound.play('door.open', { x: p.gx, y: p.gy, pitch: .7 }); g.fx.burst('spark', p.gx, p.gy, 1, by === 'player' ? 6 : 18); if (by !== 'player') g.fx.burst('dust', p.gx, p.gy, .3, 8);
    L.forEach((a, i) => { a.caged = null; a.immortal = false; a.exit = { x: p.gx + p.dx * (1.6 + a.r) - p.dy * (i % 3 - 1) * .4, y: p.gy + p.dy * (1.6 + a.r) + p.dx * (i % 3 - 1) * .4, t: g.t + 5 + i * .3, at: g.t + .25 + Math.floor(i / 2) * .22, gx: p.gx, gy: p.gy, dx: p.dx, dy: p.dy }; a.lt = 0; if (isFoe(c)) { a.freed = g.t + secs; a.thanks = mine ? g.t + thanks : 0; a.st = 'chase'; a.lastT = g.t; } });
    if (!isFoe(c)) beasts.loose(L, p.angle, { secs, thanks: mine ? thanks : 0, by: mine ? 'player' : null }); if (mine) g.giveXp(10); tell('cageOpened', { id, kind, n: L.length, by, x: c.x, y: c.y }); g.saveSoon(); return true;
  }

  // ---------- behind bars ----------
  /** an animal in a cage goes up and down and keeps an eye on whoever is near. Null when it is free */
  function animal(a: Any, dt: number) {
    if (a.exit) return leave(a, dt); const q: Pen = a.caged; if (!q) return null; a.mad = a.flee = 0; a.tgt = null; a.mood = null; const { c, p } = q, mx = Math.max(0, p.w / 2 - a.r - .15), my = Math.max(0, p.d / 2 - a.r - .15), pl = g.player, d = hyp(pl.x - a.x, pl.y - a.y), calmly = c.look === 'rails';
    if ((a.tT = (a.tT || 0) - dt) <= 0) { a.tT = roll(calmly ? 4 : 1.6, calmly ? 11 : 4); if (calmly || mx > my * 1.5) { a.tx = c.x + roll(-mx, mx); a.ty = c.y + roll(-my, my); } else { a.turn = -(a.turn || 1); a.tx = c.x + roll(-mx, mx); a.ty = c.y + a.turn * my; } }
    const k = hyp(a.tx - a.x, a.ty - a.y), look = Math.atan2(pl.y - a.y, pl.x - a.x), v = calmly ? .8 : 1.3; let run = 0; a.wx = a.wy = 0; if (k > .15) { const to = Math.atan2(a.ty - a.y, a.tx - a.x); a.a += clamp(angDiff(a.a, to), -dt * 5, dt * 5); const s = Math.min(k, v * dt); a.x += Math.cos(to) * s; a.y += Math.sin(to) * s; a.ph += s * 3.2; a.amp = damp(a.amp || 0, .55, 8, dt); } else { a.amp = damp(a.amp || 0, 0, 8, dt); if (!calmly && d < 9) a.a += clamp(angDiff(a.a, look), -dt * 4, dt * 4); }
    if (calmly) for (const o of q.list) if (o !== a) { const x = a.x - o.x, y = a.y - o.y, z = hyp(x, y), m = a.r + o.r; if (z < m && z > .01) { a.x += x / z * (m - z) * dt * 3; a.y += y / z * (m - z) * dt * 3; } } a.x = clamp(a.x, c.x - mx, c.x + mx); a.y = clamp(a.y, c.y - my, c.y + my); a.look = damp(a.look || 0, d < 14 ? clamp(angDiff(a.a, look), -1.1, 1.1) : 0, 4, dt); a.vx = a.vy = 0; return { run, graze: calmly && k <= .15 && a.id % 3 ? 1 : 0 };
  }
  /** out through the gate first, whatever waits there */
  function leave(a: Any, dt: number) {
    const e = a.exit; if (g.t > e.t || (a.x - e.gx) * e.dx + (a.y - e.gy) * e.dy > .5 + a.r) { a.exit = null; return null; } a.mood = 'hunt'; if (g.t < e.at) return { run: 0, graze: 0 }; const back = (e.gx - a.x) * e.dx + (e.gy - a.y) * e.dy, side = (a.x - e.gx) * e.dy - (a.y - e.gy) * e.dx, lined = Math.abs(side) < Math.max(.12, .9 - a.r), x = lined || back < .2 ? e.x : e.gx - e.dx * (a.r + .3), y = lined || back < .2 ? e.y : e.gy - e.dy * (a.r + .3), to = Math.atan2(y - a.y, x - a.x), v = 4.2 * dt; /* the gate is wide enough by hand, so nothing catches on its posts */ a.a += clamp(angDiff(a.a, to), -dt * 9, dt * 9); a.x += Math.cos(to) * v; a.y += Math.sin(to) * v; a.ph = (a.ph || 0) + v * 2.6; a.amp = 1; a.wx = a.wy = 0; return { run: 1, graze: 0 };
  }
  /** true while it is behind bars or on its way out, a target for one that was let out, and nothing for all others */
  function foe(d: Any, dt: number): Any {
    if (d.exit) { if (leave(d, dt)) return true; } const q: Pen = d.caged; if (q) { const { c, p } = q; d.st = 'idle'; d.aware = 0; d.wx = d.wy = d.vx = d.vy = 0; d.x = clamp(d.x, c.x - p.w / 2 + .45, c.x + p.w / 2 - .45); d.y = clamp(d.y, c.y - p.d / 2 + .45, c.y + p.d / 2 - .45); const s = Math.atan2(g.player.y - d.y, g.player.x - d.x); if (hyp(g.player.x - d.x, g.player.y - d.y) < 12) d.a += clamp(angDiff(d.a, s), -dt * 3, dt * 3); d.amp = damp(d.amp || 0, 0, 6, dt); return true; }
    if (!(d.freed > g.t)) return undefined; if (d.prize && (d.prize.dead || d.prize.yield || d.prize.m === 'down' || d.prize.m === 'run' && d.prize.quit || !g.people.includes(d.prize))) d.prize = null;
    if (!d.prize && !(d.lookedT > g.t)) { d.lookedT = g.t + .5; let s = 45; for (const o of g.people) if (o.fi && !o.dead && !o.yield && o.side !== 'player' && o.m !== 'down' && !(o.m === 'run' && o.quit) && o.lv === d.lv) { const k = hyp(o.x - d.x, o.y - d.y); if (k < s) { s = k; d.prize = o; } } if (!d.prize && g.t > d.thanks) d.freed = 0; } if (d.prize) { d.st = 'chase'; d.lastT = g.t; return d.prize; }
    if (g.t < d.thanks) { d.st = 'idle'; d.aware = 0; return true; } return undefined;
  }

  /** a shot that ends at a lock opens it. One hits it from the side it hangs on only */
  function aimed(p: Any) { const dx = Math.cos(p.a), dy = Math.sin(p.a); for (const q of pens.values()) if (!q.open && near(q, 40)) { const lx = q.p.gx + q.p.dx * .1 - p.x, ly = q.p.gy + q.p.dy * .1 - p.y, t = lx * dx + ly * dy; if (t > .4 && Math.abs(lx * dy - ly * dx) < .32 && lx * q.p.dx + ly * q.p.dy < 0 && g.world.castShot(p.x, p.y, dx, dy, t) > t - .6) open(q.c.id, 'shot'); } }

  // ---------- bait ----------
  function bait(x: number, y: number, by: 'player' | null = 'player') { const f = { x, y, lv: g.world.cur, dead: true, eaten: 0, until: g.t + (B?.lasts ?? 70), t0: g.t, by, kind: 'bait', came: 0, a: roll(0, TAU) }; baits.push(f); if (baits.length > 6) baits.shift(); slow = 0; tell('baitLies', { x, y }); return f; }
  function waft() {
    baits = baits.filter((f) => g.t < f.until && f.eaten <= 2); for (const f of baits) { if (f.lv !== g.world.cur || g.t - f.t0 < 1.5) continue; const n = beasts.tempt(f, B?.smell ?? 60); if (n) f.came = n; else if (!f.came && g.t - f.t0 > 7 && B?.calls?.length && !g.world.level) { f.came = 1; const K = B.calls.filter((k) => C.animals[k]); if (K.length) beasts.lured(K[Math.floor(R.f() * K.length)], f); } }
  }

  return {
    get list() { return [...pens.values()]; }, get baits() { return baits; }, animal, foe, open, bait,
    /** puts one more into the world, or changes the one with this id */ add(c: Cage) { place(c); return c.id; }, remove(id: string) { const q = pens.get(id); if (!q) return; empty(q); pens.delete(id); tellAll(); delete saved[id]; g.world.overlay('cage:' + id, null); },
    /** shuts an open one again, with new animals in it */ refill(id: string) { const q = pens.get(id); if (q) { delete saved[id]; q.list = []; place(q.c); } }, isOpen: (id: string) => !!pens.get(id)?.open,
    init(G: Game) {
      const again = g === G; g = G; for (const id of pens.keys()) g.world.overlay('cage:' + id, null); pens.clear(); tellAll(); baits = []; for (const c of C.cages || []) place(c); if (again) return;
      G.bus.on('shot', () => aimed(G.player)); G.bus.on('lob', (t: Any) => { if (!B || !g.has(B.item) || t.bait || B.when?.(g) === false) return; g.items[B.item]--; t.bait = t.quiet = true; t.c = '#a8483c'; }); G.bus.on('landed', (t: Any) => { if (t.bait) bait(t.x1, t.y1); });
      G.bus.on('fighterDown', (e: Any) => { if (e.by !== 'animal') return; for (const b of beasts.bands) if (b.rage?.by === 'player' && b.list.some((a) => hyp(a.x - e.o.x, a.y - e.o.y) < 4)) { g.giveXp(8 * (1 + (e.o.lvl || 1) * .14)); g.saveSoon(); return; } });
    },
    /** a blast beside it breaks the lock */ hear(e: { x: number; y: number; src?: string }) { if (g && e.src === 'blast') for (const q of pens.values()) if (!q.open && here(q) && hyp(clamp(e.x, q.c.x - q.p.w / 2, q.c.x + q.p.w / 2) - e.x, clamp(e.y, q.c.y - q.p.d / 2, q.c.y + q.p.d / 2) - e.y) < 3) open(q.c.id, 'blast'); },
    update(dt: number) {
      if ((slow -= dt) > 0) return; slow = .6; waft(); for (const q of pens.values()) { if (q.open) continue; if (!near(q, 92)) { if (q.list.length) empty(q); continue; } q.list = q.list.filter((a) => !a.dead && !a.gone && (isFoe(q.c) ? g.foes : g.animals).includes(a)); if (!q.list.length && !(q.t > g.t)) { q.t = g.t + 2; fill(q); } }
    },
    acts() {
      const p = g.player, L: Any[] = []; for (const q of pens.values()) if (!q.open && here(q) && hyp(q.p.gx + q.p.dx * .5 - p.x, q.p.gy + q.p.dy * .5 - p.y) < 1.7) L.push({ x: q.p.gx, y: q.p.gy, r: 2.2, pr: -.5, h: 1.2, label: q.c.look === 'rails' ? 'Open the gate' : 'Open the cage', go: () => { p.anim = { k: 'search', t: 0, d: .7, done: () => open(q.c.id, 'player') }; g.sound.play('loot', { x: q.p.gx, y: q.p.gy }); } });
      if (B) for (const a of g.animals) if (a.dead && !a.cut && a.r >= .28 && (a.lv ?? 0) === g.world.cur && hyp(a.x - p.x, a.y - p.y) < 1.2 + a.r) L.push({ x: a.x, y: a.y, r: 1.3 + a.r, pr: .4, h: .4, label: 'Cut some meat', go: () => { p.anim = { k: 'search', t: 0, d: .8, done: () => { if (a.cut) return; a.cut = 1; a.eaten = (a.eaten || 0) + 1; g.give(B.item, a.r > .5 ? 3 : a.r > .35 ? 2 : 1); g.fx.burst('ichor', a.x, a.y, .3, 6); } }; g.sound.play('loot', a); } }); return L;
    },
    draw() { if (!g || !baits.length) return; const P = g.fx.parts; for (const f of baits) { if (f.lv !== g.world.cur) continue; const F = tr(f.x, f.y, 0), s = 1 - f.eaten * .3; P.reset(); P.box(F, 0, 0, .06, .34 * s, .24 * s, .12, '#a8403a'); P.box(F, .05, .04, .14, .2 * s, .12 * s, .07, '#c8685c'); P.box(F, -.2 * s, 0, .07, .12, .06, .06, '#e8dcc4'); P.reset(); } },
    save: () => ({ ...saved }), load(d: Any) { saved = d && typeof d === 'object' ? { ...d } : {}; },
  };
}
