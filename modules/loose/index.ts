// Loose things: crates, barrels, chairs, bottles and whatever else a game names can be shoved, carried, thrown, stacked and smashed.
// sim.ts moves them, kinds.ts says what they weigh. A thing at rest is an ordinary prop of the map and costs nothing: only what moves is worked out and drawn one by one.
import type { Game, Impact, Module, Prop } from '../../src/api';
import * as D from '../../game/data';
import { LH } from '../../src/api';
import * as pix from '../../src/pix';
import { PROPS } from '../../src/props';
import { T, TEX } from '../../src/tex';
import { R, clamp, col, hyp, type Frame } from '../../src/util';
import { VOID } from '../../src/world';
import { KINDS, STUFFS, type Kind } from './kinds';
import { Sim, body, facing, reach, square, type Block, type Body } from './sim';
/** what a drum of this blows up as, by the names in modules/atmosphere/fuels.ts */ const FED: Record<string, string> = { fuel: 'petrol', oil: 'oil', gas: 'gas' };
export { KINDS, STUFFS, type Kind, type Stuff } from './kinds';

export interface Options {
  /** more kinds, other numbers for these, or null for a prop that stays where it is */ kinds?: Record<string, Partial<Kind> | null>;
  /** asked before a prop of the map is touched for the first time. No keeps it where it is */ can?(p: Prop, g: Game): boolean;
  /** what may be picked up and thrown. All that is light enough when left out */ carry?: boolean;
  /** how many pieces of broken things stay lying in the world, 300 by default. The oldest go */ pieces?: number;
  /** felled trees (event `logs`) become logs to carry and roll, and a broken one gives this item. Left out, whoever felled the tree gets the wood at once */ logs?: string;
}
/** One thing that was moved at least once, or put into the world by the game. Things nobody touched stay props of the map */
export interface Thing {
  id: number; k: string; lv: number; hp: number; b: Body; /** the middle of it, seen from the origin of its prop */ off: number[]; parts: number[][] | null; tint?: string; s: number;
  /** as long as it lies still it is this prop */ prop: any; /** who set it moving last */ by: string; /** seconds it still counts as thrown */ hot: number; /** a piece of something broken */ bit?: boolean; looted?: boolean; fuse?: number; tag?: string; box?: any; quiet?: number; struck?: Set<any>; late?: number; from?: { x: number; y: number };
  /** boxes of its model that have come off, by their number */ gone?: number[]; /** litres left in it, once it has a hole */ fuel?: number; /** seconds until the fire in it reaches the rest */ burn?: number; /** charred: it was fire that broke it */ burnt?: boolean; drip?: number; /** on its way over: it stops on its side and does not roll on */ tips?: boolean;
}
export interface Loose extends Module {
  things: Map<number, Thing>; kinds: Record<string, Kind>;
  /** puts a thing into the world. With a speed it flies, otherwise it falls into place */ spawn(kind: string, x: number, y: number, o?: { z?: number; a?: number; /** on its side, pointing towards a */ lay?: boolean; vx?: number; vy?: number; vz?: number; lv?: number; tint?: string; tag?: string; by?: string }): Thing | null;
  /** makes a prop of the map, or one that lies still, a thing that moves */ wake(p: any): Thing | null;
  /** is this prop one that this module moves and breaks? Others leave it alone then */ owns(p: any): boolean;
  /** a knock: a speed in metres a second for a thing of 25 kilos, less for heavier ones */ knock(t: Thing, vx: number, vy: number, vz: number, by?: string): void;
  smash(t: Thing, by?: string): void; /** over it goes, away from this direction in radians */ tip(t: Thing, a: number): void; /** a hole in it: what is inside runs out */ pierce(t: Thing, by?: string): void; /** sets what is inside it on fire */ ignite(t: Thing, by?: string): void; remove(t: Thing): void; /** what the player carries */ readonly held: Thing | null; pick(t: Thing): boolean; /** towards a place, or straight ahead */ hurl(x?: number, y?: number): void; drop(): void;
}

/** how high things stop at the sides of tiles, by edge code: bottom, top */
const TALL: Record<number, number[][]> = { 1: [[0, 3]], 2: [[0, 3]], 3: [[0, 0.95], [2.05, 3]], 4: [[0, 3]], 5: [[2.12, 3]], 6: [[0, 1]], 7: [[0, 2.1]], 8: [[0, 3]], 9: [[0, 0.85]], 10: [[0, 1.5]], 11: [[0, 3]], 12: [[2.12, 3]], 13: [[0, 3.4]], 14: [[0, 1.3]], 15: [[0, 0.9]] };
/** which edges are in the way of something held at this height, for World.cast */ const inWay = (z: number) => Array.from({ length: 16 }, (_, c) => +(TALL[c] || []).some(([a, b]) => z >= a && z < b)), LOW = inWay(0.5), HIGH = inWay(1.3);
const CALM = 260, FAR = 80;
pix.KEYS['loose.throw'] = ['RT', 'LMB'];

