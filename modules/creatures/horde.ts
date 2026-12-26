// Foes: they follow a noise around corners, fall in behind each other, lean on doors until they give, look for another window, circle, run for help and search where they lost you.
// Everything it asks of a game is in Host (types.ts), so a game with a world and a picture of its own can use it. index.ts makes a Host of this engine.
import { TAU, angDiff, clamp, hash, hyp } from '../../src/util';
import { type Near, type P2, type Way, around, chooseWay, escape, mind, press, waysIn } from './rules';
import type { Content, Cunning, Host } from './types';

type Any = any;
/** a loud noise, and the way to it from everywhere around */
interface Call extends P2 { t: number; field: Uint16Array | null; wx: number; wy: number; lv: number }
interface Entry { way: Way; box: Any; path: P2[]; t: number; /** 0 on the way there, 1 going in */ in: number }
const MOVES = [0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1], LEAN = new Set([4, 8, 11, 14]), OVER = new Set([7, 10, 13]), DOOR: Record<number, number> = { 4: 60, 8: 140, 11: 220, 14: 220 };

export function hordes(c: Pick<Content, 'foes' | 'feuds'>, near: Near<Any>, beasts: Near<Any>) {
  let g: Host, calls: Call[] = [], fieldT = 0, pushT = 0, frame = 0, minds = new Map<string, Cunning>(), ways = new Map<number, { t: number; v: number; L: Way[] }>(), leaning = new Map<string, number>(); const roll = (a: number, b: number) => g.random.r(a, b);
  const hates = new Map<string, Set<string>>(); for (const [a, b] of c.feuds || []) for (const [x, y] of [[a, b], [b, a]]) (hates.get(x) || hates.set(x, new Set()).get(x)!).add(y);
  const feud = (a: Any, b: Any) => !!a.clan && !!b.clan && !!hates.get(a.clan)?.has(b.clan);
  const fits = (x: number, y: number) => { const w = g.world, k = w.idx(Math.floor(x), Math.floor(y)); return k >= 0 && !w.solidTile(k); };
  function meet(d: Any): Cunning { const key = d.rank + '|' + d.affix.join(); let m = minds.get(key); if (!m) minds.set(key, (m = mind(c.foes, d.rank, d.affix))); d.wit = m; d.pace = d.spd; d.luck = hash(d.id, 5, 71); d.nextT = g.t + d.luck * .4; return m; }
  function hear(e: { x: number; y: number; r: number; src?: string }) { if (!g || e.r < 14 || e.src === 'step') return; const old = calls.find((q) => hyp(q.x - e.x, q.y - e.y) < 7 && q.lv === g.world.cur); if (old) { old.t = g.t; return; } calls.push({ x: e.x, y: e.y, t: g.t, field: null, wx: 0, wy: 0, lv: g.world.cur }); if (calls.length > 4) calls.sort((a, b) => b.t - a.t).pop(); }
  /** one search over the ground a few times a second, however many follow it */
  function field(q: Call): Uint16Array | null { const w = g.world; if (q.field && q.wx === w.wx && q.wy === w.wy) return q.field; if (g.t < fieldT) return null; fieldT = g.t + .25; q.field ||= new Uint16Array(g.size * g.size); w.flow(q.x, q.y, 110, q.field); q.wx = w.wx; q.wy = w.wy; return q.field; }
  function answer(d: Any, q: Call) { d.call = q; d.heard = q.t; d.st = 'look'; d.march = 0; d.lookT = hyp(q.x - d.x, q.y - d.y) / Math.max(.5, d.spd * .8) + 14; d.hunt = null; }

  // ---------- thinking, a few times a second ----------
  function think(d: Any, m: Cunning) {
    const p = g.player, w = g.world; if (d.prey && (d.prey.dead || d.prey.gone || hyp(d.prey.x - d.x, d.prey.y - d.y) > 17)) drop(d);
    if (d.foeBy) { if (!d.foeBy.dead && !d.prey && (d.st !== 'chase' || feud(d, d.foeBy))) take(d, d.foeBy); d.foeBy = null; }
    if (d.clan && hates.size) { /* the nearest one: if all go for the same, those in front only stand in the way */ const k = d.prey ? hyp(d.prey.x - d.x, d.prey.y - d.y) : 0, o = !d.prey ? rival(d, 15) : k > 1 && d.prey.clan ? rival(d, k * .8) : null; if (o && (d.prey || !(d.st === 'chase' && d.los && hyp(p.x - d.x, p.y - d.y) < hyp(o.x - d.x, o.y - d.y)))) take(d, o); }
    if (d.prey && !d.hold) seek(d);
    if (d.st === 'chase') {
      if (d.prey || d.hold) return; if (d.los) { d.lvx = p.vx; d.lvy = p.vy; } if (!d.told && m.calls) { d.told = g.t; shout(d, m.calls * .45); }
      if (m.retreats && !d.ran && d.hp < d.hpMax * m.retreats && !p.down) { d.ran = 1; d.back = g.t + roll(4, 6.5); d.hd = null; d.entry = null; if (m.calls) shout(d, m.calls); g.tell('foeRuns', { d }); return; }
      const b = w.level === 0 && p.inside ? w.building(p.x, p.y) : null; if (m.spreads && b && !d.entry && g.t > (d.entryT || 0) && w.building(d.x, d.y) !== b && hyp(clamp(d.x, b.x, b.x + b.w) - d.x, clamp(d.y, b.y, b.y + b.h) - d.y) < 9) { const L = openings(b), q = L.length > 1 && chooseWay(b, d, L); if (q) { q.n++; d.entry = { way: q, box: b, path: around(b, d, q.out), t: g.t + 15, in: 0 } as Entry; } else d.entryT = g.t + 4; } return;
    }
    if (d.st !== 'idle' && !(d.st === 'look' && !d.call && !d.march)) return;
    if (m.eats) { let t: Any = null, k = m.eats; beasts.each(d.x, d.y, m.eats, (o, q) => { if (!o.dead && !o.hidden && !o.caged && !(o.z > .5) && o.r > .14 && q < k && w.ray(d.x, d.y, o.x, o.y)) { k = q; t = o; } }); if (t) return take(d, t); if (d.st === 'idle' && !d.fed) for (const o of g.animals) if (o.dead && !(o.eaten > 3) && hyp(o.x - d.x, o.y - d.y) < m.eats * 1.4) { d.st = 'look'; d.tx = o.x + roll(-.7, .7); d.ty = o.y + roll(-.7, .7); d.lookT = 16; d.fed = 1; o.eaten = (o.eaten || 0) + .4; return; } }
    if (m.joins && d.st === 'idle' && d.luck < m.joins) near.each(d.x, d.y, 9, (o) => { if (o === d || o.dead) return; if (o.call && o.call !== d.heardCall && o.call.lv === w.cur && g.t - o.heard < 40) { d.heardCall = o.call; answer(d, o.call); return true; } if (o.st === 'chase' && !o.prey && o.lastX !== undefined && g.t - (o.lastT || 0) < 4) { d.st = 'look'; d.tx = o.lastX; d.ty = o.lastY; d.lookT = 9; d.aware = Math.max(d.aware, .3); return true; } });
  }
  /** the nearest one of another side that it can get at, within r metres */
  function rival(d: Any, r: number): Any { const L: [number, Any][] = [], w = g.world; near.each(d.x, d.y, r, (o, k) => { if (o !== d && !o.dead && feud(d, o)) L.push([k, o]); }); L.sort((a, b) => a[0] - b[0]); for (let i = 0; i < L.length && i < 5; i++) if (w.ray(d.x, d.y, L[i][1].x, L[i][1].y)) return L[i][1]; return null; }
  /** A wall between two that fight: whoever is after an animal, or belongs to the first of two sides, goes around it or in by a door. The others wait a little, or both would walk around the house for ever. After a while they give it up */
  function seek(d: Any) {
    const w = g.world, o = d.prey, goal = d.round?.[0] || o; /* in a crowd nobody stands still, so what counts is how far one got: a window or a door in between is broken */ if (!(d.gotT > g.t)) { if (d.gotT > g.t - .8 && hyp(d.x - d.gotX, d.y - d.gotY) < .45 && !(d.atk > 0) && !w.clearWalk(d.x, d.y, goal.x, goal.y)) g.bash(d, goal); d.gotX = d.x; d.gotY = d.y; d.gotT = g.t + 1.4; }
    if (w.ray(d.x, d.y, o.x, o.y)) { d.blind = 0; d.round = null; return; } if (!d.blind) d.blind = g.t; const t = g.t - d.blind; if (d.clan) { const q = rival(d, 15); if (q) return take(d, q); } if (t > 20) return drop(d);
    if (d.round || t < (d.clan && o.clan && d.clan > o.clan ? 5 : .4)) return; const L: P2[] = [], mine = w.building(d.x, d.y), its = w.building(o.x, o.y); let from: P2 = d; if (mine && mine !== its) { const q = chooseWay(mine, o, openings(mine)); if (q) { L.push(q.into, q.out); from = q.out; } } if (its && its !== mine) { const q = chooseWay(its, from, openings(its)); if (q) L.push(...around(its, from, q.out), q.out, q.into); }
    else if (!its) { const k = hyp(o.x - from.x, o.y - from.y); let b: Any = null; for (let i = 0; i <= k && !b; i += .4) b = w.building(from.x + (o.x - from.x) * i / k, from.y + (o.y - from.y) * i / k); if (b && b !== mine) L.push(...around(b, from, o)); } if (L.length) d.round = L; else d.blind = Math.min(d.blind, g.t - 12);
  }
  function take(d: Any, o: Any) { d.blind = 0; d.round = null; d.prey = o; d.st = 'chase'; d.lastT = g.t; d.call = null; d.entry = null; }
  function drop(d: Any) { d.prey = null; d.st = 'look'; d.tx = d.x; d.ty = d.y; d.lookT = 3; d.aware = Math.min(d.aware, .3); }
  /** the others within r metres come to where the player was seen last */
  function shout(d: Any, r: number) { let n = 0; const x = d.lastX ?? g.player.x, y = d.lastY ?? g.player.y; near.each(d.x, d.y, r, (o) => { if (o === d || o.dead || o.st === 'chase' || o.clan !== d.clan) return; o.st = 'look'; o.call = null; o.tx = x + roll(-2, 2); o.ty = y + roll(-2, 2); o.lookT = 12; o.aware = Math.max(o.aware, .5); n++; }); g.tell('foeCalls', { d, n }); }
  function openings(b: Any): Way[] { let q = ways.get(b.id); if (!q || q.v !== g.world.version) { const w = g.world; ways.set(b.id, (q = { t: 0, v: w.version, L: waysIn(b, (x, y, s) => w.edge(x, y, s), (x, y) => fits(x + .5, y + .5)) })); if (ways.size > 12) ways.delete(ways.keys().next().value!); } if (g.t > q.t) { q.t = g.t + 1; for (const l of q.L) l.n = 0; for (const o of g.foes) if (o.entry && !o.dead && o.entry.box.id === b.id) { const l = q.L.find((z) => z.out.x === o.entry.way.out.x && z.out.y === o.entry.way.out.y && z.into.x === o.entry.way.into.x); if (l) { l.n++; o.entry.way = l; } } } return q.L; }

  // ---------- walking on their own ----------
  /** a step towards a place; pushes at whatever is in the way */
  function to(d: Any, x: number, y: number, sp: number, dt: number, k = 6) { g.go(d, x, y, sp, dt, k); const hit = g.step(d, dt); if (hit && d.moved < sp * dt * .4) { d.stuck += dt; if (d.stuck > .5) g.bash(d, { x, y }); } else d.stuck = Math.max(0, d.stuck - dt); }
  function follow(d: Any, dt: number, v: number): boolean { const q: Call = d.call, w = g.world, k = hyp(q.x - d.x, q.y - d.y); if (q.lv !== w.cur || (d.lookT -= dt) <= 0 || k < 2 + d.luck * 3) { d.heardCall = q; d.call = null; d.lookT = roll(4, 9); d.tx = q.x + roll(-6, 6); d.ty = q.y + roll(-6, 6); return false; } const F = field(q); let x = q.x, y = q.y; if (k > 4 || (d.id + frame) % 8) { const n = F && w.downhill(F, d.x, d.y); if (n) { x = n.x + (d.luck - .5) * .5; y = n.y + (hash(d.id, 9) - .5) * .5; } } to(d, x, y, v * (g.t - q.t < 20 ? 1.9 : 1.45), dt, 5); d.mood = 'walk'; return true; }
  function enter(d: Any, dt: number, v: number): boolean {
    const e: Entry = d.entry, w = g.world, b = w.building(d.x, d.y), done = () => { d.entry = null; d.entryT = g.t + 6; return false; }; if (g.t > e.t || g.player.inside !== e.box.id) return done(); if (b && b.id === e.box.id) { d.pour = g.t + 1.6; return done(); }
    if (!e.in) { const q = e.path[0] || e.way.out; if (hyp(q.x - d.x, q.y - d.y) < .7) { if (e.path.length) e.path.shift(); else e.in = 1; } to(d, q.x + (d.luck - .5) * .4, q.y, v * 1.1, dt); return true; } to(d, e.way.into.x, e.way.into.y, v, dt); return true;
  }
  /** runs from the player, and comes back with whoever heard the call */
  function flee(d: Any, dt: number, v: number) { const p = g.player, w = g.world; if (d.hd === null || (d.hdT -= dt) <= 0) { d.hdT = .4; d.hd = escape(Math.atan2(d.y - p.y, d.x - p.x), d.hd, (a) => w.cast(d.x, d.y, Math.cos(a), Math.sin(a), 12, MOVES)); } g.go(d, d.x + Math.cos(d.hd) * 4, d.y + Math.sin(d.hd) * 4, Math.max(v * 1.35, 2.7), dt, 8); g.step(d, dt); d.run = 1; d.mood = 'bolt'; if (g.t + dt >= d.back) { d.st = 'chase'; d.lastT = g.t; } }
  /** a half circle to the player's back, for the clever ones, while the others come straight on */
  function flank(d: Any, dt: number, v: number, q: number): boolean { const p = g.player, a = Math.atan2(d.y - p.y, d.x - p.x), left = angDiff(a, p.a + Math.PI); if (Math.abs(left) < .55) return false; const turn = Math.min(.75, 4 / q), s = a + clamp(left, -turn, turn), r = Math.max(2.4, q - v * .4), x = p.x + Math.cos(s) * r, y = p.y + Math.sin(s) * r; if ((d.wayT = (d.wayT || 0) - dt) <= 0) { d.wayT = .3; d.wayOk = g.world.clearWalk(d.x, d.y, x, y); } if (!d.wayOk) return false; g.go(d, x, y, v * 1.18, dt, 8); g.step(d, dt); d.mood = 'circle'; return true; }
  /** the next place to look: first on in the direction the player went, then the corners around it that cannot be seen from here */
  function search(d: Any) { const h = d.hunt, w = g.world; h.n++; if (h.n === 1 && hyp(h.vx, h.vy) > .5) { const l = hyp(h.vx, h.vy), r = Math.max(0, w.cast(h.x, h.y, h.vx / l, h.vy / l, 11, MOVES) - 1); h.x += h.vx / l * r; h.y += h.vy / l * r; d.tx = h.x; d.ty = h.y; } else { let bs = -9; for (let i = 0; i < 6; i++) { const a = roll(0, TAU), r = roll(3, 11), x = h.x + Math.cos(a) * r, y = h.y + Math.sin(a) * r; if (!fits(x, y)) continue; const s = (w.ray(d.x, d.y, x, y) ? 0 : 2) - hyp(x - d.x, y - d.y) * .1 + roll(0, 1); if (s > bs) { bs = s; d.tx = x; d.ty = y; } } } d.lookT = hyp(d.tx - d.x, d.ty - d.y) / Math.max(.5, d.spd * .8) + roll(1.5, 3.5); d.mood = 'alert'; }

  // ---------- crowds at doors ----------
  /** everybody who leans on the same door adds to it; a high fence gets climbed over the backs of the others */
  function crowds(dt: number) {
    const w = g.world, at = new Map<string, { e: Any; c: number; L: Any[] }>(); for (const d of g.foes) { if (d.dead || d.st === 'idle') continue; /* held up: in a crowd they jostle, so what counts is that they get nowhere */ const held = d.stuck > .04 || hyp(d.x - d.wasX, d.y - d.wasY) < d.spd * dt * .45; d.wasX = d.x; d.wasY = d.y; if (!held && !(d.leanT > g.t)) continue; const n = d.entry ? (d.entry.in ? d.entry.way.into : d.entry.path[0] || d.entry.way.out) : d.call?.field ? w.downhill(d.call.field, d.x, d.y) || d.call : d.st === 'chase' ? w.downhill(g.flow, d.x, d.y) || g.player : { x: d.tx, y: d.ty }; if (!n) continue; const q = hyp(n.x - d.x, n.y - d.y) || 1, e = g.edgeBetween(d.x, d.y, d.x + (n.x - d.x) / q * .9, d.y + (n.y - d.y) / q * .9); if (!e) continue; const code = w.edge(e.x, e.y, e.d); if (!LEAN.has(code) && !OVER.has(code)) continue; d.leanT = g.t + .5; const k = e.x + ',' + e.y + e.d, z = at.get(k); if (z) z.L.push(d); else at.set(k, { e, c: code, L: [d] }); }
    for (const [k, { e, c: code, L }] of at) {
      const x = e.x + (e.d === 'n' ? .5 : 0), y = e.y + (e.d === 'w' ? .5 : 0); let n = 0; near.each(x, y, 3.2, (o) => { if (!o.dead && o.st !== 'idle') n++; }); if (n < 3) continue;
      if (OVER.has(code)) { if (n < (code === 13 ? 9 : 6) || g.t < (leaning.get(k) || 0)) continue; leaning.set(k, g.t + .7); const d = L[Math.floor(g.random.f() * L.length)], s = e.d === 'n' ? (d.y < y ? 1 : -1) : d.x < x ? 1 : -1, X = e.d === 'n' ? d.x : x + s * .55, Y = e.d === 'n' ? y + s * .55 : d.y; if (!fits(X, Y)) continue; d.x = X; d.y = Y; d.stag = .8; d.stuck = 0; g.tell('hordeOver', { x: X, y: Y, n }); continue; }
      const key = k + w.tag, hp = (g.doorHp[key] ??= DOOR[code]) - press(n) * dt; g.doorHp[key] = hp; if (g.t > (leaning.get(k) || 0)) { leaning.set(k, g.t + clamp(1.4 - n * .08, .35, 1.4)); g.tell('doorStrains', { x, y, n, left: clamp(hp / DOOR[code]), metal: code > 9 }); }
      if (hp <= 0) { w.setEdge(e.x, e.y, e.d, code === 8 ? 3 : 0); g.tell('doorBursts', { x, y, n }); near.each(x, y, 9, (o, q) => { if (o.dead || o.st === 'idle') return; o.pour = g.t + 3.5; o.stuck = 0; if (o.entry && o.st === 'chase') o.entry = null, o.entryT = g.t + 5; if (q < 1.6) { o.vx += (x - o.x) * 4; o.vy += (y - o.y) * 4; if (g.random.ch(.3)) o.stag = .5; } }); }
    }
    if (leaning.size > 60) for (const [k, t] of leaning) if (t < g.t - 5) leaning.delete(k);
  }

  // ---------- one foe, every frame ----------
  function foe(d: Any, dt: number, v: number, tgt: Any): Any {
    const m: Cunning = d.wit || meet(d), p = g.player; if (d.prey && !d.prey.dead && d.st !== 'chase') { d.st = 'chase'; d.lastT = g.t; } // whoever is after somebody does not mind losing the player
    if (g.t >= d.nextT) { d.nextT = g.t + .3 + d.luck * .15; think(d, m); }
    d.spd = d.pour > g.t ? d.pace * 1.55 : d.pace; if (d.pour > g.t) v *= 1.4; d.mood = '';
    if (d.was === 'chase' && d.st === 'look' && !d.prey && m.remembers && d.lastX !== undefined && tgt === p) d.hunt = { x: d.lastX, y: d.lastY, vx: d.lvx || 0, vy: d.lvy || 0, n: 0, until: g.t + m.remembers }; d.was = d.st;
    if (d.st === 'chase') {
      d.hunt = null; d.call = null; if (d.prey) { if (d.prey.dead) { drop(d); return; } d.mood = 'hunt'; const R = d.round; if (R && !d.hold && !(d.atk > 0)) { if (hyp(R[0].x - d.x, R[0].y - d.y) < .6) R.shift(); if (R.length) { to(d, R[0].x, R[0].y, v * 1.15, dt); return true; } d.round = null; } return tgt !== p && hyp(tgt.x - d.x, tgt.y - d.y) < 2 ? undefined : d.prey; } d.mood = 'hunt'; if (d.hold || d.atk > 0 || d.scr || tgt !== p) return;
      if (d.back > g.t) { flee(d, dt, v); return true; } if (d.entry) return enter(d, dt, v) || undefined; const q = hyp(p.x - d.x, p.y - d.y); if (m.flanks && d.luck < m.flanks && d.los && q > 2.6 && q < 17 && !p.inside && !p.vehicle && flank(d, dt, v, q)) return true; return;
    }
    d.entry = null; if (d.st === 'look') { if (!d.call && m.follows && !d.march) for (const q of calls) if (g.t - q.t < .6 && q !== d.heardCall && hyp(d.tx - q.x, d.ty - q.y) < 6) { answer(d, q); break; } if (d.call) return follow(d, dt, v) || undefined; if (d.hunt) { d.mood = 'alert'; if (g.t > d.hunt.until) { d.hunt = null; } else if (d.lookT < 1 || hyp(d.tx - d.x, d.ty - d.y) < 1) search(d); } }
  }
  return {
    foe, hear, get calls() { return calls; }, openings,
    init(host: Host) { g = host; calls = []; fieldT = pushT = 0; ways.clear(); leaning.clear(); },
    update(dt: number) { frame++; if (calls.length) calls = calls.filter((q) => g.t - q.t < 60); if ((pushT += dt) > .2) { crowds(pushT); pushT = 0; } },
  };
}
