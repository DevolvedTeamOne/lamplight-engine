// Base building: walls, floors, roofs, stairs, furniture, power, plants and traps that the player puts up in the running game.
// rules.ts knows what may stand where, does.ts what the things do, screen.ts is build mode, look.ts how it all looks.
// A wall that was built is an ordinary edge and a room an ordinary building, so light, weather, sight, sound, paths, claws and explosions need nothing special.
import { ITEM } from '../../game/data';
import type { Breaking, Game, Impact, Module } from '../../src/api';
import { CELL, LH } from '../../src/api';
import { BINDS } from '../../src/binds';
import { newFloor } from '../../src/floors';
import { PROPS } from '../../src/props';
import { T } from '../../src/tex';
import { R, clamp, hyp } from '../../src/util';
import { HOLE, MOVE, VOID } from '../../src/world';
import { Doings } from './does';
import { defs } from './look';
import { unwired, wire } from './power';
import { Base, add, blank, ek, middle, readEdge, readTile, tk, whole, type Op, type Side, type Site } from './rules';
import { buildScreen } from './screen';
import { MATERIALS, PIECES } from './stock';
import type { Costs, Edge, Options, Piece, Raid, Thing } from './types';
export { MATERIALS, PIECES, TABS } from './stock';
export type * from './types';

BINDS.push({ id: 'build', name: 'Build a base', key: 'KeyB', pad: 'down' });

/** something under the cursor that can be taken down or mended */
export type Target = { x: number; y: number; name: string } & ({ is: 'thing'; t: Thing } | { is: 'edge'; k: string; e: Edge; d: Side; ex: number; ey: number } | { is: 'tile'; k: string; lv: number } | { is: 'gable'; i: number } | { is: 'flight'; i: number } | { is: 'prop'; p: any; gives: Costs });

export interface Builder extends Module {
  base: Base; opt: Options; readonly g: Game; doings: Doings;
  /** open build mode, with this piece in hand */ open(piece?: string): void; readonly building: boolean;
  /** what a drag would do, and doing it. Returns how many pieces went up */ plan(piece: string, material: string, a: [number, number], b?: [number, number], rot?: number): Op[]; build(ops: Op[], free?: boolean): number;
  /** what is under a point of the level the player is on */ target(x: number, y: number, floors?: boolean): Target | null;
  /** why it cannot be taken down, or null when it is gone */ remove(t: Target): string | null; mend(t: Target): string | null; wear(t: Target): number; damaged(x: number, y: number, r: number): Target[];
  /** a sudden attack on the base. Returns the foes */ raid(r: Raid | number): any[]; hurtThing(t: Thing, dmg: number, by: string): void;
  has(c: Costs): boolean; piece(id: string): Piece; prop(t: Thing): any; show(t: Thing): void; site: Site; /** walls, floors and things there are */ readonly size: number;
}

/** what furniture of the map gives when it is taken apart: more for bigger pieces */
const scrapOf = (p: any): Costs | null => { const D = PROPS[p.k]; if (!D || !D.b.length || p.thing || p.tag || D.h > 2.4 || D.hw > 1.3 || D.hd > 1.1 || ['stash', 'map', 'pump'].includes(D.use || '') || ['truck', 'wreck', 'streetlamp', 'hydrant', 'rock', 'boulder', 'bush', 'alarmbell', 'genset', 'radio', 'mapwall', 'phone', 'utility'].includes(p.k)) return null; return { scrap: clamp(Math.round(D.hw * D.hd * 4 * Math.max(0.5, D.h) * 1.6), 1, 4) }; };

