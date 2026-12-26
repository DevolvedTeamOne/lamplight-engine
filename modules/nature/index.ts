// Plants that live: they bend, turn with the year, fall, burn and come back. This file joins the parts to the game. What a plant looks like is up to src/flora; this module only says how it is doing.
import type { Game, Module } from '../../src/api';
import { SOLID, TALL, plant } from '../../src/flora/index';
import { MB } from '../../src/mesh';
import { T } from '../../src/tex';
import { TAU, R, clamp, col, hash, hyp, lerp, rx, mul, yawFrame } from '../../src/util';
import type { Green } from '../../src/world';
import { Burn } from './burn';
import { HINGE, across } from './fall';
import { Axe, CHOP } from './fell';
import { Grove, keyOf, own } from './grove';
import { Life } from './life';
import { Tread } from './tread';
import type { Kind, Options, Rec } from './types';
import { dress, dryness, flowerAt, grassHeight, grassTint, litterAt, ramp } from './year';
export type * from './types';

const STEPS = 96, /** the year in steps: at each one the plants in sight are drawn anew */ GREENS = [T.grass, T.moss], PETAL = '#f0c4d6';
export type Nature = Module & Green & {
  grove: Grove; tread: Tread; life: Life; axe: Axe; fire: Burn;
  /** 0 midwinter, .25 spring, .5 midsummer, .75 autumn, or null in a game without a year */ season(): number | null;
  /** holds the year still at one point, or lets go of it with null */ hold(season: number | null): void;
  /** brings down the tree nearest to a point, towards angle a. False when there is none within two metres */ fell(x: number, y: number, a: number, by?: string): boolean;
  /** plants something: any kind of tree, bush or crop. False where nothing can grow */ sow(kind: string, x: number, y: number): boolean;
  /** burns the grass here black, without a fire */ scorch(x: number, y: number, r: number): void;
  /** how a plant is doing today, as src/flora wants to hear it */ look(t: any): any;
};