export function loose(opt: Options = {}): Loose {
  const kinds: Record<string, Kind> = {}; for (const k of new Set([...Object.keys(KINDS), ...Object.keys(opt.kinds || {})])) { const o = opt.kinds?.[k]; if (o === null) continue; kinds[k] = Object.assign({ mass: 20, hp: 40, stuff: 'wood' }, KINDS[k], o); }
  let G!: Game, sims = new Map<number, Sim>(), next = 1, held: Thing | null = null, wait: Thing[] = [], shown: Thing[] = [], bits: Thing[] = [], bakeT = 0, pushT = 0, swallow = 0, sounds = 0, eat: (() => boolean) | null = null, /** a hard hit or a change of level: hands open in the next frame */ letGo = false, frame = 0; const things = new Map<number, Thing>();
  const W = () => G.world as any, stuffOf = (t: Thing) => STUFFS[t.bit ? t.tag! : kinds[t.k]?.stuff] || STUFFS.wood;

  // ---------- the world as the simulation sees it ----------
  function sim(lv: number) {
    let s = sims.get(lv); if (s) return s;
    s = new Sim({
      floor(x, y) { const w = W(), k = w.idx(Math.floor(x), Math.floor(y)); if (k < 0) return 0; if (w.mat[k] === VOID || w.fl[k] & 64 && !w.ramps.has(k)) return -Infinity; if (w.mat[k] === T.water && !(w.fl[k] & 1)) { const q = G_().waters?.at(x, y, lv); return q && q.depth < 1.6 ? Math.min(0, (q.top ?? q.depth) - q.depth) : -Infinity; } return w.ramps.size ? w.height(x, y) : 0; },
      blocks(x0, y0, x1, y1, out: Block[]) {
        const w = W(), i0 = Math.floor(x0), j0 = Math.floor(y0), i1 = Math.floor(x1), j1 = Math.floor(y1);
        for (let j = j0; j <= j1 + 1; j++) for (let i = i0; i <= i1 + 1; i++) { const k = w.idx(i, j); if (k < 0) continue; const n = w.wn[k], e = w.ww[k];
          // a wall is one piece to whatever slides along it, also where two tiles meet
          if (n) for (const [z0, z1] of TALL[n] || []) out.push({ x0: i, y0: j - 0.07, z0, x1: i + 1, y1: j + 0.07, z1, of: { edge: [i, j, 'n'], code: n }, on: (w.wn[w.idx(i - 1, j)] === n ? 1 : 0) | (w.wn[w.idx(i + 1, j)] === n ? 2 : 0) }); if (e) for (const [z0, z1] of TALL[e] || []) out.push({ x0: i - 0.07, y0: j, z0, x1: i + 0.07, y1: j + 1, z1, of: { edge: [i, j, 'w'], code: e }, on: (w.ww[w.idx(i, j - 1)] === e ? 4 : 0) | (w.ww[w.idx(i, j + 1)] === e ? 8 : 0) });
          const c = i <= i1 && j <= j1 && w.cols[k]; if (c) for (const q of c) if (!q.thing && !out.some((o) => o.of === q)) out.push({ x0: q.x0, y0: q.y0, z0: 0, x1: q.x1, y1: q.y1, z1: q.h, of: q }); }
      },
    }); sims.set(lv, s); return s;
  }

  // ---------- making things ----------
  const bounds = (parts: number[][]) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [x, y, z, w, d, h] of parts) { const a = [x - w / 2, y - d / 2, z], e = [x + w / 2, y + d / 2, z + h]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a[i]); hi[i] = Math.max(hi[i], e[i]); } } return { off: [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), h: [0, 1, 2].map((i) => Math.max(0.02, (hi[i] - lo[i]) / 2)) }; };
  const scaled = (k: string, s: number) => (s === 1 ? PROPS[k].b : PROPS[k].b.map((q) => [...q.slice(0, 6).map((v) => v * s), ...q.slice(6)]));
  function make(k: string, lv: number, s = 1): Thing {
    const K = kinds[k], { off, h } = bounds(scaled(k, s)), S = STUFFS[K.stuff] || STUFFS.wood, r = Math.max(h[0], h[1]), shape = K.shape || 'box';
    const b = body(next, shape, shape === 'box' ? h : shape === 'ball' ? [r, r, r] : [r, r, h[2]], K.mass * s ** 3, { bounce: K.bounce ?? S.bounce, grip: K.grip ?? S.grip });
    const t: Thing = { id: next++, k, lv, hp: K.hp, b, off, parts: s === 1 ? null : scaled(k, s), s, prop: null, by: '', hot: 0 }; b.data = t; return t;
  }
  /** the boxes it still has, after some have come off */
  function strip(t: Thing, gone: number[]) { t.gone = gone; t.parts = scaled(t.k, t.s).filter((_, i) => !gone.includes(i)); }
  function enter(t: Thing) { things.set(t.id, t); sim(t.lv).add(t.b); return t; }
  function spawn(k: string, x: number, y: number, o: any = {}): Thing | null {
    if (!kinds[k] || !PROPS[k]) return null; const t = make(k, o.lv ?? W().cur, o.s || 1); t.tint = o.tint; t.tag = o.tag; const c = Math.cos(o.a || 0), n = Math.sin(o.a || 0); t.b.m = o.lay ? [0, 0, -1, -n, c, 0, c, n, 0] : facing(o.a || 0); t.b.p = [x, y, (o.z || 0) + reach(t.b)[2] + 0.002]; t.b.v = [o.vx || 0, o.vy || 0, o.vz || 0]; t.by = o.by || ''; if (o.vx || o.vy || o.vz) { t.hot = 2; t.b.w = [R.r(-5, 5), R.r(-5, 5), R.r(-3, 3)]; } enter(t);
    if (!o.vx && !o.vy && !o.vz) { t.b.rest = true; const s = sim(t.lv); s.awake = s.awake.filter((q) => q !== t.b); lie(t); } return t;
  }
  const owns = (p: any): boolean => !!p.thing || !!kinds[p.k] && !!PROPS[p.k] && p.loose !== false && !(opt.can && !opt.can(p, G));
  function wake(p: any): Thing | null {
    if (p.thing) { rouse(p.thing); return p.thing; } if (!owns(p)) return null;
    const w = W(), t = make(p.k, w.cur, p.s || 1), m = facing((p.rot || 0) * Math.PI / 2), o = t.off; t.tint = p.tint; t.tag = p.tag; t.b.m = m; t.b.p = [p.x + m[0] * o[0] + m[3] * o[1], p.y + m[1] * o[0] + m[4] * o[1], o[2]];
    const key = keyOf(p); if (G_().looted.has(key)) t.looted = true; w.lift(p); enter(t); shown.push(t); t.late = 4; return t;
  }
  const G_ = () => G as any, keyOf = (q: any) => G_().key(q);
  /** from lying still to moving */
  function rouse(t: Thing) { if (t.prop) { G.world.at(t.lv, () => { t.looted = G_().looted.has(keyOf(t.prop)); }); W().take(t.prop); t.prop = null; } const i = wait.indexOf(t); if (i >= 0) wait.splice(i, 1); sim(t.lv).wake(t.b); }
  function frameOf(t: Thing): Frame { const { m, p } = t.b, o = t.off; return [...m, p[0] - m[0] * o[0] - m[3] * o[1] - m[6] * o[2], p[1] - m[1] * o[0] - m[4] * o[1] - m[7] * o[2], p[2] - m[2] * o[0] - m[5] * o[1] - m[8] * o[2]]; }
  /** from moving to lying still: it becomes part of the map's picture, and blocks the way if it is large enough */
  function lie(t: Thing) {
    clear(t); const p = t.b.p, prop: any = { k: t.k, x: p[0], y: p[1], rot: 0, lv: t.lv, m: frameOf(t), parts: t.parts || undefined, tint: t.tint, tag: t.bit ? undefined : t.tag, thing: t, key: 'loose' + t.id, s: t.s, lost: () => { t.prop = null; ash(t); gone(t); } }; const box = boxOf(t); if (box) { box.p = prop; prop.box = box; }
    t.prop = prop; W().put(prop); G.world.at(t.lv, () => { if (t.looted) G_().looted.add(keyOf(prop)); else if (!t.bit) G_().looted.delete(keyOf(prop)); }); t.hot = 0; t.struck = undefined; t.late = 0; shown.push(t);
  }
  function boxOf(t: Thing) { if (t.bit) return null; const r = reach(t.b), p = t.b.p, z = p[2] - r[2]; if (z > 1.1 || Math.max(r[0], r[1]) < 0.16) return null; const f = r[0] * r[1] > 0.12 ? 1 : 0.9; return { x0: p[0] - r[0] * f, y0: p[1] - r[1] * f, x1: p[0] + r[0] * f, y1: p[1] + r[1] * f, h: p[2] + r[2], thing: t } as any; }
  /** a moving thing in the way of people */
  function clear(t: Thing) { if (t.box) { G.world.at(t.lv, () => W().dropBox(t.box)); t.box = null; } }
  function gone(t: Thing) { clear(t); things.delete(t.id); sim(t.lv).remove(t.b); const i = bits.indexOf(t); if (i >= 0) bits.splice(i, 1); const j = wait.indexOf(t); if (j >= 0) wait.splice(j, 1); if (held === t) held = null; }
  function remove(t: Thing) { if (t.prop) { const p = t.prop; t.prop = null; W().take(p); } gone(t); }

  // ---------- breaking ----------
  function smash(t: Thing, by = t.by) {
    if (!things.has(t.id)) return; if (t.bit) { remove(t); return; } const K = kinds[t.k], S = stuffOf(t), b = t.b, p = [...b.p], parts = t.parts || PROPS[t.k].b, fuel = !K.leak ? 1 : (t.fuel ?? K.leak.n) / K.leak.n, F = frameOf(t), v = [...b.v], lv = t.lv, looted = t.looted ?? (t.prop && G_().looted.has(keyOf(t.prop))); remove(t);
    G_().floors.on(lv, () => {
      const at = { x: p[0], y: p[1] }; G.fx.burst(S.burst as any, p[0], p[1], p[2], 10 + Math.min(16, K.mass / 2), { sp: 3, up: 2 }); if (S.burst === 'wood') G.fx.burst('dust', p[0], p[1], p[2], 5); G.sound.play(K.crash || S.crash, { ...at, vol: clamp(0.5 + K.mass / 40, 0.5, 1.1), pitch: (S.pitch || 1) * clamp(1.15 - K.mass / 200, 0.8, 1.15) * R.r(0.94, 1.06) }); if (K.mass > 8) G.sound.play('loose.bits', { ...at, vol: clamp(K.mass / 40, 0.3, 1) }); G.noise(p[0], p[1], 7 + Math.min(12, K.mass / 2), by !== 'player' ? 'world' : t.hot > 0 ? 'lure' : 'player');
      if (K.stuff === 'glass' && p[2] < 1) W().mark('brokenglass', p[0], p[1], 0.7); shed(t, 99, by, true); pieces(t.gone ? t.parts! : parts, F, v, K, t.burnt ? '#2a2422' : t.tint, lv, by, t.burnt); if (t.burnt) G.fx.fire(p[0], p[1], clamp(K.mass / 60, 0.3, 0.7), 5, 1, 'world'); else spill(t, p, looted); if (K.leak && fuel > 0.03) G.bus.emit('spill', { what: K.leak.what, x: p[0], y: p[1], lv, n: K.leak.n * fuel * (K.blast ? 0.4 : 1), by }); if (t.k === 'log' && opt.logs) G_().drops.push({ x: p[0], y: p[1], k: 'item', item: opt.logs, n: 1, t: 0 }); G.bus.emit('broke', { what: 'thing', x: p[0], y: p[1], lv, stuff: K.stuff, by, a: Math.atan2(v[1], v[0]), thing: t });
    });
    if (K.blast && !t.fuse && fuel > 0.05) blasts.push({ x: p[0], y: p[1], t: 0.02, lv, r: K.blast[0] * (0.65 + 0.35 * fuel), d: K.blast[1] * (0.5 + 0.5 * fuel), by, fuel: FED[K.leak?.what || ''] });
  }
  let blasts: { x: number; y: number; t: number; lv: number; r: number; d: number; by: string; fuel?: string }[] = [];
  /** a thing falls apart into the boxes it is drawn with, the large ones once more in two or three */
  function pieces(parts: number[][], F: Frame, v: number[], K: Kind, tint: string | undefined, lv: number, by: string, all = false) {
    const L: number[][] = [], S = STUFFS[K.stuff] || STUFFS.wood, small = K.mass < 4; for (const q of parts) { const [x, y, z, w, d, h] = q, vol = w * d * h; if (vol < (small ? 1e-6 : 1.2e-4)) continue; const thick = Math.min(w, d, h);
      if (thick > 0.25 && !small) { // a full box is only a picture of boards: its sides fly, not a lump
        const t = 0.05, n = K.stuff === 'metal' ? 1 : 2; for (let i = 0; i < n; i++) { const e = (i + 0.5) / n; L.push([x - w / 2 + t / 2, y - d / 2 + d * e, z, t, d / n * 0.92, h, ...q.slice(6)], [x + w / 2 - t / 2, y - d / 2 + d * e, z, t, d / n * 0.92, h, ...q.slice(6)], [x - w / 2 + w * e, y - d / 2 + t / 2, z, w / n * 0.92, t, h, ...q.slice(6)], [x - w / 2 + w * e, y + d / 2 - t / 2, z, w / n * 0.92, t, h, ...q.slice(6)]); } continue; }
      const long = Math.max(w, d, h), n = small ? 1 : long > 0.7 ? 2 : 1; for (let i = 0; i < n; i++) { const e = (i + 0.5) / n; L.push(w === long ? [x - w / 2 + w * e, y, z, w / n, d, h, ...q.slice(6)] : d === long ? [x, y - d / 2 + d * e, z, w, d / n, h, ...q.slice(6)] : [x, y, z + h * (e - 0.5 / n), w, d, h / n, ...q.slice(6)]); } }
    const busy = moving(), max = busy > CALM ? 0 : busy > CALM / 2 ? 5 : 14; while (L.length > max) L.splice(R.i(0, L.length - 1), 1); if (small && K.stuff !== 'wood') { const c = L[0]?.slice(6) || [0.6, 0.7, 0.7, 1, 0]; L.length = 0; if (max) for (let i = 0; i < 6; i++) L.push([R.r(-0.06, 0.06), R.r(-0.06, 0.06), R.r(0, 0.2), R.r(0.04, 0.1), R.r(0.03, 0.07), R.r(0.015, 0.03), ...c]); }
    for (const q of L) { if (tint && (all || q[6] === parts[0][6])) { const c = col(tint); q[6] = c[0]; q[7] = c[1]; q[8] = c[2]; } q[10] = 0; const { off, h } = bounds([q]), m = F.slice(0, 9), p = [0, 1, 2].map((i) => F[i] * off[0] + F[3 + i] * off[1] + F[6 + i] * off[2] + F[9 + i]), t = bit(q, off, h, lv, K.stuff, S.weight); t.by = by; t.b.m = [...m]; t.b.p = p; t.b.p[2] = Math.max(p[2], 0.03);
      const dx = p[0] - F[9], dy = p[1] - F[10], l = hyp(dx, dy) || 1, e = R.r(0.8, 2.6); t.b.v = [v[0] * 0.6 + dx / l * e + R.r(-0.8, 0.8), v[1] * 0.6 + dy / l * e + R.r(-0.8, 0.8), Math.max(0, v[2] * 0.3) + R.r(1, 3.4)]; t.b.w = [R.r(-9, 9), R.r(-9, 9), R.r(-6, 6)]; enter(t); }
    while (bits.length > (opt.pieces ?? 300)) remove(bits[0]);
  }
  function bit(q: number[], off: number[], h: number[], lv: number, stuff: string, weight: number): Thing { const S = STUFFS[stuff] || STUFFS.wood, b = body(next, 'box', h, Math.max(0.05, 8 * h[0] * h[1] * h[2] * weight), { bounce: S.bounce, grip: S.grip }), t: Thing = { id: next++, k: 'looseBit', lv, hp: 1e9, b, off, parts: [q], s: 1, prop: null, by: '', hot: 0, bit: true, tag: stuff }; b.data = t; bits.push(t); return t; }
  /** What stands on it comes off, the topmost first: books, tins and bottles, boxes, whatever was on the desk. With the last of it falls out what somebody could have found there */
  function shed(t: Thing, n: number, by = t.by, quick = false) {
    const H = kinds[t.k]?.holds; if (!H || t.bit) return; const B = scaled(t.k, t.s), gone = [...(t.gone || [])]; let left = 0; for (let i = H.from; i < B.length; i++) if (!gone.includes(i)) left++; if (!left) return; const F = frameOf(t), v = t.b.v, lv = t.lv, S = STUFFS;
    for (let i = B.length - 1; i >= H.from && n > 0; i--) {
      if (gone.includes(i)) continue; gone.push(i); left--; n--; const q = B[i], [x, y, z, w, d, h] = q, m = F.slice(0, 9), at = (a: number, b: number, c: number) => [0, 1, 2].map((k) => F[k] * a + F[3 + k] * b + F[6 + k] * c + F[9 + k]), side = y < -0.05 ? -1 : 1, out = R.r(0.5, 1.7) * side;
      const fly = (u: Thing) => { u.by = by; u.b.v = [v[0] + m[3] * out + R.r(-0.4, 0.4), v[1] + m[4] * out + R.r(-0.4, 0.4), v[2] * 0.5 + R.r(0, 1.2)]; u.b.w = [R.r(-7, 7), R.r(-7, 7), R.r(-5, 5)]; u.b.rest = false; enter(u); };
      const scrap = (p: number[], b: number[], stuff: string, weight = S[stuff].weight) => { const o = bounds([b]), u = bit(b, o.off, o.h, lv, stuff, weight); u.b.m = [...m]; u.b.p = p; fly(u); };
      if (H.as === 'books' || H.as === 'goods' && !quick && R.ch(0.35)) { const c = H.as === 'books' ? clamp(Math.round(w / 0.07), 2, 5) : 2; for (let k = 0; k < c; k++) { const e = (k + 0.5) / c, g = R.r(0.7, 1.35); scrap(at(x - w / 2 + w * e, y, z + h / 2), [0, 0, 0, w / c * 0.86, d * R.r(0.8, 1), h * R.r(0.75, 1), q[6] * g, q[7] * g, q[8] * g, H.as === 'books' ? T.plain ?? q[9] : q[9], 0], 'card'); } }
      else if (H.as === 'goods') { for (let k = 0; k < (quick ? 1 : 2); k++) { const kind = R.ch(0.6) ? 'can' : 'bottle'; if (!kinds[kind]) continue; const u = make(kind, lv); u.b.m = [...m]; u.b.p = at(x + (k - 0.5) * w * 0.5, y, z + h / 2); u.tint = kind === 'can' ? '#' + [q[6], q[7], q[8]].map((c) => Math.round(clamp(c) * 255).toString(16).padStart(2, '0')).join('') : undefined; fly(u); } }
      else if (H.as === 'boxes' && kinds.box) { for (let k = 0; k < 2; k++) { const u = make('box', lv); u.b.m = [...m]; u.b.p = at(x, y + (k - 0.5) * d * 0.5, z + 0.25 + k * 0.05); fly(u); } }
      else if (h > 0.1) scrap(at(x, y, z + h / 2), [0, 0, 0, w, d, h, ...q.slice(6)], 'plastic'); else for (let k = 0; k < 4; k++) scrap(at(x + R.r(-w, w) / 3, y + R.r(-d, d) / 3, z + 0.02 + k * 0.01), [0, 0, 0, 0.17, 0.23, 0.012, ...q.slice(6)], 'card', 90);
    }
    strip(t, gone); const p = t.b.p; if (!quick) G.sound.play(H.as === 'books' || H.as === 'desk' ? 'loose.card.hit' : H.as === 'goods' ? 'loose.can.hit' : 'loose.card.break', { x: p[0], y: p[1], vol: 0.6, pitch: R.r(0.85, 1.2) }); while (bits.length > (opt.pieces ?? 300)) remove(bits[0]);
    if (!left && !quick) { if (!t.looted) spill(t, p); t.looted = true; }
  }
  /** a leg, a lid or a board flies off something that is half gone */
  function maim(t: Thing) {
    const K = kinds[t.k], B = scaled(t.k, t.s), size = (q: number[]) => q[3] * q[4] * q[5], top = Math.max(...B.map(size)), gone = t.gone || [], end = K.holds?.from ?? B.length; if (K.stuff === 'metal' || end < 3 || gone.filter((i) => i < end).length >= Math.min(3, end - 2)) return;
    const L = B.map((_, i) => i).filter((i) => i < end && !gone.includes(i) && size(B[i]) < top * 0.8 && size(B[i]) > 2e-4); if (!L.length) return; const i = R.pick(L), F = frameOf(t), q = B[i]; strip(t, [...gone, i]); pieces([q], F, t.b.v, { ...K, mass: 5 }, undefined, t.lv, t.by);
  }
  /** chips of what it is made of, where it was struck */
  function chip(t: Thing, dmg: number) { const K = kinds[t.k], S = K.stuff; if (S === 'metal' || S === 'glass' || K.mass < 5 || moving() > CALM / 2) return; const q = (t.parts || PROPS[t.k].b)[0], F = frameOf(t), n = clamp(Math.round(dmg / 12), 1, 3), L: number[][] = []; for (let i = 0; i < n; i++) L.push([q[0] + R.r(-0.5, 0.5) * q[3], q[1] + R.r(-0.5, 0.5) * q[4], q[2] + R.r(0.3, 1) * q[5], R.r(0.1, 0.26), R.r(0.03, 0.06), R.r(0.02, 0.035), ...q.slice(6)]); pieces(L, F, t.b.v, { ...K, mass: 5 }, t.tint, t.lv, t.by); }
  /** burnt where it lay, or taken away by something that does not know what it was */
  function ash(t: Thing) { if (t.bit || !G || !STUFFS[kinds[t.k]?.stuff]?.burns) return; const F = frameOf(t), parts = t.parts || PROPS[t.k].b; t.burnt = true; G_().floors.on(t.lv, () => pieces(parts.slice(0, 4), F, [0, 0, 0], { ...kinds[t.k], mass: 5 }, '#2a2422', t.lv, 'world', true)); }
  /** over it goes, around the edge on the far side */
  function tip(t: Thing, a: number) {
    rouse(t); const b = t.b, m = b.m; if (Math.abs(m[8]) < 0.8) return; let best = -9, dx = 1, dy = 0, half = b.h[0]; const side = b.h[0] < b.h[1] * 0.98 ? 0 : 3; for (const [i, s] of [[side, 1], [side, -1]]) { /* over its long side, or it would stand on end */ const x = m[i] * s, y = m[i + 1] * s, k = x * Math.cos(a) + y * Math.sin(a); if (k > best) { best = k; dx = x; dy = y; half = b.h[i ? 1 : 0]; } }
    const c = b.h[2], e = hyp(half, c), w = Math.sqrt((26 * Math.max(0.04, e - c)) / ((half * half + c * c) / 3 + e * e)) * 1.08 + 0.15; t.tips = true; b.w = [-dy * w, dx * w, 0]; b.v = [dx * c * w, dy * c * w, half * w]; b.still = b.up = 0; t.by = 'player'; t.hot = 1; G.sound.play('shove', { x: b.p[0], y: b.p[1] }); G.sound.play(stuffOf(t).roll || S0, { x: b.p[0], y: b.p[1], vol: 0.5 });
  }
  const S0 = 'loose.wood.hit';

  // ---------- drums ----------
  /** what leaks or burns right now. All else in the world is not even looked at */ const live = new Set<Thing>();
  const full = (t: Thing) => { const L = kinds[t.k]?.leak; return L ? t.fuel ?? L.n : 0; };
  function pierce(t: Thing, by = 'world') { const K = kinds[t.k]; if (!K?.leak || t.fuel !== undefined || !things.has(t.id)) return; t.fuel = K.leak.n; t.by = by; live.add(t); }
  function ignite(t: Thing, by = t.by) { const K = kinds[t.k]; if (!K?.blast || !K.leak || t.burn || t.fuse || full(t) < 0.4 || !things.has(t.id)) return; pierce(t, by); t.by = by; t.burn = R.r(1.3, 2.4); live.add(t); const [x, y] = t.b.p; G_().floors.on(t.lv, () => { G.sound.play('fire.burst', { x, y, vol: 0.8 }); G.sound.play('loose.fuse', { x, y }); }); }
  /** the hole is in its side, in a place of its own */ const hole = (t: Thing) => { const m = t.b.m, a = t.id * 2.4, c = Math.cos(a), s = Math.sin(a), r = t.b.h[0], z = -0.15 * t.b.h[2]; return [m[0] * c + m[3] * s, m[1] * c + m[4] * s, m[2] * c + m[5] * s, ...[0, 1, 2].map((i) => t.b.p[i] + (m[i] * c + m[3 + i] * s) * r + m[6 + i] * z)]; };
  function run(t: Thing, dt: number) {
    if (!things.has(t.id) || t === held) { if (t !== held) live.delete(t); return; } const K = kinds[t.k], L = K.leak!, h = hole(t);
    if (t.burn) { // a jet of fire out of the hole, strong enough to send it off like a rocket
      const s = sim(t.lv), k = 26 * dt * t.b.mass; s.push(t.b, -h[0] * k, -h[1] * k, Math.max(0, -h[2]) * k * 1.5, h[3], h[4], h[5]); t.hot = Math.max(t.hot, 0.5); t.fuel = Math.max(0.5, t.fuel! - dt * 1.5);
      for (let i = 0; i < 3; i++) if (R.ch(dt * 45)) (G.fx as any).flame(h[3] + h[0] * i * 0.16, h[4] + h[1] * i * 0.16, Math.max(0.05, h[5] + h[2] * i * 0.16), 0.8); if (R.ch(dt * 14)) G.fx.burst('ember', h[3], h[4], h[5], 2, { sp: 4, a: Math.atan2(h[1], h[0]) }); G.fx.light({ x: h[3], y: h[4], z: Math.max(0.3, h[5]), r: 6, c: [1, 0.5, 0.18], i: 2.2 });
      if ((t.drip = (t.drip || 0) - dt) <= 0) { t.drip = 0.3; G.fx.fire(h[3] + h[0] * 0.4, h[4] + h[1] * 0.4, 0.45, 4, 1, 'world'); G.noise(h[3], h[4], 14, 'blast'); } if ((t.burn -= dt) <= 0) { t.burn = 0; smash(t); } return;
    }
    if (t.fuel! <= 0) { live.delete(t); return; } if (R.ch(dt * 22)) G.fx.burst('glass', h[3], h[4], Math.max(0.04, h[5]), 1, { c: L.what === 'fuel' ? '#c9a24a' : '#9fc4d4', sp: 0.7, a: Math.atan2(h[1], h[0]), up: 0.2, life: 0.5, s: 0.03 });
    if ((t.drip = (t.drip || 0) - dt) > 0) return; t.drip = 0.2; const n = Math.min(t.fuel!, 0.12); t.fuel! -= n; G.bus.emit('spill', { what: L.what, x: h[3] + h[0] * 0.15, y: h[4] + h[1] * 0.15, lv: t.lv, n, by: t.by }); if (K.blast) for (const f of (G.fx as any).fires) if (hyp(f.x - t.b.p[0], f.y - t.b.p[1]) < f.r + 0.7) { ignite(t); break; }
  }
  /** what was still inside falls out */
  function spill(t: Thing, p: number[], looted?: boolean) { const d = PROPS[t.k]; if (!d.cont || looted || t.k === 'stash') return; const L = D.LOOT[d.cont] || D.LOOT.crate; if (!L || R.ch(L.empty)) return; for (let i = R.i(1, 2); i > 0; i--) { const r = R.weighted(L.rows.map((q) => [q, q[1]] as [D.LootRow, number])), at = G.world.slide(p[0] + R.r(-0.7, 0.7), p[1] + R.r(-0.7, 0.7), 0.2); G_().drops.push({ x: at.x, y: at.y, k: 'item', item: r[0], n: R.i(r[2], r[3]), t: 0 }); } }
  const moving = () => { let n = 0; for (const s of sims.values()) n += s.awake.length; return n; };

  // ---------- hits ----------
  function knock(t: Thing, vx: number, vy: number, vz: number, by = '') { rouse(t); const k = clamp((25 / t.b.mass) ** 0.45, 0.3, 1.7), m = t.b.mass * k; if (by) t.by = by; t.hot = 2; sim(t.lv).push(t.b, vx * m, vy * m, vz * m, t.b.p[0], t.b.p[1], t.b.p[2] + t.b.h[2] * 0.35); if (kinds[t.k]?.holds && hyp(vx, vy) > 2) shed(t, 1, by); }
  function harm(t: Thing, dmg: number, by: string, how = '') {
    if (t.bit || dmg <= 0 || !things.has(t.id)) return; const K = kinds[t.k], was = t.hp; t.by = by || t.by; t.hp -= dmg;
    if (t.hp > 0) { if (how === 'fire' || how === 'acid') return; if (dmg > 5) chip(t, dmg); if (dmg > 5 && t.hp < K.hp * 0.55 && (was >= K.hp * 0.55 || R.ch(0.4))) maim(t); if (K.leak && t.hp < K.hp * 0.6) pierce(t, by); return; }
    t.burnt = how === 'fire' && !!STUFFS[K.stuff]?.burns && !K.blast; if (K.blast && !t.fuse && full(t) > 0.4) { t.fuse = R.r(0.08, 0.4); G.sound.play('loose.fuse', { x: t.b.p[0], y: t.b.p[1], pitch: clamp(0.42 / t.fuse, 1, 1.7) }); rouse(t); } else if (!t.fuse) smash(t, by); }
  /** loose props of the map and things that lie still or move, near a place on the level in use */
  function around(x: number, y: number, r: number): { p?: any; t?: Thing; x: number; y: number; r: number; z: number; h: number }[] {
    const o: any[] = [], w = W(), one = (t: Thing) => { if (t === held || t.fuse) return; const b = t.b, q = Math.min(b.rad, Math.max(b.h[0], b.h[1])); if (hyp(b.p[0] - x, b.p[1] - y) < r + q) { const e = reach(b)[2]; o.push({ t, x: b.p[0], y: b.p[1], r: q, z: b.p[2] - e, h: b.p[2] + e }); } };
    if (still.of !== w.props || still.n !== w.props.length || still.v !== w.version) { still.of = w.props; still.n = w.props.length; still.v = w.version; still.at.clear(); for (const p of w.props) if (p.thing || kinds[p.k]) { const c = square8(p.x, p.y), l = still.at.get(c); if (l) l.push(p); else still.at.set(c, [p]); } }
    const m = r + 2; for (let j = Math.floor((y - m) / 8); j <= Math.floor((y + m) / 8); j++) for (let i = Math.floor((x - m) / 8); i <= Math.floor((x + m) / 8); i++) for (const p of still.at.get(square8(i * 8, j * 8)) || []) {
      if (p.thing) { if (p.thing.prop === p) one(p.thing); continue; } const d = PROPS[p.k], q = Math.min(d.hw, d.hd) || 0.2; if (hyp(p.x - x, p.y - y) < r + q) o.push({ p, x: p.x, y: p.y, r: q, z: 0, h: d.h }); }
    for (const b of sim(w.cur).awake) if (!b.data.prop) one(b.data); for (const t of wait) if (t.lv === w.cur && t.b.rest && !t.prop) one(t); return o;
  }
  /** what lies still, by squares of 8 m, worked out anew only when the map's list has changed: a dozen cars ask in every frame */ const still = { of: null as any, n: 0, v: 0, at: new Map<number, any[]>() }, square8 = (x: number, y: number) => Math.floor(y / 8) * 65536 + Math.floor(x / 8);
  const take = (o: { p?: any; t?: Thing }) => o.t || wake(o.p);
  function impact(e: Impact & { k?: number; mine?: any }) {
    if (e.by === 'loose') return; const by = e.by === undefined || e.by === 'player' || e.by === G.player ? 'player' : 'world', kind = e.kind as string;
    if (kind === 'blast') { const R0 = (e.r || 3) * 1.7, from = { x: e.x, y: e.y }; for (const o of around(e.x, e.y, R0)) { const dx = o.x - e.x, dy = o.y - e.y, d = hyp(dx, dy), f = 1 - d / (R0 + o.r); if (f <= 0 || d > 1 && !G.world.ray(e.x, e.y, o.x, o.y)) continue; const t = take(o); if (!t) continue; const l = d || 1, s = (4 + Math.min(110, e.dmg) * 0.1) * (0.35 + f); t.from = from; knock(t, dx / l * s, dy / l * s, s * R.r(0.45, 0.75), by); if (!t.bit) harm(t, e.dmg * f * 1.1, by); } return; }
    if (kind === 'melee' || kind === 'shove' || kind === 'claw') {
      const p = G.player, shove = kind === 'shove', X = shove || !e.reach ? e.x : p.x, Y = shove || !e.reach ? e.y : p.y, r = e.reach || 1.2; let n = 0;
      for (const o of around(X, Y, r).sort((a, b) => hyp(a.x - X, a.y - Y) - hyp(b.x - X, b.y - Y))) { const dx = o.x - X, dy = o.y - Y, d = hyp(dx, dy), a = Math.abs(((Math.atan2(dy, dx) - e.a + Math.PI * 5) % (Math.PI * 2)) - Math.PI); if (d > o.r + 0.2 && a > (shove ? 0.9 : 0.75) || o.z > 2 || !G.world.ray(X, Y, o.x, o.y) || n >= (shove ? 4 : 3)) continue; if (o.t?.bit && !shove && n) continue;
        const t = take(o); if (!t) continue; n++; const s = shove ? 5.2 * (e.k || 1) : e.heavy ? 5 : 2.6; knock(t, Math.cos(e.a) * s, Math.sin(e.a) * s, shove ? 0.9 : 0.6, by); if (!shove) { harm(t, e.dmg * (e.heavy ? 1.2 : 0.9), by); G.fx.stop(0.03); G.fx.shake(0.15); } thud(t, shove ? 2.4 : 4, true); } return; }
    // fire and acid eat at it, a tree falls on it, water takes it along
    if (kind === 'fire' || kind === 'acid') { for (const o of around(e.x, e.y, e.r || 0.6)) { const K = kinds[o.t ? o.t.k : o.p.k]; if (!K || o.t?.bit || o.z > 1.2) continue; const S = STUFFS[K.stuff] || STUFFS.wood, k = kind === 'fire' ? (K.blast && K.leak ? 1 : S.burns || 0) : S.acid ?? 1; if (!k) continue; const t = take(o); if (!t) continue; if (kind === 'fire' && K.blast && K.leak) { if (full(t) > 0.4) ignite(t, by); continue; } harm(t, e.dmg * k, by, kind); if (kind === 'acid' && K.leak && things.has(t.id) && t.hp < K.hp * 0.6) pierce(t, by); } return; }
    if (kind === 'tree' || kind === 'water') { for (const o of around(e.x, e.y, e.r || 1)) { const t = take(o); if (!t) continue; const s = kind === 'tree' ? 3 : 2; knock(t, Math.cos(e.a || 0) * s, Math.sin(e.a || 0) * s, 1, by); if (!t.bit && kind === 'tree') harm(t, e.dmg, by); } return; }
    if (kind === 'gun') { const x0 = e.x0 ?? G.player.x, y0 = e.y0 ?? G.player.y, dx = e.x - x0, dy = e.y - y0, l = hyp(dx, dy) || 1, ux = dx / l, uy = dy / l; const at = by === 'player' ? G.aim() : null; let best: any = null, bt = l + 0.7; for (const o of around(x0 + dx / 2, y0 + dy / 2, l / 2 + 0.6)) { if (o.h < 0.75 && !(at && hyp(o.x - at.x, o.y - at.y) < o.r + 0.5) /* what lies low is only hit by whoever aims at it */ || o.z > 1.5 || o.t?.bit) continue; const rx0 = o.x - x0, ry0 = o.y - y0, q = rx0 * ux + ry0 * uy; if (q > 0 && q < bt && Math.abs(rx0 * uy - ry0 * ux) < o.r * 0.85 + 0.05) { bt = q; best = o; } } const t = best && take(best); if (t) { if (t.b.mass < 15 || kinds[t.k].shape === 'cyl' || Math.hypot(...t.b.v) > 1.5) knock(t, ux * 1.6, uy * 1.6, 0.3, by); /* what is heavy and flat stands still: a table would slide away from whoever hides behind it, a little with every bullet */ else t.by = by; G.fx.burst(stuffOf(t).burst as any, t.b.p[0] - ux * 0.3, t.b.p[1] - uy * 0.3, 1, 5, { a: Math.atan2(-uy, -ux) }); thud(t, 6, true); const holed = t.fuel !== undefined; if (kinds[t.k].leak) { pierce(t, by); if (holed) ignite(t, by); } harm(t, e.dmg, by); } }
  }
  let fell: number[][] = [], pileT = -9;
  /** the sound of a knock, never too many at once */
  function thud(t: Thing, j: number, now = false) { if (!now && (t.quiet || 0) > G.t || sounds > 5) return; t.quiet = G.t + 0.11; const S = stuffOf(t), b = t.b, vol = clamp((j - 0.6) / 7 * Math.min(1.2, 0.35 + b.mass / 25), 0, 1.1); if (vol < 0.04) return; sounds++; G.sound.play((!t.bit && kinds[t.k]?.hit) || S.hit, { x: b.p[0], y: b.p[1], vol, pitch: (S.pitch || 1) * clamp(1.45 - b.mass / 60, 0.7, 1.5) * R.r(0.93, 1.07) });
    if (now || t.bit || b.mass < 14 || j < 2.6) return; G.sound.play('loose.heavy', { x: b.p[0], y: b.p[1], vol: clamp((j - 2) / 7 * b.mass / 40, 0, 1), pitch: clamp(1.25 - b.mass / 160, 0.75, 1.2) });
    fell = fell.filter((q) => q[0] !== t.id && G.t - q[1] < 0.7); fell.push([t.id, G.t]); if (fell.length > 4 && G.t - pileT > 3) { pileT = G.t; G.sound.play('loose.pile', { x: b.p[0], y: b.p[1], vol: 0.8 }); } }
  function landed(t: Thing) { // the hardest knock of this frame
    const b = t.b, j = b.jolt, S = stuffOf(t); if (j < 0.7) return; thud(t, j); if (t.bit) return; const by = t.by, of: any = b.met, a = Math.atan2(b.v[1], b.v[0]);
    if (j > 2.2 && b.at[2] < 0.3 && b.mass > 3) G.fx.burst('dust', b.at[0], b.at[1], 0.05, Math.min(7, j), { sp: 1.2 }); if (j > 6 && b.mass > 15) G.fx.shake(0.12);
    if (t.hot > 0 && j > 1.6 && by === 'player') G.noise(b.p[0], b.p[1], clamp(j * (0.8 + Math.sqrt(b.mass) * 0.35), 2, 24), 'lure');
    const force = b.mass * j; if (of?.edge) { const code = of.code, [x, y, d] = of.edge; if (code === 2 && !G_().breaking && force > 3.5 && G.world.edge(x, y, d) === 2) G_().smash({ x, y, d }); else if (G_().breaking && j > 2) G.bus.emit('impact', { x: b.at[0], y: b.at[1], z: b.at[2], a: d === 'n' ? (b.p[1] < y ? Math.PI / 2 : -Math.PI / 2) : b.p[0] < x ? 0 : Math.PI, dmg: force * 0.28, kind: 'thrown', reach: 0.6, by: 'loose' }); }
    else if (of?.p && kinds[of.p.k] && !of.p.thing) { if (force > kinds[of.p.k].mass * 1.1) { const q = wake(of.p); if (q) { const k = clamp(b.mass / (b.mass + q.b.mass)) * j; q.by = by; q.hot = 1; sim(q.lv).push(q.b, Math.cos(a) * k * q.b.mass, Math.sin(a) * k * q.b.mass, 0, b.at[0], b.at[1], b.at[2]); harm(q, Math.max(0, j - 3) * 4 * clamp(b.mass / q.b.mass, 0, 2), by); } } }
    else if (of?.data && !of.data.bit && of.data.k) harm(of.data, Math.max(0, j - S.from) * 5 * clamp(b.mass / of.mass, 0, 2), by);
    if (j > S.from) harm(t, (j - S.from) ** 2 * S.cut * (t.k === 'ball' ? 0 : 1), by);
  }
  /** a flying thing meets somebody */
  function strike(t: Thing) {
    const b = t.b, s = Math.max(hyp(b.v[0], b.v[1]), -b.v[2] * 0.75); if (t.bit || t.hot <= 0 || s < 3.2 || b.p[2] > 2.1 || b.mass < 0.4) return; const g = G_(), S = (t.struck ||= new Set()), r = Math.min(0.55, b.rad) + 0.28, dmg = clamp(Math.sqrt(b.mass) * s * 0.62, 2, 70), near = (q: any) => !q.dead && !S.has(q) && hyp(q.x - b.p[0], q.y - b.p[1]) < r, from = { x: b.p[0] - b.v[0], y: b.p[1] - b.v[1] };
    const hit = (q: any) => { S.add(q); const f = clamp(1 - 30 / (b.mass + 30), 0.05, 0.75); b.v[0] *= f; b.v[1] *= f; thud(t, 5, true); G.sound.play('hit.blunt', { x: q.x, y: q.y, vol: clamp(dmg / 25, 0.3, 1) }); if (stuffOf(t).from < 5) harm(t, b.mass < 4 ? 99 : 14, t.by); };
    for (const q of g.foes) if (near(q)) { G.hurt(q, dmg, { kind: t.by === 'player' ? 'skill' : ('world' as any), from, knock: clamp(b.mass * s / 40, 0.8, 7), stagger: clamp(b.mass / 12, 0.4, 2) }); hit(q); }
    for (const q of [...g.people]) if (near(q) && !(t.by === 'player' && q.mode === 'follow')) { g.hitPerson(q, dmg * 0.8, { kind: 'skill', from, knock: clamp(b.mass * s / 40, 0.8, 6), stagger: 1, ...(t.by === 'player' ? { mine: true } : { by: 'side' }) }); hit(q); }
    for (const q of g.animals) if (near(q)) { g.hurt(q, dmg, { kind: t.by === 'player' ? 'skill' : 'world', from }); hit(q); }
    if (t.by !== 'player' && t.lv === G.world.level && !G.player.vehicle && near(G.player) && s > 4.5) { G.hurtPlayer(Math.min(24, dmg * 0.45), from as any, 'hit'); hit(G.player); }
  }

  // ---------- hands ----------
  function pick(t: Thing) { const K = kinds[t.k]; if (held || !K?.carry || opt.carry === false || t.fuse) return false; rouse(t); clear(t); const s = sim(t.lv), P = t.b.p; s.remove(t.b); /* what stood on it leans into the gap */ for (const b of s.awake) if (b.p[2] > P[2] + 0.1 && hyp(b.p[0] - P[0], b.p[1] - P[1]) < b.rad + t.b.rad) { const dx = P[0] - b.p[0] + R.r(-0.3, 0.3), dy = P[1] - b.p[1] + R.r(-0.3, 0.3), l = hyp(dx, dy) || 1, q = b.mass * 1.1; s.push(b, dx / l * q, dy / l * q, 0, b.p[0], b.p[1], b.p[2] + b.h[2]); } held = t; t.hot = 0; t.struck = undefined; swallow = 0.25; G.sound.play('loot', { x: G.player.x, y: G.player.y, vol: 0.5 }); G.bus.emit('pickedUp', { thing: t }); return true; }
  /** a place for what is held, d metres from the player and never into a wall: right against one it starts further back */
  const front = (d: number, tab = LOW, a = G.player.a) => { const p = G.player, h = held!.b.h, c = Math.cos(a), n = Math.sin(a), w = W().cast(p.x, p.y, c, n, d + 1, tab), q = clamp(w - 0.1 - Math.max(h[0], h[1]), 0, d); return [p.x + c * q, p.y + n * q]; };
  /** where there is room to put it down: ahead, or else to the side or behind */
  const spare = () => { const h = held!.b.h, r = Math.max(h[0], h[1]), d = 0.35 + r; for (const a of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, 3.1]) { const [x, y] = front(d, LOW, G.player.a + a); if (hyp(x - G.player.x, y - G.player.y) > d - 0.05 && !G.world.blocked(x, y, r * 0.9)) return [x, y]; } return front(d); };
  function let_(x: number, y: number, z: number, v: number[]) { const t = held!; held = null; t.lv = G.world.level; t.b.p = [x, y, z]; t.b.v = v; t.b.rest = false; t.b.still = 0; t.by = 'player'; things.set(t.id, t); sim(t.lv).add(t.b); (G.player as any).pose = undefined; return t; }
  function drop() { if (!held) return; const h = held.b.h, a = G.player.a, stack = front(0.35 + Math.max(h[0], h[1])), [x, y] = around(stack[0], stack[1], 0.2).some((o) => o.h < 1.3) ? stack : spare(); held.b.m = facing(a); held.b.w = [0, 0, 0]; let z = h[2] + 0.03; for (const o of around(x, y, 0.2)) if (o.h < 1.3) z = Math.max(z, o.h + h[2] + 0.03); let_(x, y, z, [0, 0, 0]); G.sound.play('loot', { x, y, vol: 0.4 }); }
  function hurl(tx?: number, ty?: number) {
    if (!held) return; const p = G.player, K = kinds[held.k], aim = G.aim(); tx ??= aim.x; ty ??= aim.y; let dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy); if (d < 0.6) { dx = Math.cos(p.a); dy = Math.sin(p.a); d = 1; } const big = K.carry === 'arms', top = big ? clamp(11.4 - Math.sqrt(K.mass) * 0.8, 5.5, 9.5) : clamp(17 - Math.sqrt(K.mass) * 1.45, 9, 15.5), z0 = big ? 1.35 : 1.5, ux = dx / d, uy = dy / d; const far = clamp(d, 1.5, big ? 6.5 : 15), s = clamp(top * (0.55 + far / (big ? 13 : 22)), 4.5, top), time = far / s, vz = clamp((0.25 - z0) / time + 6.5 * time, -2, 6.5), [x, y] = front(big ? 0.5 : 0.35, HIGH);
    p.a = Math.atan2(uy, ux); const t = let_(x, y, z0, [ux * s + p.vx * 0.3, uy * s + p.vy * 0.3, vz]); t.hot = 3; t.b.w = big ? [-uy * R.r(1.5, 4), ux * R.r(1.5, 4), R.r(-1.5, 1.5)] : [-uy * 12, ux * 12, R.r(-3, 3)]; (p as any).anim = { k: 'throw', t: 0, d: 0.35 }; (p as any).throwT = 0.3; swallow = 0.3; G.sound.play(big ? 'swing.heavy' : 'swing.light', { x, y }); G.fx.shake(0.08); G.bus.emit('threw', { thing: t });
  }
  /** walking against something light moves it */
  function lean(dt: number) {
    const p = G.player as any, i = G.input, mx = (i.lx + i.ly) * Math.SQRT1_2, my = (i.ly - i.lx) * Math.SQRT1_2, l = hyp(mx, my); if (l < 0.3 || p.vehicle || p.down || held && kinds[held.k].carry === 'arms') { pushT = 0; return; } const ux = mx / l, uy = my / l, w = W(), k = w.idx(Math.floor(p.x + ux * 0.45), Math.floor(p.y + uy * 0.45)); let b: any = null;
    if (k >= 0) for (const c of w.cols[k] || []) { const cx = clamp(p.x, c.x0, c.x1), cy = clamp(p.y, c.y0, c.y1), dx = cx - p.x, dy = cy - p.y, d = hyp(dx, dy); if (d < p.r + 0.06 && dx * ux + dy * uy > d * 0.5 && (c.thing || c.p && kinds[c.p.k])) { b = c; break; } } if (!b) { pushT = Math.max(0, pushT - dt * 3); return; }
    if ((pushT += dt) < 0.16) return; const mass = b.thing ? b.thing.b.mass : kinds[b.p.k].mass; if (mass > 75) return; const t = b.thing || wake(b.p); if (!t) return; rouse(t); const v = t.b.v, s = clamp(2.7 - mass / 26, 0.45, 2.4) * Math.min(1, l), now = v[0] * ux + v[1] * uy; if (now < s) { v[0] += ux * (s - now); v[1] += uy * (s - now); } t.by = 'player'; if (R.ch(dt * 3)) thud(t, 1.6);
  }
  /** half of what it takes up along x and y */
  function halves(q: { p?: any; t?: Thing }) { if (q.t) return reach(q.t.b); const D = PROPS[q.p.k], s = q.p.s || 1, r = q.p.rot & 1; return [(r ? D.hd : D.hw) * s, (r ? D.hw : D.hd) * s]; }
  /** cars go through what is loose and take it with them */
  function cars(dt: number) {
    const veh = G_().veh; if (G.world.level || !veh?.fleet) return; const mine = G.player.vehicle?.uid; for (const v of veh.fleet()) { const x = v.x, y = v.y, o = seenCars.get(v.uid); seenCars.set(v.uid, { x, y }); const c = Math.cos(v.a), n = Math.sin(v.a); if (!o || Math.abs(x - G.player.x) > FAR || Math.abs(y - G.player.y) > FAR) continue; let vx = (x - o.x) / dt, vy = (y - o.y) / dt, s = hyp(vx, vy); if (s > 60) continue;
      if (s < 1.6) { const L = v.uid === mine || veh.driven?.has(v.uid) ? veh.live(v) : null, q = !L ? 0 : L.throttle > 0.1 ? 1 : L.brake > 0.1 ? -1 : 0; if (!q) continue; s = 2; vx = c * 2 * q; vy = n * 2 * q; } /* it wants to move off, and what stands against its nose must not hold it */
      const M = veh.VEHICLES?.[v.model] || { L: 4.4, W: 1.8, mass: 1500 }, ahead = 0.35 + s * dt * 2;
      for (const q of around(x, y, M.L / 2 + ahead + 1)) { const [ex, ey] = halves(q), dx = q.x - x, dy = q.y - y, lx = dx * c + dy * n, ly = -dx * n + dy * c; if (Math.abs(lx) > M.L / 2 + Math.abs(c) * ex + Math.abs(n) * ey + ahead || Math.abs(ly) > M.W / 2 + Math.abs(n) * ex + Math.abs(c) * ey + 0.03 || dx * vx + dy * vy < 0 || q.t && q.t.hot > 1.7 && q.t.b.v[0] * vx + q.t.b.v[1] * vy > s * s * 0.8) continue; const t = take(q); if (!t) continue; const w = t.b.mass, k = clamp(1.25 - w / M.mass * 3, 0.4, 1.2); rouse(t); clear(t); t.hot = 2; t.by = v.uid === mine ? 'player' : 'world'; const side = clamp(ly / M.W * 2, -1, 1) * s * 0.3; t.b.v = [vx * k - n * side + R.r(-0.4, 0.4), vy * k + c * side + R.r(-0.4, 0.4), 0.6 + s * R.r(0.12, 0.26)]; t.b.w = [R.r(-6, 6), R.r(-6, 6), R.r(-4, 4)]; if (!t.bit) { thud(t, 5, true); if (s > 5) harm(t, (s - 4) * 5, t.by); if (v.uid === mine && s > 5) G.fx.shake(0.15); } } }
  }
  const seenCars = new Map<string, { x: number; y: number }>();

  // ---------- every frame ----------
  function move(lv: number, s: Sim, dt: number) {
    G_().floors.on(lv, () => { // who is on that level, not only its walls
      for (const b of s.awake) { const t: Thing = b.data; if (t.prop) rouse(t); } const done = s.step(dt), w = W();
      for (const b of [...s.awake, ...done]) { const t: Thing = b.data; if (!things.has(t.id)) continue; if (t.hot > 0) t.hot -= dt; if (b.v[2] > 0 && b.p[2] + b.rad > LH - 0.05 && w.indoor(b.p[0], b.p[1])) b.v[2] = 0; /* the ceiling */ if (t.tips && Math.abs(b.m[8]) < 0.1) { t.tips = false; for (let i = 0; i < 3; i++) { b.w[i] *= 0.05; b.v[i] *= 0.3; } } strike(t); landed(t); if (!t.bit && kinds[t.k]?.holds && b.m[8] < 0.8 && things.has(t.id) && (frame + t.id) % 5 === 0) shed(t, 1); if (!things.has(t.id)) continue; if (!isFinite(b.p[0] + b.p[1] + b.p[2])) { remove(t); continue; }
        if (b.p[2] < -0.5 && !(G_().waters && w.material(b.p[0], b.p[1]) === T.water && s.ground.floor(b.p[0], b.p[1]) > -9)) { const m = w.material(b.p[0], b.p[1]); if (m === T.water && !lv) { G.fx.burst('glass', b.p[0], b.p[1], 0.1, 6 + Math.min(14, b.mass / 2), { c: '#dbe8ec', sp: 1.6, up: 2.4, life: 0.6 }); G.sound.play('step.water', { x: b.p[0], y: b.p[1], vol: clamp(0.3 + b.mass / 40), pitch: 0.7 }); G_().sea?.ring?.(b.p[0], b.p[1], 0.8); remove(t); continue; } if (b.p[2] < -LH + 0.6 || !lv) { if (w.layers.has(lv - 1) && lv > -9) { s.remove(b); t.lv = lv - 1; b.p[2] += LH; b.rest = false; sim(t.lv).add(b); clear(t); } else if (b.p[2] < -4) remove(t); } continue; }
        clear(t); if (b.rest) { if (!wait.includes(t)) wait.push(t); } if (!t.bit && !(t.hot > 1.2 && hyp(b.v[0], b.v[1]) > 3)) { const box = boxOf(t); if (box && box.h > 0.12) { t.box = box; w.addBox(box); } } }
    });
  }
  /** what slides, rolls or leaks near the player, the loudest four of it. Every loop has to be stopped by name */
  let humming = new Map<string, { name: string; at: any; t: number }>();
  function hum(g: Game) {
    const L: [number, string, string, any][] = [], p = g.player, near = (t: Thing) => t.lv === g.world.level && t !== held && !t.bit && hyp(t.b.p[0] - p.x, t.b.p[1] - p.y) < 24;
    for (const s of sims.values()) for (const b of s.awake) { const t: Thing = b.data, v = hyp(b.v[0], b.v[1]); if (v < 0.35 || !b.jolt || !near(t)) continue; const K = kinds[t.k], S = stuffOf(t), name = (b.shape === 'box' || b.shape === 'cyl' && Math.abs(b.m[8]) > 0.8 ? '' : K.roll) || S.roll; if (!name) continue; const vol = clamp(v / 3.5 * (0.45 + b.mass / 45), 0, 1.1); L.push([vol, 'loose.' + t.id, name, { x: b.p[0], y: b.p[1], vol, pitch: clamp(0.7 + v / 6, 0.7, 1.5) }]); }
    for (const t of live) if (!t.burn && t !== held && near(t)) L.push([0.5, 'loose.leak.' + t.id, 'loose.drum.leak', { x: t.b.p[0], y: t.b.p[1], vol: 0.8 }]);
    L.sort((a, b) => b[0] - a[0]).length = Math.min(4, L.length); for (const [, id, name, at] of L) { humming.set(id, { name, at, t: g.t }); g.sound.loop(id, name, at); }
    for (const [id, q] of humming) if (q.t !== g.t) { const over = g.t - q.t > 0.25 || q.t > g.t; g.sound.loop(id, q.name, over ? null : { ...q.at, vol: 0 }); if (over) humming.delete(id); } // it leaves the ground for a moment with every bounce
  }
  /** Whoever is after the player and cannot get past a thing hammers at it. A crate in the door holds, but not for ever */
  let clawT = 0; const stood = new Map<any, number>();
  function claws(g: Game) {
    const p = g.player; let n = 0; for (const d of G_().foes) {
      if (d.dead || d.st !== 'chase' && !(d.st === 'look' && d.stuck > 0.3) || hyp(d.x - p.x, d.y - p.y) > 30 || n > 12) { stood.delete(d); continue; } const look = d.st === 'look', tx = (look ? d.tx : d.lastX) ?? p.x, ty = (look ? d.ty : d.lastY) ?? p.y, a = Math.atan2(ty - d.y, tx - d.x), far = hyp(tx - d.x, ty - d.y), was = stood.get(d); stood.set(d, far); if (was === undefined || was - far > 0.3 || far < 0.9 || d.stag > 0) continue;
      let best: any = null, bd = 0.75; for (const q of around(d.x + Math.cos(a) * 0.35, d.y + Math.sin(a) * 0.35, 0.6)) { if (q.t?.bit || q.h < 0.4) continue; const e = hyp(q.x - d.x, q.y - d.y) - q.r; if (e < bd) { bd = e; best = q; } } if (!best) continue; n++; const t = take(best); if (!t) continue; G.sound.play('foe.attack', { x: d.x, y: d.y, vol: 0.6 }); thud(t, 4, true); if (t.b.mass < 45) knock(t, Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0.2, 'world'); harm(t, 4.5, 'world');
    }
    if (stood.size > 80) stood.clear();
  }

  // ---------- houses that come down, trees that are cut up ----------
  const over = (e: any) => { const m = new Map<string, number>(); for (const [x, y, l] of e.tiles || []) m.set(x + ',' + y, l); return m; }, under = (m: Map<string, number>, o: { x: number; y: number }) => m.get(Math.floor(o.x) + ',' + Math.floor(o.y));
  /** the floor is about to go: what stands on it begins to rattle, and from now on it is something that can fall */
  function giving(e: any) { const m = over(e); for (const l of W().levels) if (l >= e.lv) G_().floors.on(l, () => { let n = 0; for (const p of [...W().props]) { const f = under(m, p); if (f === undefined || l <= f || !(p.thing || owns(p)) || n > 40) continue; n++; const t = wake(p); if (!t || t.bit) continue; knock(t, R.r(-0.5, 0.5), R.r(-0.5, 0.5), 0.5); shed(t, 1, 'world'); } }); }
  /** and now it is gone. Down below it lands on whatever stood there */
  function collapse(e: any) {
    const m = over(e); for (const t of [...things.values()]) { if (t === held) continue; const f = under(m, { x: t.b.p[0], y: t.b.p[1] }); if (f === undefined || t.lv < f) continue; if (t.lv > f) { rouse(t); t.hot = 2; t.by = 'world'; t.b.w = [R.r(-2, 2), R.r(-2, 2), 0]; } else if (R.ch(0.6)) { rouse(t); harm(t, R.r(20, 60), 'world'); } }
    for (const l of new Set(m.values())) G_().floors.on(l, () => { let n = 0; for (const p of [...W().props]) if (!p.thing && under(m, p) === l && owns(p) && R.ch(0.6) && n++ < 25) { const t = wake(p); if (t) harm(t, R.r(20, 60), 'world'); } });
  }
  function logs(e: any) { if (!opt.logs || !kinds.log || !e || e.taken) return; e.taken = true; const n = clamp(e.n || 1, 1, 8), len = e.len || 1.2, c = Math.cos(e.a || 0), s = Math.sin(e.a || 0); for (let i = 0; i < n; i++) { const k = i + 0.5, t = spawn('log', e.x + c * len * k, e.y + s * len * k, { a: e.a || 0, lay: true, s: clamp(len / 1.25, 0.7, 1.5), z: 0.05, tint: e.kind === 'birch' ? '#cfc6b4' : undefined }); if (t) knock(t, R.r(-0.6, 0.6), R.r(-0.6, 0.6), 0.5); } }
  function update(g: Game, dt: number) {
    frame++; sounds = Math.max(0, sounds - dt * 40); swallow = Math.max(0, swallow - dt); const p = g.player as any; if (dt > 0.1) dt = 0.1;
    for (const f of [...blasts]) if ((f.t -= dt) <= 0) { blasts.splice(blasts.indexOf(f), 1); G_().floors.on(f.lv, () => { G_().blast(f.x, f.y, f.r, f.d, { status: { burn: 3 }, fuel: f.fuel, safe: f.lv !== p.lv, ...(f.by === 'player' ? {} : { foe: 1 }) }); const fire = g.fx.fire(f.x, f.y, f.r * 0.4, 9, 1, 'world') as any; if (fire && f.fuel) fire.fuel = f.fuel; }); }
    for (const t of things.values()) if (t.fuse) { t.fuse -= dt; if (R.ch(dt * 30)) g.fx.burst('ember', t.b.p[0], t.b.p[1], t.b.p[2], 2); if (t.fuse <= 0) { t.fuse = 0; smash(t); } }
    if (live.size) for (const t of [...live]) G_().floors.on(t.lv, () => run(t, dt)); if ((clawT -= dt) <= 0) { clawT = 0.8; claws(g); }
    cars(dt); lean(dt); for (const [lv, s] of sims) if (s.awake.length) move(lv, s, dt); hum(g);
    if ((bakeT -= dt) <= 0) { bakeT = 0.25; if (wait.length) { for (const t of wait) if (t.b.rest && things.has(t.id) && !t.prop) lie(t); wait = []; } }
    if (!held) letGo = false; else { const K = kinds[held.k]; if (p.vehicle || p.down || p.grab > 1 || g.cut || letGo) drop(); else { const big = K.carry === 'arms'; if (big) G.buff('loose.carry', { speed: -clamp(8 + K.mass * 0.9, 10, 42) }, 0.25); p.pose = big ? { hr: [0.42, -0.24, 1.02], hl: [0.42, 0.24, 1.02], lean: -0.06 } : { hr: [0.3, -0.24, 1.12] }; if (g.input.hit('KeyG') || g.input.hit('right')) hurl(); } }
    shown = shown.filter((t) => { if (!t.prop) { if (t.late && --t.late > 0) return true; return false; } return g.world.at(t.lv, () => W().stale(t.prop.x, t.prop.y)); });
  }
  function draw(g: Game) {
    if (!G) return; // the title, before the first game
    const P = g.fx.parts, lv = g.world.level, w = W(), cam = G_().cam, see = (x: number, y: number) => Math.abs(x - cam.x) < 40 && Math.abs(y - cam.y) < 40, one = (t: Thing, F: Frame) => { P.next(); for (const q of t.parts || PROPS[t.k].b) { const c = t.tint && q[6] === PROPS[t.k].b[0][6] && q[7] === PROPS[t.k].b[0][7] ? col(t.tint) : [q[6], q[7], q[8]]; P.box(F, q[0], q[1], q[2] + q[5] / 2, q[3], q[4], q[5], c, q[10], q[9] < TEX.length ? q[9] : T.metal); } };
    const seen = new Set<Thing>(), show = (t: Thing) => { if (seen.has(t) || t === held || !things.has(t.id)) return; seen.add(t); const [x, y] = t.b.p; if (!see(x, y) || t.lv !== lv && (lv < 0 || t.lv < 0)) return; P.lift = (t.lv - lv) * LH; P.indoor = w.at(t.lv, () => w.indoor(x, y)) ? 1 : 0; if (t.fuse) P.flash = 0.5 + 0.5 * Math.sin(g.t * 40); one(t, frameOf(t)); P.flash = 0; };
    P.reset(); for (const s of sims.values()) for (const b of s.awake) show(b.data); for (const t of wait) show(t); for (const t of shown) if (t.prop) show(t);
    P.lift = 0; if (held && !(g.player as any).ghost) { const p = g.player, big = kinds[held.k].carry === 'arms', h = held.b.h, d = big ? 0.36 + Math.min(0.4, h[0]) : 0.36, side = big ? 0 : -0.24, c = Math.cos(p.a), n = Math.sin(p.a), z = (p.z || 0) + (big ? Math.max(0.62, 1.02 - h[2] * 0.3) : 1.02); P.indoor = p.inside ? 1 : 0; const F: Frame = [c, n, 0, -n, c, 0, 0, 0, 1, p.x + c * d - n * side, p.y + n * d + c * side, z]; one(held, F); }
    P.reset();
  }
  function save() { const o: any[] = [], r = (v: number) => Math.round(v * 1000) / 1000; const put = (t: Thing, p: number[], m: number[]) => o.push([t.bit ? '' : t.k, t.lv, ...p.map(r), ...[m[0], m[1], m[2], m[6], m[7], m[8]].map(r), t.bit ? t.parts![0].map(r) : Math.round(t.hp), t.bit ? t.tag : (t.prop ? G.world.at(t.lv, () => G_().looted.has(keyOf(t.prop))) : t.looted) ? 1 : 0, t.tint || 0, t.s === 1 ? 0 : t.s, t.bit ? 0 : t.tag || 0, t.gone?.length ? t.gone : 0, t.fuel === undefined ? -1 : r(t.fuel)]);
    if (G) for (const t of things.values()) if (t !== held) put(t, t.b.p, t.b.m); if (held) { const h = held.b.h, [x, y] = spare(); held.lv = G.world.level; put(held, [x, y, h[2]], facing(G.player.a)); } return { v: 1, t: o }; }
  function load(d: any) {
    things.clear(); sims = new Map(); held = null; wait = []; shown = []; bits = []; blasts = []; seenCars.clear(); live.clear(); stood.clear(); todo = d?.t || []; // laid out by init(): until then G is still the game before this one
  }
  let todo: any[] = [];
  /** saved things go back to where they lay. Whatever was in the air falls */
  function settle() {
    for (const k of [...G_().looted]) if (/^loose\d+$/.test(k)) G_().looted.delete(k); // numbers of the last time, everything gets a new one below
    for (const [k, lv, x, y, z, a, b, c, e, f, h, hp, looted, tint, s, tag, gone, fuel] of todo) { let t: Thing; if (!k) { if (!Array.isArray(hp) || hp.length < 10) continue; const q = bounds([hp]); t = bit(hp, q.off, q.h, lv, looted || 'wood', STUFFS[looted]?.weight || 400); } else { if (!kinds[k] || !PROPS[k]) continue; t = make(k, lv, s || 1); t.hp = hp; t.looted = !!looted; if (tag) t.tag = tag; if (Array.isArray(gone)) strip(t, gone); if (kinds[k].leak && fuel >= 0) { t.fuel = fuel; if (fuel > 0) live.add(t); } } if (tint) t.tint = tint; const m = [a, b, c, 0, 0, 0, e, f, h]; square(m); t.b.m = m; t.b.p = [x, y, z]; t.b.rest = true; enter(t); lie(t); } todo = [];
  }
  const self: Loose = {
    id: 'loose', things, kinds, spawn, wake, owns, knock, smash, tip, pierce, ignite, remove, pick, hurl, drop, get held() { return held; }, save, load, update, draw,
    init(g) {
      const first = G !== g; G = g; g.sound.prepare?.([...new Set([...Object.values(STUFFS), ...Object.values(kinds)].flatMap((q) => [q.hit, q.crash]).filter(Boolean) as string[]), 'loose.heavy', 'loose.bits', 'loose.fuse', 'loose.pile']); (g as any).loose = self; seenCars.clear(); if (first) { eat = G_().eatClick.bind(g); G_().eatClick = () => { if (held) { hurl(); return true; } return swallow > 0 || eat!(); }; g.bus.on('impact', impact); g.bus.on('playerHurt', (e: any) => { if (e.kind === 'hit' && e.dmg > g.player.hpMax * 0.15) letGo = true; }); g.bus.on('level', () => { letGo = true; }); g.bus.on('giving', giving); g.bus.on('collapse', collapse); g.bus.on('logs', logs); }
      const w = W(); if (w.laid.size) for (const p of [...w.laid]) if (p.thing) w.take(p); settle();
    },
    interact(g) {
      if (held) { const [x, y] = [g.player.x + Math.cos(g.player.a) * 0.4, g.player.y + Math.sin(g.player.a) * 0.4]; return [{ x, y, r: 2, pr: -1, label: 'Put it down', go: drop } as any]; }
      if (g.player.vehicle) return []; const p = g.player, L: any[] = [];
      for (const o of around(p.x, p.y, 1.25)) { const T0 = kinds[o.t ? o.t.k : o.p.k]; if (T0?.tip && !o.t?.bit && (!o.t || o.t.b.m[8] > 0.9 && o.t.b.rest) && g.world.ray(p.x, p.y, o.x, o.y) && (o.x - p.x) * Math.cos(p.a) + (o.y - p.y) * Math.sin(p.a) > 0) L.push({ x: o.x, y: o.y, r: 1.5, pr: 1.6, label: 'Tip it over', go: () => { const t = take(o); if (t) tip(t, Math.atan2(o.y - p.y, o.x - p.x)); } }); if (opt.carry === false) continue; const k = o.t ? (o.t.bit ? '' : o.t.k) : o.p.k, K = kinds[k]; if (!K?.carry || o.z > 1.6 || !g.world.ray(p.x, p.y, o.x, o.y)) continue; const d = PROPS[k], full = d.cont && !(o.t && !o.t.prop ? o.t.looted : G_().looted.has(keyOf(o.t?.prop || o.p))); L.push({ x: o.x, y: o.y, r: 1.35, pr: (full ? 1.1 : 0.55) + ((o.x - p.x) * Math.cos(p.a) + (o.y - p.y) * Math.sin(p.a) < hyp(o.x - p.x, o.y - p.y) * 0.5 ? 4 : 0) /* a barrel at one's heels must not take the key from the boat or the door ahead */, label: 'Pick up the ' + (K.name || d.name || k).toLowerCase(), go: () => { const t = take(o); if (t) pick(t); } }); }
      return L;
    },
    hud(c, WW, HH, g) { if (!held || g.ui.screen) return; pix.prompts(c, [['loose.throw', 'Throw']], WW / 2 - 24, HH - 30, g.input); },
  };
  return self;
}