export function building(opt: Options = {}): Builder {
  defs(); const base = new Base(opt.materials || MATERIALS, opt.pieces || PIECES, opt.free), props = new Map<number, any>(); let G!: Game, seen = -1, fallT = 0, ownBreaks: Breaking | null = null; const claws = new Map<number, { t: number }>();
  const W = () => G.world as any, any = () => G as any, at = <X>(lv: number, f: () => X): X => W().at(lv, f), snd = (n: string, o?: any) => G.sound.play(n, o);

  // ---------- the place as the rules see it ----------
  const boxOf = (t: { p: string; x: number; y: number; rot: number }) => { const D = PROPS[base.pieces.get(t.p)?.prop || ''], r = t.rot & 1, hx = D ? (r ? D.hd : D.hw) : 0.3, hy = D ? (r ? D.hw : D.hd) : 0.3; return { x0: t.x - hx, y0: t.y - hy, x1: t.x + hx, y1: t.y + hy, h: D?.h || 1 }; };
  const site: Site = {
    known: (x, y) => W().idx(x, y) >= 0, edge: (x, y, d, lv) => at(lv, () => W().edge(x, y, d)),
    solid: (x, y, lv) => at(lv, () => { const w = W(), k = w.idx(x, y); return k >= 0 && w.mat[k] !== VOID && !(w.fl[k] & HOLE) && (lv !== 0 || w.mat[k] !== T.water || (w.fl[k] & 1) === 1); }), water: (x, y) => at(0, () => { const w = W(), k = w.idx(x, y); return k >= 0 && w.mat[k] === T.water && !(w.fl[k] & 1); }),
    house: (x, y) => at(0, () => { const b = W().building(x, y); return !!b && b.type !== 'base'; }),
    parked: (x, y, d, lv) => !lv && ((any().veh?.fleet?.() || []) as any[]).some((v) => {
      if (Math.abs(v.x - x) > 9 || Math.abs(v.y - y) > 9) return false; const D = any().veh.VEHICLES[v.model], c = Math.cos(v.a), s = Math.sin(v.a);
      return [0, 0.25, 0.5, 0.75, 1].some((u) => { const i = x + (d === 'n' ? u : 0) - v.x, j = y + (d === 'w' ? u : 0) - v.y; return Math.abs(i * c + j * s) < D.L / 2 && Math.abs(j * c - i * s) < D.W / 2; });
    }),
    free: (x0, y0, x1, y1, lv) => at(lv, () => {
      const w = W(), p = G.player, s = 0.1; if (w.level === lv && p.x > x0 - p.r && p.x < x1 + p.r && p.y > y0 - p.r && p.y < y1 + p.r) return false;
      for (const t of base.S.things) if (t.lv === lv) { const b = boxOf(t); if (b.x1 > x0 + 0.02 && b.x0 < x1 - 0.02 && b.y1 > y0 + 0.02 && b.y0 < y1 - 0.02) return false; }
      for (let j = Math.floor(y0); j <= Math.floor(y1); j++) for (let i = Math.floor(x0); i <= Math.floor(x1); i++) { const k = w.idx(i, j); if (k < 0) return false; for (const b of w.cols[k] || []) if (b.x1 > x0 + s && b.x0 < x1 - s && b.y1 > y0 + s && b.y0 < y1 - s) return false; if (MOVE[w.wn[k]] && y0 < j - s && y1 > j + s) return false; if (MOVE[w.ww[k]] && x0 < i - s && x1 > i + s) return false; } return true;
    }),
    stairs: (x, y, lv) => at(lv, () => !!W().ramp(x, y)), size: (k) => { const D = PROPS[k]; return D ? [D.hw, D.hd] : [0.4, 0.4]; },
    can: (p, x, y, lv) => (G.flags.noBuilding ? 'You cannot build here' : opt.can ? opt.can(p, x, y, lv, G) : true),
  };

  // ---------- into the world and out of it ----------
  const patch = (c: any) => base.patch(c, T, newFloor, LH);
  const know = (k: string) => { const e = base.S.edges[k], w = W(); if (e && !e.down) w.made.set(k, base.made(e)); else w.made.delete(k); };
  /** sets a piece of wall and tells the engine what it is made of. Doors and boards have a life of their own in the engine, counted down by claws */
  function put(k: string, code: number) { const q = readEdge(k), w = W(); know(k); at(q.lv, () => { any().wreck?.mend(q); w.setEdge(q.x, q.y, q.d, code); }); const m = w.made.get(k); if (m?.tough && [4, 8, 11, 14].includes(code)) any().doorHp[k] = m.tough * 1.4; else delete any().doorHp[k]; seen = w.version; }
  const around = (xs: { x: number; y: number; w?: number; h?: number }[]) => { let b = [1e9, 1e9, -1e9, -1e9]; for (const q of xs) b = [Math.min(b[0], q.x), Math.min(b[1], q.y), Math.max(b[2], q.x + (q.w || 1)), Math.max(b[3], q.y + (q.h || 1))]; return b; };
  /** the floors and roofs have changed around these tiles: the cells of every house they touch are made again */
  function lay(tiles: { x: number; y: number; w?: number; h?: number }[], old = base.houses) { base.dirty(); if (!tiles.length) return; const b = around(tiles), near = [...old, ...base.houses].filter((h) => h.x <= b[2] + 1 && h.y <= b[3] + 1 && h.x + h.w >= b[0] - 1 && h.y + h.h >= b[1] - 1), q = around([...near, ...tiles]); W().refresh(q[0], q[1], q[2], q[3]); seen = W().version; }
  function show(t: Thing) {
    const p = base.pieces.get(t.p)!, old = props.get(t.id), k = p.does === 'planter' ? 'b.plant' + (t.grown === undefined ? 0 : t.grown < 0.34 ? 1 : t.grown < 1 ? 2 : 3) : p.prop!; if (old) W().take(old);
    const q: any = { k, x: t.x, y: t.y, rot: t.rot, lv: t.lv, base: t.id, lost: () => { props.delete(t.id); drop(t.id); } }; if (PROPS[k] && !PROPS[k].soft) q.box = { ...boxOf(t), p: q }; props.set(t.id, q); W().put(q);
  }
  function drop(id: number) { const S = base.S, t = S.things.find((q) => q.id === id); S.things = S.things.filter((q) => q.id !== id); S.wires = unwired(S.wires, id); if (t) B.doings.gone(t); return t; }
  const takeAway = (t: Thing) => { const q = props.get(t.id); props.delete(t.id); if (q) W().take(q); drop(t.id); };

  // ---------- doing it ----------
  const has = (c: Costs) => Object.entries(c).every(([k, n]) => n <= 0 || G.has(k) >= n), pay = (c: Costs, k = 1) => { for (const i in c) if (c[i]) (G as any).items[i] = Math.max(0, G.has(i) - c[i] * k); };
  function build(ops: Op[], free = false): number {
    const S = base.S, good = ops.filter((o) => !o.bad), bill = base.bill(good); if (!good.length || (!free && !has(bill))) return 0; if (!free) pay(bill); const tiles: any[] = [], old = base.houses, edges: [string, number][] = [];
    for (const o of good) switch (o.do) {
      case 'tile': { const k = tk(o.x, o.y, o.lv); S.tiles[k] = { m: o.m, n: S.tiles[k]?.n ?? S.n++ }; tiles.push(o); break; }
      case 'gable': S.gables.push({ x: o.x, y: o.y, w: o.w, h: o.h, lv: o.lv, m: o.m, n: S.n++ }); tiles.push(o); break;
      case 'flight': S.flights.push(o.f); tiles.push({ x: o.f.x, y: o.f.y, w: 4, h: 4 }); if (o.land) { S.tiles[tk(...o.land, o.f.lv + 1)] = { m: o.f.m, n: S.n++ }; tiles.push({ x: o.land[0], y: o.land[1] }); } break;
      case 'edge': { const k = ek(o.x, o.y, o.d, o.lv), e = S.edges[k]; S.edges[k] = { p: o.p, m: o.m, code: o.code, was: e ? e.was : site.edge(o.x, o.y, o.d, o.lv) }; edges.push([k, o.code]); break; }
      case 'boards': case 'plates': { const k = ek(o.x, o.y, o.d, o.lv), c = site.edge(o.x, o.y, o.d, o.lv), code = c === 5 ? 4 : c, e = (S.edges[k] ||= { p: '', m: '', code, was: code }); if (o.do === 'plates') { e.plates = 1; edges.push([k, code]); } else { if (c !== 8) e.under = code; e.boards = (e.boards || 0) + 1; edges.push([k, 8]); } break; }
      case 'thing': { const p = base.pieces.get(o.p)!, t: Thing = { id: S.n++, p: o.p, x: o.x, y: o.y, lv: o.lv, rot: o.rot, hp: p.hp || 50, on: true }; S.things.push(t); if (p.does === 'barrel') t.water = 30; if (p.does === 'battery') t.charge = 0; show(t); B.doings.join(t); break; }
    }
    if (tiles.length) { heal(tiles.filter((o) => o.lv || o.do === 'gable')); lay(tiles, old); } for (const [k, c] of edges) put(k, c);
    const q: any = good[good.length - 1], x = q.x ?? q.f?.x, y = q.y ?? q.f?.y; snd(good.some((o) => o.do === 'plates' || (o as any).m === 'steel') ? 'hit.metal' : 'door.bash', { x, y, vol: 0.55, pitch: 1.5 }); snd('ui.ok', { vol: 0.5 }); G.fx.burst('dust', x + 0.5, y + 0.5, 0.2, 8, { sp: 1.2 }); G.noise(x, y, 6, 'player');
    for (const o of good.slice(0, 40)) if (o.do === 'edge') { const m = middle(o); G.fx.burst(o.m === 'wood' ? 'wood' : 'dust', m.x, m.y, 0.3, 2, { sp: 0.8 }); } G.bus.emit('built', { n: good.length, ops: good }); (G as any).saveSoon?.(); return good.length;
  }
  function target(x: number, y: number, floors = false): Target | null {
    const S = base.S, lv = W().level, i = Math.floor(x), j = Math.floor(y), pn = (id: string) => base.pieces.get(id)?.name || '';
    const tile = (): Target | null => { for (const l of floors ? [lv + 1, lv] : [lv]) { const f = S.flights.findIndex((q) => q.lv === lv && i >= q.x && j >= q.y && (q.up === 'n' || q.up === 's' ? i === q.x && j < q.y + 4 : j === q.y && i < q.x + 4)); if (f >= 0) return { is: 'flight', i: f, x, y, name: 'Stairs' }; const k = tk(i, j, l); if (S.tiles[k]) return { is: 'tile', k, lv: l, x: i + 0.5, y: j + 0.5, name: l > lv ? pn('roof') || 'Roof' : pn('floor') || 'Floor' }; const g = S.gables.findIndex((q) => q.lv === lv && i >= q.x && j >= q.y && i < q.x + q.w && j < q.y + q.h); if (floors && g >= 0) return { is: 'gable', i: g, x, y, name: pn('gable') || 'Roof' }; } return null; };
    if (floors) { const t = tile(); if (t) return t; }
    let b: Target | null = null, bd = 0.25; for (const t of S.things) if (t.lv === lv) { const q = boxOf(t), d = hyp(x - clamp(x, q.x0, q.x1), y - clamp(y, q.y0, q.y1)); if (d < bd) { bd = d; b = { is: 'thing', t, x: t.x, y: t.y, name: pn(t.p) }; } } if (b) return b; bd = 0.34;
    for (const [a, c, d] of [[i, j, 'n'], [i, j + 1, 'n'], [i, j, 'w'], [i + 1, j, 'w']] as [number, number, Side][]) { const k = ek(a, c, d, lv), e = S.edges[k]; if (!e) continue; const r = d === 'n' ? Math.abs(y - c) : Math.abs(x - a); if (r < bd) { bd = r; b = { is: 'edge', k, e, d, ex: a, ey: c, ...middle({ x: a, y: c, d }), name: e.boards ? pn('boards') : e.plates ? pn('plates') : pn(e.p) }; } } if (b) return b;
    if (opt.salvage !== null) for (const p of W().props) { if (p.base || Math.abs(p.x - x) > 1.5 || Math.abs(p.y - y) > 1.5) continue; const D = PROPS[p.k]; if (!D) continue; const r = (p.rot || 0) & 1, hx = (r ? D.hd : D.hw) * (p.s || 1), hy = (r ? D.hw : D.hd) * (p.s || 1); if (Math.abs(p.x - x) > hx + 0.1 || Math.abs(p.y - y) > hy + 0.1) continue; const gives = (opt.salvage || scrapOf)(p, G); if (gives) return { is: 'prop', p, gives, x: p.x, y: p.y, name: D.name || 'Furniture' }; }
    return tile();
  }
  const back = (c: Costs, k: number) => { const o: Costs = {}; add(o, c, k); for (const i in o) { const n = Math.floor(o[i] + 0.01); if (n > 0) { any().items[i] = G.has(i) + n; G.ui.toast('+' + n + ' ' + (ITEM[i]?.name || i), ITEM[i]?.icon); } } }; // not give(): skills that find more scrap would make it out of nothing
  const rate = () => opt.refund ?? 1;
  /** does something stand on this floor, or hang on it */
  const uses = (k: string) => { const t = readTile(k), S = base.S; if (S.things.some((q) => q.lv === t.lv && Math.floor(q.x) === t.x && Math.floor(q.y) === t.y)) return true; return ([[0, 0, 'n', 0, -1], [0, 1, 'n', 0, 1], [0, 0, 'w', -1, 0], [1, 0, 'w', 1, 0]] as const).some(([a, b, d, u, v]) => { const e = S.edges[ek(t.x + a, t.y + b, d, t.lv)]; return !!e && !e.down && !site.solid(t.x + u, t.y + v, t.lv); }); };
  function remove(t: Target): string | null {
    const S = base.S;
    if (t.is === 'thing') { const p = base.pieces.get(t.t.p)!, whole_ = t.t.hp >= (p.hp || 50) - 0.5; back(base.price(p, ''), rate() * (whole_ ? 1 : 0.5)); if (t.t.rounds) G.give('rounds', t.t.rounds); if ((t.t.fuel || 0) >= 5) G.give('fuel', Math.floor(t.t.fuel! / 10 + 0.5)); takeAway(t.t); }
    else if (t.is === 'prop') { if (PROPS[t.p.k]?.cont && !any().looted.has(any().key(t.p))) return 'Search it first'; at(W().level, () => W().breakProp(t.p)); back(t.gives, 1); snd('wood.break', t); G.fx.burst('wood', t.x, t.y, 0.5, 12); }
    else if (t.is === 'edge') {
      const e = t.e, q = readEdge(t.k), scar = at(q.lv, () => W().scar(q.x, q.y, q.d)), k = rate() * (scar || e.down ? 0.5 : 1), pc = (id: string) => { const p = base.pieces.get(id); return p ? base.price(p, base.madeOf(p)[0]?.id || '') : {}; };
      if (e.down) { delete S.edges[t.k]; put(t.k, 0); }
      else if (e.boards) { back(pc('boards'), rate()); e.boards--; if (!e.boards) { delete e.boards; const c = e.under ?? e.code; delete e.under; if (!e.p && !e.plates) delete S.edges[t.k]; put(t.k, c); } else put(t.k, 8); }
      else if (e.plates) { back(pc('plates'), rate()); delete e.plates; const c = site.edge(q.x, q.y, q.d, q.lv); if (!e.p) delete S.edges[t.k]; put(t.k, c); }
      else { if (base.falling(site, [], t.k).length || base.loose(site, [], t.k).length) return 'That holds the roof up'; back(base.worth(e), k); delete S.edges[t.k]; put(t.k, e.was); }
    } else if (t.is === 'tile') {
      const q = readTile(t.k), o = S.tiles[t.k]; if (uses(t.k)) return 'Something stands on it'; if (S.flights.some((f) => f.lv === q.lv && Math.abs(f.x + 1.5 - q.x) < 3 && Math.abs(f.y + 1.5 - q.y) < 3) && q.lv) return 'The stairs are in the way'; delete S.tiles[t.k]; if (q.lv && base.falling(site).length) { S.tiles[t.k] = o; return 'Other floors hang on it'; } S.tiles[t.k] = o; const old = base.houses; delete S.tiles[t.k]; back(base.price(base.pieces.get(q.lv ? 'roof' : 'floor') || base.list[0], o.m), rate()); lay([q], old); feet();
    } else if (t.is === 'gable') { const g = S.gables[t.i], old = base.houses; S.gables.splice(t.i, 1); back(base.price(base.pieces.get('gable') || base.list[0], g.m, g.w * g.h - holes(g)), rate()); heal([g]); lay([g], old); }
    else { const f = S.flights[t.i], old = base.houses; if (W().ramp(G.player.x, G.player.y)) return 'You are standing on them'; S.flights.splice(t.i, 1); back(base.price(base.pieces.get('stairs') || base.list[0], f.m), rate()); lay([{ x: f.x, y: f.y, w: 4, h: 4 }], old); }
    snd('loot', { x: t.x, y: t.y }); G.fx.burst('dust', t.x, t.y, 0.4, 8); G.bus.emit('unbuilt', { is: t.is }); (G as any).saveSoon?.(); return null;
  }
  /** nobody hangs in the air */
  const feet = () => { if (W().level > 0) any().floors.drop(); };

  // ---------- what the engine lets fall ----------
  /** a place that came down is open to the sky for good, unless somebody builds there again */
  function heal(tiles: { x: number; y: number; w?: number; h?: number }[]) { const F = W().falls; if (F) for (const q of tiles) for (let y = q.y; y < q.y + (q.h || 1); y++) for (let x = q.x; x < q.x + (q.w || 1); x++) { const c = F[Math.floor(x / CELL) + ',' + Math.floor(y / CELL)]; if (c) c[(((y % CELL) + CELL) % CELL) * CELL + (((x % CELL) + CELL) % CELL)] = 0; } }
  const holes = (g: { x: number; y: number; w: number; h: number; lv: number }) => { let n = 0; for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) { const f = W().fallen(x, y); n += +(f >= 0 && f <= g.lv); } return n; };
  /** src/falls.ts took a part of one of our houses down, with all the dust that belongs to it. Floors are gone then, a pitched roof keeps the hole until it is mended. */
  function fell(tiles: [number, number, number][]) {
    const S = base.S, old = base.houses, flat: { x: number; y: number }[] = [];
    for (const [x, y, lv] of tiles) { if (!base.gableAt(x, y, lv)) flat.push({ x, y }); for (let l = lv + 1; l < 9; l++) { delete S.tiles[tk(x, y, l)]; for (const t of S.things.filter((q) => q.lv === l && Math.floor(q.x) === x && Math.floor(q.y) === y)) takeAway(t); } }
    for (const g of [...S.gables]) if (holes(g) > g.w * g.h * 0.6) { S.gables = S.gables.filter((o) => o !== g); flat.push(g); }
    for (const k in S.edges) { const q = readEdge(k); if (q.lv && !site.solid(q.x, q.y, q.lv) && !site.solid(q.x - (q.d === 'w' ? 1 : 0), q.y - (q.d === 'n' ? 1 : 0), q.lv)) { delete S.edges[k]; put(k, 0); } }
    heal(flat); lay(tiles.map(([x, y]) => ({ x, y })), old); fallT = 0.35; feet();
  }

  // ---------- wear and repair ----------
  function wear(t: Target): number { if (t.is === 'thing') return 1 - t.t.hp / (base.pieces.get(t.t.p)!.hp || 50); if (t.is === 'gable') { const g = base.S.gables[t.i], n = holes(g); return n ? 0.3 + (0.7 * n) / (g.w * g.h) : 0; } if (t.is !== 'edge') return 0; if (t.e.down) return 1; const q = readEdge(t.k); return at(q.lv, () => Math.max(any().wreck?.wear(q) || 0, W().scar(q.x, q.y, q.d) ? 0.3 : 0, t.e.code === 2 && !t.e.boards && W().edge(q.x, q.y, q.d) === 3 ? 0.5 : 0, any().doorHp[t.k] !== undefined && W().made.get(t.k)?.tough ? 1 - any().doorHp[t.k] / (W().made.get(t.k).tough * 1.4) : 0)); }
  const mendCost = (t: Target): Costs => (t.is === 'gable' ? base.price(base.pieces.get('gable') || base.list[0], base.S.gables[t.i].m, holes(base.S.gables[t.i])) : t.is === 'edge' && t.e.down ? whole(add({}, base.worth(t.e), 0.5)) : wear(t) > 0.5 ? { scrap: 1 } : {});
  function mend(t: Target): string | null {
    if (wear(t) < 0.02) return 'Nothing is broken here'; const c = base.free ? {} : mendCost(t); if (!has(c)) return 'You have too little for that'; pay(c);
    if (t.is === 'thing') t.t.hp = base.pieces.get(t.t.p)!.hp || 50; else if (t.is === 'gable') { const g = base.S.gables[t.i]; heal([g]); lay([g]); } else if (t.is === 'edge') { delete t.e.down; put(t.k, t.e.boards ? 8 : t.e.code); }
    snd('door.bash', { x: t.x, y: t.y, vol: 0.4, pitch: 1.7 }); G.fx.burst('dust', t.x, t.y, 1, 6); return null;
  }
  function damaged(x: number, y: number, r: number): Target[] {
    const L: Target[] = [], lv = W().level; for (const t of base.S.things) if (t.lv === lv && hyp(t.x - x, t.y - y) < r) L.push({ is: 'thing', t, x: t.x, y: t.y, name: base.pieces.get(t.p)!.name });
    for (const k in base.S.edges) { const q = readEdge(k); if (q.lv !== lv || Math.abs(q.x - x) > r || Math.abs(q.y - y) > r) continue; const m = middle(q); if (hyp(m.x - x, m.y - y) < r) L.push({ is: 'edge', k, e: base.S.edges[k], d: q.d, ex: q.x, ey: q.y, ...m, name: '' }); }
    base.S.gables.forEach((g, i) => { const gx = g.x + g.w / 2, gy = g.y + g.h / 2; if (g.lv === lv && hyp(gx - x, gy - y) < r + g.w / 2) L.push({ is: 'gable', i, x: gx, y: gy, name: base.pieces.get('gable')?.name || 'Roof' }); });
    return L.filter((t) => wear(t) > 0.02).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y));
  }
  /** The engine breaks walls and doors without asking. This compares what stands there with what we put up */
  function look() {
    const S = base.S, w = W(); if (w.version === seen) return; seen = w.version; let broke = false;
    for (const k in S.edges) {
      const e = S.edges[k]; if (e.down) continue; const q = readEdge(k); if (w.idx(q.x, q.y) < 0) continue; const c = site.edge(q.x, q.y, q.d, q.lv);
      if (e.boards) { if (c === 8) continue; delete e.boards; const u = e.under ?? e.code; delete e.under; if (!e.p && !e.plates) delete S.edges[k]; put(k, u === 2 ? 3 : u); const m = middle(q); G.bus.emit('boardsOff', { ...m, lv: q.lv }); continue; }
      if (c === e.code || ((e.code === 4 || e.code === 5) && (c === 4 || c === 5)) || (e.code === 2 && c === 3 && !at(q.lv, () => w.scar(q.x, q.y, q.d)))) continue;
      const st = (at(q.lv, () => +(w.scar(q.x, q.y, q.d) || 0)) >> 4) & 7; if (st === 2 && c === 3) continue; broke = true; if (e.p) { e.down = 1; w.made.delete(k); } else delete S.edges[k];
    }
    if (broke) fallT = 0.35;
  }
  /** What nothing holds up comes down, on whoever stands below. */
  function collapse() {
    const S = base.S, bad = base.falling(site), roofs = base.loose(site); if (!bad.length && !roofs.length) return; const old = base.houses, tiles: any[] = [], w = W(), P = G.player;
    for (const k of bad) { const q = readTile(k); tiles.push(q); delete S.tiles[k]; for (const t of [...S.things]) if (t.lv === q.lv && Math.floor(t.x) === q.x && Math.floor(t.y) === q.y) takeAway(t); }
    for (const g of roofs) { S.gables = S.gables.filter((o) => o !== g); for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) tiles.push({ x, y, lv: g.lv + 1 }); } const gone = new Set(tiles.map((q) => tk(q.x, q.y, q.lv)));
    S.flights = S.flights.filter((f) => !f.lv || site.solid(f.x, f.y, f.lv) || !gone.has(tk(f.x, f.y, f.lv))); lay(tiles, old);
    for (const k in S.edges) { const q = readEdge(k); if (!q.lv || !tiles.some((o) => o.lv === q.lv && Math.abs(o.x - q.x) < 2 && Math.abs(o.y - q.y) < 2)) continue; if (!site.solid(q.x, q.y, q.lv) && !site.solid(q.x - (q.d === 'w' ? 1 : 0), q.y - (q.d === 'n' ? 1 : 0), q.lv)) { delete S.edges[k]; put(k, 0); } }
    const m = around(tiles), cx = (m[0] + m[2]) / 2, cy = (m[1] + m[3]) / 2; snd('quake', { x: cx, y: cy }); snd('wood.break', { x: cx, y: cy }); G.fx.shake(clamp(1.1 - hyp(cx - P.x, cy - P.y) / 25)); G.noise(cx, cy, 24, 'crash');
    for (const q of tiles) { if (q.lv - 1 === w.level) { G.fx.burst('dust', q.x + 0.5, q.y + 0.5, 1.6, 7, { sp: 1.6 }); G.fx.burst('wood', q.x + 0.5, q.y + 0.5, 2.2, 3, { sp: 1.4 }); if (Math.floor(P.x) === q.x && Math.floor(P.y) === q.y && !P.vehicle) G.hurtPlayer(22, null, 'fall'); } any().floors.on(q.lv - 1, () => { for (const d of G.near(q.x + 0.5, q.y + 0.5, 0.8)) G.hurt(d, 60, { kind: 'skill', stagger: 2 }); }); }
    feet(); G.bus.emit('collapse', { x: cx, y: cy, n: tiles.length, lv: Math.min(...tiles.map((q) => q.lv)) - 1, tiles: tiles.map((q) => [q.x, q.y, q.lv - 1]) });
  }

  // ---------- being attacked ----------
  function hurtThing(t: Thing, dmg: number, by: string) {
    if (dmg <= 0) return; t.hp -= dmg; const p = base.pieces.get(t.p)!, metal = !!p.gives || !!p.takes || !!p.keeps; G.fx.burst(metal ? 'spark' : 'wood', t.x, t.y, 0.7, 4); if (t.hp > 0) return;
    snd(metal ? 'car.crash' : 'wood.break', { x: t.x, y: t.y, vol: 0.7 }); G.fx.burst(metal ? 'spark' : 'wood', t.x, t.y, 0.7, 20, { sp: 3 }); G.fx.burst('dust', t.x, t.y, 0.4, 8); G.bus.emit('broke', { what: 'thing', kind: t.p, x: t.x, y: t.y, lv: t.lv, by, stage: 4, stuff: metal ? 'metal' : 'wood' }); B.doings.broken(t); takeAway(t);
  }
  /** Foes that stand in front of something of ours tear at it. Walls, doors and boards are the engine's own business: see bash() in src/actors.ts */
  function foes(dt: number) {
    const w = W(); for (const d of G.foes as any[]) {
      if (d.dead) continue; if (d.raid) press(d, dt); if (d.stag > 0 || (d.st !== 'chase' && !d.raid && !claws.has(d.id))) continue; const c = claws.get(d.id); if (c && (c.t -= dt) > 0) continue; if (!d.wx && !d.wy) continue; const l = hyp(d.wx, d.wy) || 1; if (d.moved > l * G.dt * 0.35) { if (c) claws.delete(d.id); continue; }
      const nx = d.x + (d.wx / l) * 0.75, ny = d.y + (d.wy / l) * 0.75, str = d.affix.includes('heavy') ? 34 : 15;
      for (const t of base.S.things) { if (t.lv !== w.cur || Math.abs(t.x - d.x) > 2 || Math.abs(t.y - d.y) > 2) continue; const b = boxOf(t); if (PROPS[base.pieces.get(t.p)?.prop || '']?.soft || hyp(nx - clamp(nx, b.x0, b.x1), ny - clamp(ny, b.y0, b.y1)) > 0.2) continue; d.atk = 0.5; d.did = true; claws.set(d.id, { t: R.r(0.8, 1.3) }); hurtThing(t, str, 'claw'); break; } }
    if (claws.size > 300) claws.clear();
  }
  /** Who came for the base does not lose interest after a few seconds. With no way in, they take it out on what stands outside. */
  function press(d: any, dt: number) {
    if ((d.raid -= dt) <= 0) { d.raid = 0; return; } if ((d.urge = (d.urge || 0) - dt) > 0 || d.los) return; d.urge = R.r(2, 4); const w = W(), P = G.player, k = w.idx(Math.floor(d.x), Math.floor(d.y)); if (k < 0 || hyp(P.x - d.x, P.y - d.y) > 70) return;
    if (any().flow[k] === 65535 && P.lv === w.cur) { let best: Thing | null = null, bd = 24; for (const t of base.S.things) { if (t.lv !== w.cur || PROPS[base.pieces.get(t.p)?.prop || '']?.soft || w.indoor(t.x, t.y)) continue; const q = hyp(t.x - d.x, t.y - d.y) + ((t.id * 7 + d.id * 3) % 5); if (q < bd) { bd = q; best = t; } } if (best) { Object.assign(d, { st: 'look', tx: best.x, ty: best.y, lookT: 6 }); return; } }
    Object.assign(d, { st: 'chase', lastT: G.t, lastX: P.x, lastY: P.y });
  }
  function impact(e: Impact) {
    if (e.kind === ('shove' as any) || e.hit || e.kind === 'claw') return; const lv = W().cur;
    for (const t of [...base.S.things]) { if (t.lv !== lv) continue; const b = boxOf(t), d = hyp(e.x - clamp(e.x, b.x0, b.x1), e.y - clamp(e.y, b.y0, b.y1)); if (e.kind === 'blast') { const r = (e.r || 3) * 0.95; if (d < r) hurtThing(t, e.dmg * (1 - (d / r) * 0.65), 'blast'); } else if (d < 0.25) { hurtThing(t, e.dmg * (e.kind === 'gun' ? 0.4 : e.kind === 'fire' ? 0.5 : 1), e.kind); if (e.kind !== 'car') break; } }
  }
  function raid(r: Raid | number): any[] {
    const q = typeof r === 'number' ? { n: r } : r, p = G.player, L: any[] = [], w = W(), far = q.far || 27; for (let i = 0; i < q.n; i++) for (let k = 0; k < 14; k++) { const a = q.from !== undefined ? q.from + R.r(-0.5, 0.5) : (i / q.n) * 6.283 + R.r(-0.4, 0.4), d = far + R.r(-3, 6) - k, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, o = w.idx(Math.floor(x), Math.floor(y)); if (o < 0 || w.solidTile(o) || w.indoor(x, y) || site.water(Math.floor(x), Math.floor(y))) continue; const f: any = G.spawnFoe(x, y, { aware: 1 } as any); Object.assign(f, { st: 'chase', lastT: G.t, lastX: p.x, lastY: p.y, raid: 240, keep: true }); L.push(f); break; }
    if (L.length) G.bus.emit('raid', { n: L.length }); return L;
  }

  // ---------- the module ----------
  const B: Builder = {
    id: 'building', base, opt, site, raid, build, target, remove, mend, wear, damaged, hurtThing, has, show, doings: null as any,
    get g() { return G; }, get building() { return G?.ui.screen?.id === 'build'; }, get size() { return base.size; }, piece: (id) => base.pieces.get(id)!, prop: (t) => props.get(t.id),
    open(piece) { const p = G.player; if (G.ui.screen || p.vehicle || (p as any).down || G.cut) return; if (G.flags.noBuilding) { G.ui.toast('You cannot build here'); return; } G.ui.open(buildScreen(B, piece)); },
    plan(id, m, a, b = a, rot = 0) { const p = base.pieces.get(id)!; return base.plan(p, m || base.madeOf(p)[0]?.id || '', a, b, rot, W().level, site); },
    load(d) { base.reset(d); },
    save() { return base.S.n > 1 ? { ...base.S, at: B.doings.now } : null; },
    init(g) {
      if (G !== g && G) base.dirty(); G = g; props.clear(); claws.clear(); seen = -1; fallT = 0; B.doings = new Doings(B); (g as any).handsFull = false; const w = W(); w.made.clear(); w.patches.push(patch);
      for (const k in base.S.edges) know(k); if (Object.keys(base.S.tiles).length || base.S.gables.length || base.S.flights.length) { const b = around([...base.houses, ...Object.keys(base.S.tiles).map(readTile), ...base.S.flights.map((f) => ({ x: f.x, y: f.y, w: 4, h: 4 }))]); w.refresh(b[0], b[1], b[2], b[3]); } else if (w.made.size && w.gfx) { w.queue = [...new Set([...w.queue, ...w.meshes.keys()])]; }
      for (const t of base.S.things) show(t); let n = 0; while (w.queue.length && n++ < 200) { w.pump(1); } g.bus.on('impact', impact); /* nobody sleeps while a raid is on its way */ (g as any).hunted.push(() => (g.foes as any[]).some((d) => d.raid > 0 && !d.dead && hyp(d.x - g.player.x, d.y - g.player.y) < 70)); g.bus.on('collapse', (e: any) => { if (e.b?.type === 'base') fell(e.tiles); }); g.bus.on('dusk', () => { const r = opt.night?.(base.size, g); if (r && near(45)) { g.flags['building.raid'] = 1; B.doings.later(R.r(20, 60), () => raid(r)); } }); g.bus.on('short', (e) => B.doings.short(e));
      // a game that never asked for breakable walls keeps its own, and only what the player built gives way. Doors and windows break as they did before
      if (!g.breaking) g.breaking = ownBreaks ||= { can: (p) => (W().madeAt(p.x, p.y, p.d) ? 1 : [2, 4, 5, 6, 7, 8, 11, 14].includes(p.code)) };
      (g as any).menuRows?.push(() => (g.flags.noBuilding ? [] : [['Build a base', 'Walls, power, traps and a roof over your head', () => { (g.ui as any).closeAll(); B.open(); }]]));
    },
    update(g, dt) {
      look(); if (fallT > 0 && (fallT -= dt) <= 0) { collapse(); look(); } if (!g.ui.screen) { if ((g as any).handsFull) (g as any).handsFull = false; const i = g.input as any; if ((i.hit('KeyB') || i.hit('down')) && !(i.pad && i.down('lb'))) B.open(); }
      any().floors.each(() => foes(dt)); B.doings.update(dt);
      // the roofs of a house in several parts lift together
      const p = g.player as any; if (p.inside >= 15_000_000) { const h = base.houseOf(p.inside); if (h && h.kin.length > 1) for (const id of h.kin) if (id !== h.id) { const c = any().cuts.find((q: any) => q.id === id); if (c) c.k = clamp(c.k + dt * 12); else if (any().cuts.length < 4) any().cuts.push({ id, k: 0.01 }); } }
    },
    draw() { if (!B.doings) return; // the picture behind the title is drawn before a game begins
      B.doings.draw(); (G.ui.screen as any)?.id === 'build' && (G.ui.screen as any).world(); },
    interact() { return B.building ? [] : B.doings.acts(); },
  };
  const near = (r: number) => base.S.things.some((t) => hyp(t.x - G.player.x, t.y - G.player.y) < r) || base.houses.some((h) => hyp(h.x - G.player.x, h.y - G.player.y) < r);
  void blank; void wire; return B;
}