export function nature(opt: Options = {}): Nature {
  let feet = 1; const grove = new Grove(), tread = new Tread(), life = new Life(), fire = new Burn(), dirty = new Set<string>(), base = new Map<number, number[]>(), pen = new MB(), bushes = new Map<string, number>();
  let G!: Game, S: number | null = null, held: number | null = null, step = -1, fields = true, hour = -1, relayT = -1, dirtT = 0, drift = 0, turnT = 0, sheets: string[] = [], storm = 0;
  for (const k in opt.kinds) grove.kinds[k] = { ...(grove.kinds[k] || { shape: 'bush' }), ...opt.kinds[k] } as Kind;
  const life0 = opt.life === false ? { butterflies: 0, fireflies: 0, birds: 0, fish: 0 } : { butterflies: 1, fireflies: 1, birds: 1, fish: 1, ...opt.life }; life.much = life0;
  const W = () => G.world as any, now = () => G.day + G.hour / 24, high = (k: string, s: number) => (grove.kind(k)?.high ?? TALL[k] ?? 5) * s, thick = (k: string, s: number) => (grove.kind(k)?.thick ?? 0.34) * s;
  const year = () => (G as any).atmos?.climate?.year || opt.year || 0;
  const season = (): number | null => { if (held !== null) return held; const o = opt.season; if (typeof o === 'number') return o; if (o) return o(G); const A = (G as any).atmos; return A?.climate?.year ? A.season : opt.year ? ((((opt.start ?? 0.5) + (now() - 1) / opt.year) % 1) + 1) % 1 : null; };
  /** the ground has to be laid out again: collisions at once, once a frame however much has changed */
  const relay = (x: number, y: number) => { relayT = 0; for (const [i, j] of [[0, 0], [-7, 0], [7, 0], [0, -7], [0, 7]]) dirty.add(Math.floor((x + i) / 32) + ',' + Math.floor((y + j) / 32)); };
  const wildAt = (x: number, y: number) => (typeof opt.wild === 'function' ? opt.wild(x, y, G) : opt.wild || 0);

  // ---------- how a plant is doing
  const look = (t: any): any => {
    const r: Rec | undefined = t.rec, k = grove.kind(t.k); if (t.st === 'stump') return { part: 'stump', char: t.burnt ? 1 : 0 }; if (r?.st === 'char' && !t.young) return { leaf: 0, char: 1 }; if (!k) return undefined;
    const j = own(t.x, t.y), d = dress(S, j - 0.5), o: any = {}, q = t.sown; if (S !== null && !k.green) { const c = k.autumn?.[Math.floor(j * 97) % k.autumn.length]; if (k.shape === 'tree' || k.shape === 'bush') { if (d.leaf < 1) o.leaf = k.shape === 'bush' ? lerp(0.15, 1, d.leaf) : d.leaf; if (k.blossom && d.bloom > 0) o.bloom = d.bloom; } if (d.turn && c) o.tint = [c, d.turn * 0.92]; else if (d.fresh && k.shape !== 'stalk') o.tint = ['#a4cf4a', d.fresh * 0.45]; if (k.field && !q) o.size = clamp(ramp(0.28, 0.56, S), 0.1); }
    if (q) o.size = grove.size(q, now()); if (t.young !== undefined) { o.age = t.young; o.size = lerp(0.35, 1, t.young); } if (k.fruit && !t.lies && grove.ripe(t.k, t.x, t.y, now(), S)) o.fruit = [k.fruit.col, 1];
    if (r?.st === 'down') { const old = now() - r.d; o.fall = { a: r.a || 0, k: (r.t ?? Math.PI / 2) / (Math.PI / 2) }; if (t.burnt) { o.char = 1; o.leaf = 0; } else if (!k.green || old > 2) o.leaf = (o.leaf ?? 1) * clamp(1.4 - old * 0.4); if (!t.burnt && old > 0.5 && o.leaf) o.tint = ['#8a7440', clamp(old * 0.3, 0, 0.8)]; o.fruit = undefined; } return o;
  };
  const ground = (x: number, y: number): any => {
    const g = grove.green(x, y, now()), wild = wildAt(x, y); if (S === null && g === null && !wild) return undefined; const o: any = {}; if (S !== null) { o.tint = grassTint(S); o.h = grassHeight(S); const f = flowerAt(x, y, S, opt.flowers ?? 1); if (f && (g === null || g > 0.8)) o.flower = f; o.bloom = S > 0.24 && S < 0.9 ? 0.001 : 0; } // hardly anything of the meadow of src/flora, but its clover and mushrooms
    if (g !== null) { o.char = 1 - ramp(0, 0.45, g); o.h = (o.h ?? 1) * ramp(0.05, 1, g); if (g > 0.1 && g < 0.9) o.tint = ['#7fc043', 0.5]; } if (wild) { o.wild = wild; o.h = (o.h ?? 1) * (1 + wild * 0.4); } return o;
  };
  const paint = () => { const gc = (G as any).gfx?.groundCol as Float32Array | undefined; if (!gc) return; const [c, k] = S === null ? ['#000000', 0] : grassTint(S), to = col(c); for (const m of GREENS) { const b = base.get(m)!; for (let i = 0; i < 3; i++) gc[m * 3 + i] = lerp(b[i], to[i] * 0.86, k * 0.85); } W().litter = S === null ? undefined : { k: litterAt(S), cols: null }; };
  const all = () => { sheets = [...W().meshes.keys()].filter((k: string) => !k.includes('@')); };

  // ---------- trees
  const axe = new Axe({ grove, relay, chop: { ...CHOP, ...opt.chop }, wood: () => opt.wood || 'scrap', now: () => now(), high, thick, look, hurtLife: (x, y, r) => life.startle(G, x, y, r) });
  const FALLING = (i: number) => `${i},0@99`;
  const falling = () => { const w = W(), gfx = w.gfx; if (!gfx) return; for (let i = 0; i < 8; i++) { const k = FALLING(i), old = w.meshes.get(k), q = axe.falling[i]; if (old) { gfx.meshFree(old); w.meshes.delete(k); } if (!q) { if (old) w.version++; continue; } pen.q = 0; const cx = Math.floor(q.r.x / 32), cy = Math.floor(q.r.y / 32), t = { ...q.r, rec: q.r, lies: true, burnt: (q.r as any).burnt }; const l = look(t); l.fall = { a: q.a, k: q.f.th / (Math.PI / 2) }; l.part = 'log'; plant(pen, q.r.x - cx * 32, q.r.y - cy * 32, t, l); w.meshes.set(k, gfx.meshCreate(pen.ab, pen.q, new Uint8Array(34 * 34 * 2), cx * 32, cy * 32, 0)); w.version++; } };
  const pick = (t: any) => { const f = grove.kind(t.k)!.fruit!, K = keyOf(t.x, t.y); G.give(f.give, f.n); G.sound.play('step.leaves', { x: t.x, y: t.y }); G.fx.burst('leaf', t.x, t.y, 0.8, 5, { sp: 0.8, c: '#5f8a3c' }); if (t.sown && !grove.isTree(t.k) && grove.kind(t.k)!.shape !== 'bush') { grove.sown.delete(K); relay(t.x, t.y); } else { grove.picked.set(K, now()); W().redraw(t.x, t.y); } G.bus.emit('picked', { k: t.k, x: t.x, y: t.y }); };

  const self: Nature = {
    id: 'nature', grove, tread, life, axe, fire, season: () => S, look,
    hold(s) { held = s; },
    fell(x, y, a, by = 'world') { const t = axe.standing(G, x, y, 2).sort((p, q) => hyp(p.x - x, p.y - y) - hyp(q.x - x, q.y - y))[0]; return !!t && !!axe.fell(G, t, a, by); },
    sow(k, x, y) { const kd = grove.kind(k), w = W(), m = w.material(x, y); if (!kd || w.level || w.indoor(x, y) || w.blocked(x, y, 0.3) || ![T.grass, T.moss, T.dirt, T.leaflitter, T.char].includes(m) || w.trees.some((t: any) => !t.lies && hyp(t.x - x, t.y - y) < 0.6)) return false; x = Math.round(x * 4) / 4; y = Math.round(y * 4) / 4; grove.sown.set(keyOf(x, y), { k, x, y, d: now() }); relay(x, y); G.fx.burst('dust', x, y, 0.05, 6); return true; },
    scorch(x, y, r) { for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) { const m = W().material(i, j); if (hyp(i + 0.5 - x, j + 0.5 - y) < r * (0.8 + hash(i, j, 5) * 0.3) && (m === T.grass || m === T.moss || m === T.leaflitter) && !W().indoor(i, j)) grove.burn(i, j, now()); } relay(x, y); },

    // ---------- what the world asks
    gone: (x, y) => grove.recs.size > 0 && grove.recs.has(keyOf(x, y)), soft: (k) => { const q = grove.kind(k); return q ? q.shape !== 'tree' || k === 'sapling' : !SOLID.has(k); },
    laid(w0) {
      const w = w0 as any, N = Math.sqrt(w.mat.length), t0 = now(), inside = (x: number, y: number, p = 0) => x >= w.wx - p && y >= w.wy - p && x < w.wx + N + p && y < w.wy + N + p, /* somebody has built a house over it */ roofed = (o: { x: number; y: number }) => w.indoor(o.x, o.y); if (!fields) w.trees = w.trees.filter((t: any) => !grove.kind(t.k)?.field);
      for (const r of grove.recs.values()) { if (!inside(r.x, r.y, 8) || roofed(r)) continue; const e = { k: r.k, x: r.x, y: r.y, s: r.s, rec: r, burnt: r.burnt || r.st === 'char' }, y = grove.back(r, t0), h = thick(r.k, r.s) / 2 + 0.03, here = inside(r.x, r.y);
        if (r.st === 'char' && !y) { if (here) { w.trees.push(e); w.addBox({ x0: r.x - h, y0: r.y - h, x1: r.x + h, y1: r.y + h, h: 3 }); } continue; }
        if (here && r.st !== 'char') { w.trees.push({ ...e, st: 'stump', lies: true }); w.addBox({ x0: r.x - h, y0: r.y - h, x1: r.x + h, y1: r.y + h, h: 0.4 }); } if (here && y > 0) { w.trees.push({ ...e, st: undefined, burnt: false, young: y }); if (y > 0.4) w.addBox({ x0: r.x - h * y, y0: r.y - h * y, x1: r.x + h * y, y1: r.y + h * y, h: 3 }); }
        if (r.st === 'down' && !axe.busy(r)) { if (here) w.trees.push({ ...e, lies: true, log: true }); const len = high(r.k, r.s) * 0.62, flat = Math.sin(r.t ?? 1.57); for (let u = 0.6; u < len; u += 0.45) { if (Math.cos(r.t ?? 1.57) * u > 1.7) break; const x = r.x + Math.cos(r.a || 0) * u * flat, Y = r.y + Math.sin(r.a || 0) * u * flat, q = 0.17; if (inside(x, Y, -1)) w.addBox({ x0: x - q, y0: Y - q, x1: x + q, y1: Y + q, h: 0.5 }); } } }
      for (const q of grove.sown.values()) if (inside(q.x, q.y) && !roofed(q)) { const k = grove.kind(q.k)!; if (!k) continue; const big = grove.size(q, t0); w.trees.push({ k: q.k, x: q.x, y: q.y, s: 1, sown: q }); if (k.shape === 'tree' && big > 0.4) { const h = thick(q.k, big) / 2; w.addBox({ x0: q.x - h, y0: q.y - h, x1: q.x + h, y1: q.y + h, h: 3 }); } }
      for (const [key, m] of grove.burnt) { const [cx, cy] = key.split(',').map(Number); if (!inside(cx * 32, cy * 32, 31)) continue; for (const i of m.keys()) { const x = cx * 32 + (i % 32), y = cy * 32 + Math.floor(i / 32), k = w.idx(x, y); if (k >= 0 && (GREENS.includes(w.mat[k]) || w.mat[k] === T.leaflitter) && (grove.green(x, y, t0) ?? 1) < 0.3) w.mat[k] = T.char; } }
    },

    // ---------- the game
    init(g) {
      G = g; const w = W(); (g as any).nature = self; axe.clear(); fire.clear(); life.clear(); tread.clear(); tread.x = 1e9; bushes.clear(); dirty.clear(); relayT = -1; sheets = []; step = -1; hour = Math.floor(now() * 8); const gc = (g as any).gfx?.groundCol; if (gc) for (const m of GREENS) base.set(m, [gc[m * 3], gc[m * 3 + 1], gc[m * 3 + 2]]);
      S = season(); fields = S === null || (S > 0.27 && S < 0.87); grove.regrow = opt.regrow ?? (year() ? Math.max(4, year() / 3) : 10); w.nature = self; w.plantLook = look; w.groundLook = ground; if (gc) paint(); step = S === null ? -1 : Math.floor(S * STEPS);
      if (S !== null || opt.wild || grove.recs.size || grove.sown.size || grove.burnt.size) { w.fill(false); if (w.gfx) { all(); for (const k of sheets) if (!w.queue.includes(k)) w.queue.push(k); sheets = []; while (w.queue.length) { w.fresh = false; w.pump(1); } } } else w.fill(false);
      g.bus.on('hit', () => axe.blow(g)); g.bus.on('personStruck', () => axe.blow(g)); g.bus.on('noise', (e: any) => { if (e.r > 11) life.startle(g, e.x, e.y, e.r); const v = g.player.vehicle; if (e.src === 'crash' && v && e.r > 21 && hyp(e.x - g.player.x, e.y - g.player.y) < 5) { const t = axe.standing(g, e.x, e.y, 1.9)[0]; if (t && (t.s || 1) * 24 < e.r + 6) axe.fell(g, t, v.seat?.a ?? Math.atan2(t.y - g.player.y, t.x - g.player.x), 'player', 0.7); } });
      g.bus.on('exploded', (e: any) => { if (W().level || W().indoor(e.x, e.y)) return; self.scorch(e.x, e.y, 2.2); let n = 0; for (const t of axe.standing(g, e.x, e.y, 5)) { const d = hyp(t.x - e.x, t.y - e.y); if (n < 4 && d < 2 + 3 * (1.3 - (t.s || 1)) * own(t.x, t.y) + 0.6) { n++; axe.fell(g, t, Math.atan2(t.y - e.y, t.x - e.x), 'world', 0.7); } } life.startle(g, e.x, e.y, 60); });
    },
    update(g, dt) {
      const p = g.player, w = W(), t0 = now(), up = !w.level; S = season();
      // the year goes on
      const q = S === null ? -1 : Math.floor(S * STEPS); if (q !== step) { const jump = step < 0 || q < 0 || Math.min(Math.abs(q - step), STEPS - Math.abs(q - step)) > 2; step = q; paint(); const f = S === null || (S > 0.27 && S < 0.87); if (f !== fields) { fields = f; relayT = 0; } all(); if (jump) { for (const k of sheets) if (!w.queue.includes(k)) w.queue.push(k); sheets = []; } }
      if (sheets.length && !w.queue.length && (turnT -= dt) <= 0) { turnT = 0.12; const k = sheets.pop()!; if (w.meshes.has(k)) w.queue.push(k); }
      const h = Math.floor(t0 * 8); if (h !== hour) { const day = Math.floor(hour / 8) !== Math.floor(h / 8); hour = h; if (grove.age(t0, S)) relayT = 0; if (day || grove.sown.size) { for (const r of grove.recs.values()) if (grove.back(r, t0) > 0) w.redraw(r.x, r.y, true); for (const o of grove.sown.values()) w.redraw(o.x, o.y, true); for (const k of grove.burnt.keys()) { const [x, y] = k.split(',').map(Number); w.redraw(x * 32, y * 32, true); } } if (day) relayT = 0; }
      // wood
      axe.update(g, dt); if (axe.falling.length || w.meshes.has(FALLING(0))) falling();
      if (up && (g.weather.storm || 0) > 0.7 && (storm -= dt) <= 0) { storm = R.r(20, 60); const A = (g as any).atmos?.w, t = axe.standing(g, p.x, p.y, 26).filter((t) => hyp(t.x - p.x, t.y - p.y) > 9 && (t.k === 'dead' || own(t.x, t.y) > 0.93)); if (t.length) axe.fell(g, R.pick(t), Math.atan2(A?.windY || 0, A?.windX || 1), 'world', 0.3); }
      // fire
      if (opt.fire !== 0) fire.update(g, dt, { grove, now: t0, dry: dryness(S) * (opt.fire ?? 1), mark: (x, y) => dirty.add(Math.floor(x / 32) + ',' + Math.floor(y / 32)), leafy: () => true, fell: () => {}, tree: (t, r) => { if (grove.isTree(t.k)) { grove.recs.set(keyOf(r.x, r.y), r); if (r.s < 0.5) { r.st = 'stump'; r.burnt = true; } } else grove.recs.set(keyOf(r.x, r.y), { ...r, st: 'stump' }); grove.sown.delete(keyOf(r.x, r.y)); relay(r.x, r.y); } });
      if (relayT >= 0) { relayT = -1; w.fill(false); for (const k of dirty) { const [x, y] = k.split(',').map(Number); w.redraw(x * 32, y * 32); } dirty.clear(); dirtT = 0; } else if (dirty.size && (dirtT += dt) > 0.7) { dirtT = 0; const k = dirty.values().next().value!; dirty.delete(k); const [x, y] = k.split(',').map(Number); w.redraw(x * 32, y * 32); }
      // feet in the grass
      if (up && (feet += dt) > 0.03) { const dt = feet; feet = 0; /* 30 times a second is plenty for grass */ tread.follow(p.x, p.y); const on = (o: any, r: number, k = 1) => { if (Math.abs(o.x - p.x) > 30 || Math.abs(o.y - p.y) > 30 || (o.z || 0) > 0.5) return; const v = hyp(o.vx || 0, o.vy || 0); tread.press(o.x, o.y, r, o.vx || 0, o.vy || 0, v > 0.4 ? k * Math.min(1, dt * 14) : 0); }; if (!p.vehicle) on(p, 0.42, p.crouch ? 0.5 : 1); for (const d of g.foes) if (!d.dead) on(d, 0.38); for (const d of g.people as any[]) if (!d.riding && !d.hidden) on(d, 0.36); for (const d of g.animals as any[]) if (!d.dead) on(d, 0.35, 0.7); for (const v of (g as any).veh?.fleet?.() || []) { if (Math.abs(v.x - p.x) > 30 || Math.abs(v.y - p.y) > 30) continue; const c = Math.cos(v.a), s = Math.sin(v.a); for (const e of [1.3, 0, -1.3]) tread.press(v.x + c * e, v.y + s * e, 0.9, c * 3, s * 3, 0.5); } for (const f of axe.falling) if (f.hits) for (let u = 0.5; u < f.f.len; u += 0.5) tread.press(f.r.x + Math.cos(f.a) * u, f.r.y + Math.sin(f.a) * u, 0.7, 0, 0, 1); tread.rise(dt, (g as any).ground?.grass); }
      const gfx = (g as any).gfx; if (gfx?.tread) { if (!up) gfx.tread(null); else if (!feet) { const px = tread.take(); if (px) gfx.tread(px, tread.x, tread.y, tread.n, tread.size); } }
      // leaves on their way down, and leaves kicked up
      if (up && (drift -= dt) <= 0) { drift = 0.16; const near = w.trees as any[]; if (S !== null) for (let i = 0; i < 6 && near.length; i++) { const t = near[(R.f() * near.length) | 0]; if (t.lies || t.young !== undefined || Math.abs(t.x - p.x) > 16 || Math.abs(t.y - p.y) > 16) continue; const l = look(t), kd = grove.kind(t.k); if (!l || kd?.shape !== 'tree') continue; const fall = l.tint && kd.autumn?.includes(l.tint[0]) && (l.leaf ?? 1) > 0.05, a = R.r(0, TAU), z = high(t.k, t.s || 1) * 0.7; if (fall && R.ch(0.25 + (g.weather.wind || 0) * 0.2)) g.fx.burst('leaf', t.x + Math.cos(a) * 1.4, t.y + Math.sin(a) * 1.4, z, 1, { sp: 0.5, up: 0, life: 5, c: l.tint[0] }); else if (l.bloom > 0.3 && R.ch(0.4)) g.fx.burst('leaf', t.x + Math.cos(a), t.y + Math.sin(a), z, 1, { sp: 0.4, up: 0, life: 5, c: PETAL }); }
        const v = hyp(p.vx, p.vy); if (!p.vehicle && v > 1.2) { for (const t of near) { if (Math.abs(t.x - p.x) > 3.2 || Math.abs(t.y - p.y) > 3.2 || t.lies) continue; const kd = grove.kind(t.k), d = hyp(t.x - p.x, t.y - p.y); if (kd && kd.shape !== 'tree' && d < 0.55 && (bushes.get(keyOf(t.x, t.y)) || 0) < g.t) { bushes.set(keyOf(t.x, t.y), g.t + 1.2); g.sound.play('step.leaves', { x: t.x, y: t.y, vol: 0.7 }); g.fx.burst('leaf', t.x, t.y, 0.7, 3, { sp: 0.7, c: look(t)?.tint?.[0] || '#5f8a3c' }); } else if (S !== null && kd?.shape === 'tree' && !kd.green && litterAt(S) > 1.5 && v > 2 && R.ch(0.5)) { g.fx.burst('leaf', p.x, p.y, 0.1, 2, { sp: 1.2, up: 1.2, life: 1.5, a: Math.atan2(p.vy, p.vx), c: kd.autumn?.[0] || '#9a7038' }); break; } } if (bushes.size > 60) bushes.clear(); } }
      if (opt.life !== false) life.update(g, dt, S);
    },
    draw(g0) { const g = g0 as any; if (opt.life !== false) life.draw(g); const w = g.world as any; if (w.level) return; const P = g.fx.parts, tongue = g.atmos?.tongue;
      for (const c of axe.cuts.values()) { if (Math.abs(c.x - g.player.x) > 24 || Math.abs(c.y - g.player.y) > 24) continue; const r = grove.recs.get(keyOf(c.x, c.y)), k = 1 - clamp(c.hp / c.s); if (r?.st === 'down' || k <= 0) continue; const t = w.trees.find((q: any) => q.x === c.x && q.y === c.y), th = t ? thick(t.k, t.s || 1) / 2 : 0.17, F = yawFrame(c.x, c.y, 0.75, c.a); P.reset(); for (const e of [1, -1]) P.box(mul(F, yawFrame(0, 0, 0, 0)), th * (1 - k * 0.5), 0, e * 0.05 * k, 0.06 + th * k, th * 1.5, 0.05 + 0.1 * k, e > 0 ? '#e2bd84' : '#c79a5e'); }
      let n = 0; for (const c of fire.crowns()) { const t = c.t; if (!grove.isTree(t.k) || Math.abs(t.x - g.player.x) > 30 || Math.abs(t.y - g.player.y) > 30) continue; const H = high(t.k, t.s || 1), left = clamp((c.end - g.t) / 5); if (tongue) for (let i = 0; i < 7; i++) { const a = i * 0.9 + own(t.x, t.y) * 6, r = 0.35 + hash(i, 4) * 0.7; g.atmos.tongue(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, H * (0.4 + hash(i, 2) * 0.45), 0.24, (0.6 + 0.5 * hash(i, 3)) * left, 0.95, hash(i, t.x | 0), 1); } if (n++ < 4) g.fx.light({ x: t.x, y: t.y, z: H * 0.7, r: 9, c: [1, 0.5, 0.16], i: 1.6 * left * (0.85 + 0.15 * Math.sin(g.t * 13 + t.x)), sh: n < 2 ? 1 : 0 }); }
      P.reset();
    },
    interact(g) { const p = g.player, w = W(); if (w.level || p.vehicle) return []; let b: any = null, bd = 1.7; for (const t of w.trees as any[]) { if (Math.abs(t.x - p.x) > 2 || Math.abs(t.y - p.y) > 2 || t.lies || t.young !== undefined) continue; const k = grove.kind(t.k), d = hyp(t.x - p.x, t.y - p.y); if (k?.fruit && k.name && d < bd && grove.ripe(t.k, t.x, t.y, now(), S)) { bd = d; b = t; } } return b ? [{ x: b.x, y: b.y, r: 1.8, label: grove.kind(b.k)!.name!, go: () => pick(b) }] : []; },
    save: () => { const d = grove.save(); return d.trees.length || d.sown.length || Object.keys(d.picked).length || Object.keys(d.burnt).length ? d : {}; }, load: (d) => grove.load(d),
  };
  return self;
}
