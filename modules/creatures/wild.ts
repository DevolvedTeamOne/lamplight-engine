// Animals: herds that listen and bolt together, packs that stalk and close a ring, homes, hunger, day and night. A band thinks a few times a second, its members only walk.
import { ANIMALS, FAUNA } from '../../game/data';
import { cry, go, mkAnimal, regionAt } from '../../src/actors';
import { foeP, hitPerson, startle } from '../../src/humans';
import type { Game } from '../../src/api';
import { T, TEX } from '../../src/tex';
import { type Rng, TAU, angDiff, clamp, damp, hyp } from '../../src/util';
import { type Box, type Near, type P2, ahead, around, escape, lairAt, ringSpot, shows, wakeful } from './rules';
import type { Content, Mood, Nature } from './types';

type Any = any;
interface Hunt { prey: Any; band: Band | null; phase: 'stalk' | 'rush' | 'ring'; t0: number; from: number; r: number; angry: boolean; seen: number; warned?: number }
/** Let loose on people: it goes for one after the other, those of the camp first. `at` keeps it to the place where bait lies. Until `thanks` it leaves the player and theirs alone */
interface Rage { until: number; thanks: number; by: 'player' | null; kills: number; idle: number; at: { x: number; y: number; r: number } | null }
export interface Band {
  id: number; kind: string; n: Nature; list: Any[]; /** the middle of the group */ x: number; y: number; hx: number; hy: number; key: string; lair: string | null; mood: Mood; gx: number; gy: number; until: number; next: number; last: number;
  hunger: number; thirst: number; /** 0 calm, above 0.35 all heads up, 1 they run */ fear: number; /** 0 to 1: what a hunter still dares */ nerve: number; watch: P2 | null; from: Any; hd: number | null; ran: number; shun: { x: number; y: number; t: number } | null; hunt: Hunt | null; tired: number; food: Any; size: number; sent: number; /** the only kind it goes for now, or null */ after: string | null; pass: P2 | null; rage: Rage | null; /** meat it has smelled */ bait: Any; /** they run this way for a while, whatever stands there */ push: { a: number; t: number } | null;
}
const out = { run: 0, graze: 0 }, MOVES = [0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1]; // the walls that stop feet

export function wild(c: Content, foes: Near<Any>, R: Rng) {
  let g: Any, bands: Band[] = [], ids = 1, joinT = 0, lairT = 0, pass = 0, saved: Record<string, [number, number]> = {}, live = new Map<string, Band>();
  const kind = (k: string) => (ANIMALS as Any)[k], roll = (a: number, b: number) => R.r(a, b), say = (a: Any, vol = 1, pitch = 1) => g.sound.play(cry(a.kind), { x: a.x, y: a.y, vol, pitch });
  const ground = (x: number, y: number) => { const w = g.world, k = w.idx(Math.floor(x), Math.floor(y)); return k >= 0 && !w.solidTile(k) && !(w.fl[k] & 1); }, soft = (x: number, y: number) => /grass|leaf|dirt|mud|moss|soil|field|crop/.test(TEX[g.world.material(x, y)] || '');

  /** a place next to this one, and not behind a fence */ const beside = (x: number, y: number) => { const z = g.world.slide(x + roll(-3, 3), y + roll(-3, 3), .4); return g.world.clearWalk(x, y, z.x, z.y) ? z : { x, y }; };

  // ---------- who belongs together ----------
  function fresh(k: string, x: number, y: number, key: string): Band { const n = c.animals[k]; const b: Band = { id: ids++, kind: k, n, list: [], x, y, hx: x, hy: y, key, lair: null, mood: 'graze', gx: x, gy: y, until: 0, next: 0, last: g.t, hunger: roll(.1, .6), thirst: roll(0, .5), fear: 0, nerve: n.brave ?? .5, watch: null, from: null, hd: null, ran: 0, shun: null, hunt: null, tired: 0, food: null, size: 0, sent: 0, after: null, pass: null, rage: null, bait: null, push: null }; bands.push(b); return b; }
  function enter(a: Any, b: Band) { a.wit = b; a.slot = b.list.length; a.hp0 = a.hp; b.list.push(a); b.size = Math.max(b.size, b.list.length); }
  /** finds a band for everybody new, and forgets who is gone */
  function gather() {
    pass++; for (const a of g.animals) { if (a.dead || a.gone) continue; if (a.ally || a.camp || a.tame || a.caged) { a.wit = null; continue; } if (!c.animals[a.kind]) continue; a.wn = pass; if (a.wit) continue; const key = a.kind + ':' + Math.round(a.hx) + ':' + Math.round(a.hy), most = c.animals[a.kind].herd?.[1] || 1; enter(a, bands.find((b) => b.key === key) || (most > 1 && bands.find((b) => b.kind === a.kind && b.list.length < most && !b.hunt && hyp(b.x - a.x, b.y - a.y) < 13)) || fresh(a.kind, a.x, a.y, key)); }
    for (const b of bands) { const died = b.list.filter((a) => a.dead).length; if (died) { b.nerve -= .35 * died; if (b.lair) { const l = lairOf.get(b.lair); if (l) saved[b.lair] = [Math.max(0, (saved[b.lair]?.[0] ?? l.n) - died), g.day]; } } if (died || b.list.some((a) => a.wn !== pass)) { b.list = b.list.filter((a) => !a.dead && a.wn === pass); b.list.forEach((a, i) => (a.slot = i)); } }
    bands = bands.filter((b) => { if (b.list.length) return true; if (b.lair) live.delete(b.lair); return false; });
  }

  // ---------- homes ----------
  const lairOf = new Map<string, { n: number }>();
  function homes() {
    const p = g.player, w = g.world; if (w.level || g.flags.noWild || g.animals.reduce((n: number, a: Any) => n + (a.wit?.lair && !a.dead ? 1 : 0), 0) >= (c.most ?? 34)) return; const i1 = Math.floor((p.x + 90) / 80), j1 = Math.floor((p.y + 90) / 80), h = g.home();
    for (let j = Math.floor((p.y - 90) / 80); j <= j1; j++) for (let i = Math.floor((p.x - 90) / 80); i <= i1; i++) {
      const key = i + ',' + j; if (live.has(key)) continue; const x = i * 80 + 40, y = j * 80 + 40, town = w.buildings.size > 14, reg = regionAt(g, x, y), F = [...(FAUNA[reg] || FAUNA.default || []), ...((town && FAUNA.town) || [])] as [string, number][], l = lairAt(i, j, 911, c.homes ?? .6, F, c.animals); if (!l) continue;
      const at = l.tries.find((q) => ground(q.x, q.y) && soft(q.x, q.y) && w.shore(q.x, q.y) === 0); if (!at) continue; const s = saved[key]; let n = l.n; if (s) { n = Math.min(l.n, s[0] + Math.floor((g.day - s[1]) / 2)); if (n <= 0) continue; }
      if (c.animals[l.kind].hunts?.player && hyp(at.x - h.x, at.y - h.y) < 60) continue; const up = wakeful(c.animals[l.kind].awake, g.hour); let q = at; if (up > .4) for (let k = 0; k < 6; k++) { const a = roll(0, TAU), r = roll(6, (c.animals[l.kind].range ?? 45) * .7), t = { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r }; if (ground(t.x, t.y)) { q = t; break; } }
      const d = hyp(q.x - p.x, q.y - p.y); if (d > 82 || d < (g.started ? 32 : 18) || d < 46 && w.ray(p.x, p.y, q.x, q.y)) continue; const b = fresh(l.kind, at.x, at.y, 'lair:' + key); b.lair = key; b.gx = q.x; b.gy = q.y; live.set(key, b); lairOf.set(key, l); for (let k = 0; k < n; k++) { const z = beside(q.x, q.y), a = mkAnimal(g, l.kind, z.x, z.y, { hx: at.x, hy: at.y }); enter(a, b); } return;
    }
  }

  // ---------- fear ----------
  function closest(b: Band, x: number, y: number) { let m = b.list[0], d = 1e9; for (let i = 0; i < b.list.length && i < 10; i++) { const a = b.list[i], k = hyp(a.x - x, a.y - y); if (k < d) { d = k; m = a; } } return { a: m, d }; }
  /** a whole band runs, and the bands around it prick up their ears */
  function frighten(b: Band, x: number, y: number, who: Any = null) {
    if (b.mood === 'bolt' && g.t < b.until - 2) { b.from = who || { x, y }; return; } const was = b.mood; b.mood = 'bolt'; b.fear = 1; b.from = who || { x, y }; b.until = g.t + roll(4, 6.5); b.hunt = null; b.food = null; b.pass = null; if (was !== 'bolt') { b.ran = g.t; b.hd = null; b.shun = { x: b.x, y: b.y, t: g.t + 240 }; const a = closest(b, x, y).a; if (a) { say(a, 1.2); g.bus.emit('flush', { a }); } g.bus.emit('herdBolts', { kind: b.kind, n: b.list.length, x: b.x, y: b.y }); if (g.rule('animalsWarn')) g.ui.toast?.('Something spooked the ' + b.kind); for (const o of bands) if (o !== b && o.n.bolt && o.mood !== 'bolt' && hyp(o.x - b.x, o.y - b.y) < 20) { o.fear = Math.min(.95, o.fear + .45); o.watch = { x, y }; } }
    if (kind(b.kind).fly) for (const q of b.list) { q.flee = roll(3, 4); q.fx = x; q.fy = y; } steer(b);
  }
  function steer(b: Band) { if (b.push && b.list.some((a) => a.exit)) { /* the last ones are still in the gate: nobody slows down for that */ b.push.t = g.t + 5; b.until = g.t + 8; b.ran = Math.max(b.ran, g.t - 1); } const w = g.world, f = b.from, away = b.push && g.t < b.push.t ? b.push.a : Math.atan2(b.y - f.y, b.x - f.x), m = closest(b, b.x, b.y).a; if (m) b.hd = escape(away, b.hd, (a) => w.cast(m.x, m.y, Math.cos(a), Math.sin(a), 12, MOVES)); }
  /** what worries them now. True when they ran */
  function sense(b: Band, el: number): boolean {
    const p = g.player, w = g.world, n = b.n, asleep = b.mood === 'rest', reach = hyp(b.list[0].x - b.x, b.list[0].y - b.y) + 3; let worry = 0;
    const test = (o: Any, f: number): boolean => { const ears = n.ears * f, bolt = n.bolt * f; if (hyp(o.x - b.x, o.y - b.y) > ears + reach + 4) return false; const { a, d } = closest(b, o.x, o.y); if (d > ears || !w.ray(a.x, a.y, o.x, o.y)) return false; b.watch = { x: o.x, y: o.y }; if (d < bolt) { if (n.stand && d < n.stand) { const s = b.list.reduce((q, z) => (z.hp / z.hpMax * (z.r + z.id % 3 * .1) > q.hp / q.hpMax * (q.r + q.id % 3 * .1) ? z : q)); if (!(s.standT > g.t) && s.hp > s.hpMax * .4) { s.standT = g.t + 9; s.duel = o; s.duelT = g.t + 2.6; say(s, 1.3, .9); } } if (!n.stand || d > n.stand || b.list.length > 1) { frighten(b, o.x, o.y, o); return true; } } worry = Math.max(worry, .22 + .8 * (1 - (d - bolt) / Math.max(1, ears - bolt))); return false; };
    if (!p.down && !g.flags.safe && !(p.unseen > 0) && !b.sent && (n.bolt || !p.vehicle) && test(p, shows({ crouch: p.crouch, run: p.run > .5, still: p.still > 1.5, car: !!p.vehicle, night: g.night, asleep, calm: g.stat('calm') / 100 }))) return true;
    if (n.bolt) { let ran = false; foes.each(b.x, b.y, n.ears * .6 + reach, (o) => (ran = !o.dead && test(o, asleep ? .4 : .55))); if (ran) return true; for (const o of bands) if (o !== b && o.n.hunts?.[b.kind] && o.list.length) { const l = closest(o, b.x, b.y).a; if (test(l, o.hunt?.phase === 'rush' ? 1.2 : o.mood === 'stalk' ? .3 : o.mood === 'rest' || o.mood === 'feed' ? .4 : .75)) return true; } for (const o of g.people) if (!o.dead && !o.riding && o.lv === p.lv && test(o, .4)) return true; }
    b.fear = clamp(b.fear + (worry ? worry * el * (n.bolt ? .55 : .2) : -el * .09)); if (b.fear >= 1 && n.bolt && b.watch) { frighten(b, b.watch.x, b.watch.y); return true; } return false;
  }
  /** a noise, from the bus */
  function hear(e: { x: number; y: number; r: number; src?: string; seems?(x: number, y: number): number }) { if (!g) return; for (const b of bands) { const d = e.seems?.(b.x, b.y) ?? hyp(b.x - e.x, b.y - e.y); if (d > e.r * 1.3 + 4 || !b.list.length) continue; const near = 1 - d / (e.r * 1.3 + 4), loud = e.r > 24; if (!b.n.bolt || b.hunt) { if (loud) b.nerve -= .22 * near * (1.3 - (b.n.brave ?? .5)); continue; } b.watch = { x: e.x, y: e.y }; if (loud && near > .3 || near > .6 && e.r > 7) { /* a bang behind a herd drives it straight ahead, through whoever stands there */ if (loud && b.n.tramples) b.push = { a: Math.atan2(b.y - e.y, b.x - e.x), t: g.t + 4 }; frighten(b, e.x, e.y); } else b.fear = Math.min(.98, b.fear + near * (loud ? 1 : .5)); } }

  // ---------- wants ----------
  function place(b: Band, x: number, y: number, r0: number, r1: number): P2 | null { let best: P2 | null = null, bs = -1e9; for (let i = 0; i < 9; i++) { const a = roll(0, TAU), r = roll(r0, r1), q = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }; if (!ground(q.x, q.y)) continue; const s = (soft(q.x, q.y) ? 3 : 0) - hyp(q.x - b.x, q.y - b.y) * .02 - (b.shun && g.t < b.shun.t && hyp(q.x - b.shun.x, q.y - b.shun.y) < 24 ? 5 : 0) - (hyp(q.x - g.player.x, q.y - g.player.y) < b.n.ears && b.n.bolt ? 3 : 0) + roll(0, 1.5); if (s > bs) { bs = s; best = q; } } return best; }
  function water(b: Band): P2 | null { const w = g.world; for (let r = 5; r < 60; r += 6) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + r, x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r; if (w.idx(Math.floor(x), Math.floor(y)) >= 0 && w.material(x, y) === T.water && !w.indoor(x, y)) for (let q = r; q > r - 9; q -= .7) { const X = b.x + Math.cos(a) * q, Y = b.y + Math.sin(a) * q; if (ground(X, Y)) return { x: X, y: Y }; } } return null; }
  const set = (b: Band, mood: Mood, at: P2 | null, secs: number) => { b.mood = mood; if (at) { b.gx = at.x; b.gy = at.y; } b.until = g.t + secs; for (const a of b.list) a.tT = 0; };
  function choose(b: Band) {
    if (!b.sent && !b.pass) for (const a of b.list) if (a.lent) a.keep = a.lent = false;
    const n = b.n, up = wakeful(n.awake, g.hour), home = { x: b.hx, y: b.hy }; b.food = null; if (b.pass) { if (hyp(b.pass.x - b.x, b.pass.y - b.y) < 8) b.pass = null; else return set(b, 'walk', b.pass, 60); }
    if (n.hunts && g.t > b.tired && (up > .3 || b.sent)) { const h = quarry(b); if (h) return start(b, h.prey, h.band); }
    if (up < .25 && !b.sent) return hyp(b.hx - b.x, b.hy - b.y) < 7 ? set(b, 'rest', home, roll(30, 60)) : set(b, 'walk', home, 50);
    if (n.carrion && b.hunger > .25) { let d = 48, f: Any = null; for (const o of [...g.animals, ...g.bodies]) if (o.dead && !(o.eaten > 2) && o.kind !== b.kind) { const k = hyp(o.x - b.x, o.y - b.y); if (k < d) { d = k; f = o; } } if (f && !(hyp(f.x - g.player.x, f.y - g.player.y) < n.bolt * 1.3)) { b.food = f; return set(b, 'feed', f, 40); } }
    if (b.thirst > .7) { b.thirst = .3; const q = water(b); if (q) { b.thirst = .69; return set(b, 'drink', q, 45); } }
    const far = hyp(b.hx - b.x, b.hy - b.y) > (n.range ?? 45), q = far ? home : place(b, b.hx, b.hy, 4, n.range ?? 45); if (!q || R.ch(.35) && !far) return set(b, 'graze', { x: b.x, y: b.y }, roll(14, 34)); set(b, 'walk', q, 45);
  }

  // ---------- hunting ----------
  const open = (o: Any) => o && !o.dead && !o.gone && !(o === g.player && (o.down || o.vehicle || g.flags.safe || g.peaceful));
  function quarry(b: Band): { prey: Any; band: Band | null } | null {
    const H = b.n.hunts!, sight = b.n.ears * 1.9, hungry = b.hunger > .38 || b.sent > 0; let s = 0, r: { prey: Any; band: Band | null } | null = null; const p = g.player, put = (prey: Any, band: Band | null, w: number) => { if (w > s && (!b.after || b.after === (prey === p ? 'player' : prey.kind))) { s = w; r = { prey, band }; } };
    if (H.player && open(p) && !(p.unseen > 0) && !g.rule('noPredators') && g.stat('calm') < 84 && (b.sent || hungry && (b.n.style === 'pack' ? b.list.length > 1 || g.night > .5 : true)) && !(p.inside && !b.sent)) { const d = hyp(p.x - b.x, p.y - b.y); if (d < (b.sent ? 90 : sight * (p.crouch ? .6 : 1) * (1 - clamp(g.stat('calm') / 100, 0, .85))) || b.n.tracks && d < 60 && g.ground?.scent(b.x, b.y) > .3) put(p, null, H.player * (b.sent ? 50 : 1) * (1 + g.night * .6) / (12 + d)); }
    if (hungry) for (const o of bands) if (o !== b && H[o.kind] && o.list.length) { const d = hyp(o.x - b.x, o.y - b.y); if (d < sight) put(o.list[0], o, H[o.kind] / (12 + d)); }
    if (H.people) for (const o of g.people) if (o.fi && !o.dead && !o.yield && o.m !== 'down' && !c.spare?.(o)) { const d = hyp(o.x - b.x, o.y - b.y); if (d < b.n.ears && hungry) put(o, null, H.people / (12 + d)); }
    if (H.foes) foes.each(b.x, b.y, 7, (o, d) => { if (!o.dead) put(o, null, H.foes * 4 / (4 + d)); }); return r;
  }
  function start(b: Band, prey: Any, band: Band | null, angry = false) { const near = hyp(prey.x - b.x, prey.y - b.y) < 9, r = band ? Math.max(5, band.n.bolt * .62) : prey === g.player ? 12 : 5; b.nerve = Math.min(1, Math.max(b.nerve, .1) + .3 * (b.n.brave ?? .5)); b.hunt = { prey, band, phase: angry || near && !band || b.n.style === 'charge' && !band ? prey === g.player || prey.pid ? 'ring' : 'rush' : 'stalk', t0: g.t, from: Math.atan2(b.y - prey.y, b.x - prey.x), r, angry, seen: g.t }; b.food = null; set(b, 'stalk', null, 60); }
  function rest(b: Band, secs: number) { b.hunt = null; b.sent = 0; b.after = null; b.tired = g.t + secs; for (const a of b.list) a.back = 0; set(b, 'walk', { x: b.hx, y: b.hy }, 30); }
  function rout(b: Band, x: number, y: number) { const q = b.list[0]; b.tired = g.t + 90; b.nerve = .15; b.hunt = null; b.sent = 0; if (q) say(q, 1, 1.25); b.mood = 'bolt'; b.fear = 1; b.from = { x, y }; b.ran = g.t; b.until = g.t + 7; b.hd = null; steer(b); g.bus.emit('packBreaks', { kind: b.kind, n: b.list.length, x: b.x, y: b.y }); }
  function pursue(b: Band, el: number) {
    const h = b.hunt!, p = g.player, w = g.world, A = kind(b.kind); if (h.prey.dead) { b.nerve = Math.min(1, b.nerve + .3); if (h.prey.affix) return rest(b, 4); if (h.prey === b.bait) b.bait = null; b.food = h.prey; b.hunt = null; b.sent = 0; b.after = null; g.bus.emit('hunted', { by: b.kind, prey: h.prey.kind || h.prey.pid, x: h.prey.x, y: h.prey.y }); return set(b, 'feed', h.prey, 34); }
    if (h.band && !h.band.list.length || !open(h.prey)) return rest(b, 20); const d = hyp(h.prey.x - b.x, h.prey.y - b.y), n = b.list.length, T0 = g.t - h.t0; for (const f of g.fx.fires) if (hyp(f.x - h.prey.x, f.y - h.prey.y) < 5) b.nerve -= el * .05; if (b.nerve <= 0 && !A.big) return rout(b, h.prey.x, h.prey.y); if (d > 60) return rest(b, 30);
    if (h.phase === 'stalk') {
      b.mood = 'stalk'; if (h.band) { let q = h.band.list[0], s = -1e9; for (const a of h.band.list) { const k = hyp(a.x - h.band.x, a.y - h.band.y) - a.hp / a.hpMax * 5; if (k > s) { s = k; q = a; } } h.prey = q; } /* the one that stands apart, or limps */ const C = h.band ? { x: h.band.x, y: h.band.y } : h.prey; let set_ = 0; b.list.forEach((a, i) => { let q = ringSpot(C, h.from, i, n, h.r); if (!ground(q.x, q.y)) q = ringSpot(C, h.from, i, n, h.r * .7); a.tx = q.x; a.ty = q.y; if (hyp(a.x - q.x, a.y - q.y) < 3.2) set_++; });
      const seen = h.band ? h.band.mood === 'bolt' || h.band.fear > .8 : h.prey === p && b.list.some((a) => hyp(a.x - p.x, a.y - p.y) < 7); if (seen || set_ >= Math.ceil(n * .7) || T0 > 24) { h.phase = h.band || h.prey.affix ? 'rush' : 'ring'; h.t0 = g.t; if (h.prey === p) { say(b.list[0], 1.4); g.bus.emit('predator', { a: b.list[0], n }); } else say(b.list[0], .8); } return;
    }
    b.mood = h.phase === 'ring' ? 'circle' : 'hunt'; if (h.phase === 'rush') { if (h.band && T0 > 3 && b.list.every((a) => hyp(a.x - h.prey.x, a.y - h.prey.y) > 11)) { let q: Any = null, k = 9; for (const o of h.band.list) for (const a of b.list) { const z = hyp(o.x - a.x, o.y - a.y); if (z < k) { k = z; q = o; } } if (q) h.prey = q; } if (T0 > 18) rest(b, 45); return; }
    // the ring around somebody who can hit back: most of them circle, a few at a time go in, from behind if they can
    const t = h.prey, sees = b.list.some((a, i) => i < 4 && w.ray(a.x, a.y, t.x, t.y)); if (sees) h.seen = g.t; else if (g.t - h.seen > 14 && !(b.n.tracks && t === p && g.ground?.scent(b.x, b.y) > .05)) return rest(b, 60); if (T0 > 70 && !h.angry) return rest(b, 60); if (b.n.style === 'charge') { b.mood = 'warn'; if (h.warned === undefined) { h.warned = g.t + (h.angry ? 0 : 1.5); say(b.list[0], 1.4); if (t === p || !b.rage) g.bus.emit('predator', { a: b.list[0], n }); } else if (g.t > h.warned) { for (const a of b.list) { a.mad = 7; a.tgt = t; } if (d > 26) rest(b, 40); } return; }
    const fire = g.fx.fires.some((f: Any) => hyp(f.x - t.x, f.y - t.y) < 4.5) || !!(t === p && g.campNear(5)); let most = fire ? 0 : Math.max(1, Math.min(n, Math.round(n * (.25 + .4 * b.nerve + (t === p && p.hp < p.hpMax * .4 ? .3 : 0))))), inn = b.list.filter((a) => a.inT > g.t).length; if (b.rage && !fire) most = n; if (inn < most) { let q: Any = null, s = -1e9; for (const a of b.list) { if (a.inT > g.t || a.back > g.t || a.hp < a.hpMax * .3) continue; const k = Math.abs(angDiff(t.a || 0, Math.atan2(a.y - t.y, a.x - t.x))) - hyp(a.x - t.x, a.y - t.y) * .12 + roll(0, .5); if (k > s) { s = k; q = a; } } if (q) q.inT = g.t + 3.2; } h.r = fire ? 8.5 : 5.2;
  }

  // ---------- let loose on people ----------
  const theirs = (o: Any) => o.fi && !c.spare?.(o) && !o.dead && !o.yield && o.m !== 'down' && o.side !== 'player' && !o.riding && o.lv === g.player.lv && !(o.m === 'run' && o.quit) /* who has had enough may go */, near2 = (o: Any, q: { x: number; y: number; r: number }) => hyp(o.x - q.x, o.y - q.y) < q.r;
  /** who is next: the nearest, rather somebody in sight, and the player once the thanks are over */
  function victim(b: Band): Any {
    const R0 = b.rage!, w = g.world, m = closest(b, b.x, b.y).a, p = g.player; let r: Any = null, s = 1e9; const put = (o: Any, k: number) => { if (R0.at && !near2(o, R0.at)) return; const d = hyp(o.x - m.x, o.y - m.y), v = d * k * (w.ray(m.x, m.y, o.x, o.y) ? 1 : 1.7); if (d < 48 && v < s) { s = v; r = o; } };
    for (const o of g.people) if (theirs(o)) put(o, o.sus >= 1 || o.m === 'fight' ? .85 : 1); foes.each(m.x, m.y, 12, (o) => { if (!o.dead && !o.caged && (!R0.by || !(o.freed > g.t))) put(o, 1.3); }); if (g.t > R0.thanks && open(p) && !(p.unseen > 0) && !g.rule('noPredators') && w.ray(m.x, m.y, p.x, p.y)) { const d = hyp(p.x - m.x, p.y - m.y); if (d < (p.crouch ? 7 : 16) || R0.at) put(p, 1.1); } return r;
  }
  /** true while there is somebody left to go for */
  function rampage(b: Band, el: number): boolean {
    const q = b.rage!, h = b.hunt; if (g.t > q.until) { calm(b); return false; } b.nerve = Math.max(b.nerve, .5); if (h && h.prey.dead) { q.kills++; b.hunt = null; } else if (h && (!open(h.prey) || h.prey.yield || h.prey.m === 'down' || !h.angry || q.at && !near2(h.prey, { ...q.at, r: q.at.r + 8 }))) b.hunt = null;
    if (!b.hunt) { const o = victim(b); if (o) { q.idle = 0; b.food = null; start(b, o, null, true); /* a pack that is free circles nobody */ if (b.n.style !== 'charge' && o !== g.player) b.hunt!.phase = 'rush'; if (!R.ch(.4)) say(b.list[0], 1.3, .9); } else if (q.at) return false; else if ((q.idle += el) > 5) { calm(b); return false; } else { b.mood = 'alert'; return true; } }
    for (const a of b.list) { a.rage = true; startle(g, a, 6); } pursue(b, el); return !!b.hunt || !!b.rage && !b.rage.at && b.mood !== 'bolt';
  }
  function calm(b: Band) { const q = b.rage; b.rage = null; for (const a of b.list) { a.rage = false; if (a.tgt !== g.player) a.mad = 0; } if (!q) return; if (!q.at) { g.bus.emit('rampageOver', { kind: b.kind, n: b.list.length, kills: q.kills, by: q.by, x: b.x, y: b.y }); b.hunger = .1; rest(b, 60); } else b.hunt = null; }
  /** on the way to bait, and what happens there. False: it does as it always does */
  function smell(b: Band): boolean {
    const f = b.bait; if (g.t > f.until || f.eaten > 2) { b.bait = null; if (b.rage) calm(b); if (!b.hunt) choose(b); return false; } if (b.hunt || b.mood === 'bolt') return false; const d = hyp(f.x - b.x, f.y - b.y); b.fear = 0;
    if (d > 13) { if (b.mood !== 'walk' || b.gx !== f.x) set(b, 'walk', f, 60); return true; } if (!b.rage) b.rage = { until: f.until, thanks: 0, by: f.by, kills: 0, idle: 0, at: { x: f.x, y: f.y, r: 11 } }; if (b.mood !== 'feed') { b.food = f; set(b, 'feed', f, 40); } return false;
  }
  /** a herd at full speed: whoever stands in the way goes down */
  function trample(a: Any, dmg: number) {
    const sp = hyp(a.vx, a.vy); if (sp < 2.4) return; const ux = a.vx / sp, uy = a.vy / sp, hit = (o: Any) => !o.dead && !(o.trod > g.t) && (o.x - a.x) * ux + (o.y - a.y) * uy > -.1 && hyp(o.x - a.x, o.y - a.y) < a.r + (o.r || .3) + .35, down = (o: Any) => { o.trod = g.t + .9; g.fx.burst('dust', o.x, o.y, .3, 8); g.bus.emit('trampled', { who: o, kind: a.kind, x: o.x, y: o.y }); }, how = { kind: 'animal', from: a, knock: 7, stagger: 1.6 };
    foes.each(a.x, a.y, a.r + 1.2, (o) => { if (hit(o)) { down(o); g.hurt(o, dmg * 1.6, how); } }); for (const o of g.people) if (o.fi && !o.riding && o.lv === a.lv && !c.spare?.(o) && hit(o)) { down(o); hitPerson(g, o, dmg, how); } const p = g.player; if (!p.vehicle && !p.down && p.lv === a.lv && hit(p)) { down(p); g.hurtPlayer(dmg * .6, a); }
  }

  // ---------- a band thinks ----------
  function think(b: Band) {
    const el = Math.min(1, g.t - b.last), n = b.n, H = g.hourRate || 1 / 75; b.last = g.t; let x = 0, y = 0; for (const a of b.list) { x += a.x; y += a.y; } b.x = x / b.list.length; b.y = y / b.list.length; b.hunger = clamp(b.hunger + el * H / (n.hungry ?? 10)); b.thirst = clamp(b.thirst + el * H / 9); if (b.nerve < (n.brave ?? .5)) b.nerve += el * .012; if (b.watch && b.fear < .05) b.watch = null;
    for (const a of b.list) { let sx = 0, sy = 0; for (const o of b.list) if (o !== a) { const dx = a.x - o.x, dy = a.y - o.y, q = hyp(dx, dy), m = (a.r + o.r) * 2.1 + .3; if (q < m && q > .01) { sx += dx / q * (m - q); sy += dy / q * (m - q); } } a.sx = sx; a.sy = sy; if (a.hp < a.hp0 - .5) { const by = a.tgt || a.duel || g.player, mine = g.t - (a.madT || -9) > 1; a.hp0 = a.hp; if (b.rage && a.tgt === g.player && b.hunt?.prey !== g.player) { /* so much for thanks */ b.rage.thanks = 0; b.hunt = null; a.mad = 0; start(b, g.player, null, true); } else if (n.hunts && mine) { b.nerve -= .14; if (by && !by.dead && !b.hunt?.angry && (kind(b.kind).dmg || 0) > 0) start(b, by, by.kind ? by.wit : null, true); } else if (n.bolt) frighten(b, by?.x ?? a.x - 1, by?.y ?? a.y, by); } else a.hp0 = a.hp; }
    if (b.rage && rampage(b, el)) return; if (b.bait && smell(b)) return;
    if (b.hunt) { pursue(b, el); if (b.hunt || (b.mood as Mood) === 'bolt') return; } if (b.mood === 'bolt') { const f = b.from, d = hyp(b.x - f.x, b.y - f.y); if (g.t > b.until && (d > n.ears * 1.25 || g.t - b.ran > 13)) { b.mood = 'alert'; b.fear = .75; b.watch = { x: f.x, y: f.y }; b.until = g.t + roll(3, 6); b.hx += (b.x - b.hx) * (b.lair ? 0 : .5); b.hy += (b.y - b.hy) * (b.lair ? 0 : .5); } else steer(b); return; }
    if (sense(b, el)) return; if (b.sent && n.hunts) { const h = quarry(b); if (h) return start(b, h.prey, h.band); }
    if (b.fear > .38 && b.mood !== 'alert' && n.bolt) { b.mood = 'alert'; b.until = g.t + roll(2.5, 5); if (b.list.length > 1 && R.ch(.4)) say(b.list[0], .5); return; }
    if (b.mood === 'alert') { if (g.t > b.until && b.fear < .4) { /* still uneasy: rather somewhere else */ const q = b.watch, a = q ? Math.atan2(b.y - q.y, b.x - q.x) : roll(0, TAU), to = place(b, b.x + Math.cos(a) * 18, b.y + Math.sin(a) * 18, 0, 8); set(b, 'walk', to, 20); } return; }
    if (n.hunts && b.mood !== 'feed' && g.t > b.tired && (b.hunger > .38 || n.hunts.foes) && wakeful(n.awake, g.hour) > .3) { const h = quarry(b); if (h) return start(b, h.prey, h.band); }
    if (b.mood === 'feed') { const f = b.food; if (!f || g.t > b.until || f.eaten > 2 && b.hunger < .1) { b.food = null; return choose(b); } if (hyp(f.x - b.x, f.y - b.y) < 3) { b.hunger = clamp(b.hunger - el * .035); f.eaten = (f.eaten || 0) + el * .02 * b.list.length; if (R.ch(.12)) g.fx.burst('ichor', f.x, f.y, .3, 2); } return; }
    const at = hyp(b.gx - b.x, b.gy - b.y) < 3.5 + b.list.length * .3; if (b.mood === 'drink' && at) { b.thirst = clamp(b.thirst - el * .06); if (b.thirst < .05) choose(b); return; } if (b.mood === 'walk' && at) { if (!b.pass) { const night = wakeful(n.awake, g.hour) < .25 && hyp(b.hx - b.x, b.hy - b.y) < 8; return set(b, night ? 'rest' : 'graze', null, roll(18, 45)); } }
    if (b.mood === 'rest' && wakeful(n.awake, g.hour) > .35 || g.t > b.until) choose(b);
  }

  // ---------- one animal, every frame ----------
  let boxes: (Box & { lv: number })[] = [];
  /** The corner to walk to when a cage or a pen stands on the straight way: the map knows no bars, so nobody else would tell. Null with a free way, or for somebody inside */
  function past(a: Any, t: P2): P2 | null {
    let hit: Any = null, near = 1e9; const m = a.r * .7, dx = t.x - a.x, dy = t.y - a.y, len = hyp(dx, dy); for (const b of boxes) {
      if (b.lv !== g.world.cur || hyp(b.x + b.w / 2 - a.x, b.y + b.h / 2 - a.y) > len + b.w + b.h) continue; const in_ = (o: P2) => o.x > b.x && o.x < b.x + b.w && o.y > b.y && o.y < b.y + b.h; if (in_(a) || in_(t)) continue;
      let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[a.x, dx, b.x - m, b.x + b.w + m], [a.y, dy, b.y - m, b.y + b.h + m]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t1 = -1; continue; } const p = (lo - o) / d, q = (hi - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (t1 - t0 > .02 && t0 < near) { near = t0; hit = b; }
    }
    if (!hit) { a.by = null; return null; } if (a.by && a.byT > g.t && hyp(a.by.x - a.x, a.by.y - a.y) > .5) return a.by; a.byT = g.t + 3; return a.by = around(hit, a, t, a.r + .45).find((q) => hyp(q.x - a.x, q.y - a.y) > .5) || null;
  }
  /** the next step on the way to somebody. The flow of the ground leads through doors and windows, which are for foes, so a house in between is walked around */
  function towards(a: Any, t: Any): P2 {
    const w = g.world, d = hyp(t.x - a.x, t.y - a.y), by = boxes.length ? past(a, t) : null; if (by) return by; if (d < 1 || w.clearWalk(a.x, a.y, t.x, t.y)) { a.corner = null; return t; } if (a.corner && hyp(a.corner.x - a.x, a.corner.y - a.y) > 1 && a.cornerT > g.t) return a.corner; a.corner = null;
    const in_ = w.building(t.x, t.y); for (let i = 1; i < d; i++) { const b = w.building(a.x + (t.x - a.x) * i / d, a.y + (t.y - a.y) * i / d); if (b && b !== in_) { const c = around(b, a, t, 1.2).find((q) => hyp(q.x - a.x, q.y - a.y) > 1); if (c) { a.corner = c; a.cornerT = g.t + 6; return c; } break; } } return t === g.player && w.downhill(g.flow, a.x, a.y) || t;
  }
  function walk(a: Any, x: number, y: number, sp: number, dt: number, k = 5) {
    if (boxes.length) { const q = past(a, { x, y }); if (q) { x = q.x; y = q.y; } } const d = hyp(x - a.x, y - a.y); let tx = a.x + (x - a.x) / (d || 1) * 4 + (a.sx || 0) * 2.4, ty = a.y + (y - a.y) / (d || 1) * 4 + (a.sy || 0) * 2.4; a.snag = a.moved < sp * dt * .3 && a.wit.last ? (a.snag || 0) + dt : Math.max(0, (a.snag || 0) - dt * 2); if (a.snag > .45) { a.snag = 0; a.turnT = g.t + .7; a.turnBy = (R.ch(.5) ? 1 : -1) * roll(1, 1.7); } if (a.turnT > g.t) { const q = Math.atan2(ty - a.y, tx - a.x) + a.turnBy; tx = a.x + Math.cos(q) * 4; ty = a.y + Math.sin(q) * 4; } go(g, a, tx, ty, sp, dt, k); out.run = sp > 3 ? 1 : 0;
  }
  function animal(a: Any, dt: number, bite: (o: Any, dm: number, r: number) => number) {
    const b: Band | undefined = a.wit, A = kind(a.kind); if (!b || b.list[a.slot] !== a) return null; const p = g.player, n = b.n; if (A.fly && a.flee > 0) return null; out.run = out.graze = 0; let sit = 0, look = 0;
    if (a.mad > 0) { if (n.style === 'charge' && a.tgt) { const t = a.tgt; if (t.dead || t === p && p.vehicle) return null; const q = towards(a, t); if (A.charge && q === t) return null; /* straight at them: the engine's own charge */ const k = bite(t, A.dmg || 9, a.r + (t.r || .3) + .55); if (k > a.r + .6) walk(a, q.x, q.y, A.run * .9 * (a.lame > g.t ? .66 : 1), dt, 7); if (k > 30) a.mad = 0; a.mood = 'hunt'; return out; } if (n.style === 'charge' || !n.hunts) return null; a.madT = g.t; a.mad = 0; if (a.tgt && !a.tgt.dead && !b.hunt?.angry) { b.nerve -= .12; start(b, a.tgt, /* a foe's wits are no herd */ a.tgt.kind ? a.tgt.wit || null : null, true); } } if (a.flee > 0) { if (n.bolt) { frighten(b, a.fx, a.fy); a.flee = 0; } else { walk(a, a.x * 2 - a.fx, a.y * 2 - a.fy, A.run * .8, dt); return out; } }
    const slow = a.lame > g.t ? .66 : 1; if (b.mood === 'bolt' && n.tramples) trample(a, n.tramples); if (a.duel) { const o = a.duel; if (g.t > a.duelT || o.dead) a.duel = null; else { const k = bite(o, A.dmg || 6 + a.r * 14, a.r + (o.r || .3) + .5); if (k > a.r + .6) walk(a, o.x, o.y, A.run * .7, dt, 8); if (a.atk > .7) a.duelT = Math.min(a.duelT, g.t + .5); a.mood = 'warn'; return out; } } a.mood = b.mood; const away = (x: number, y: number) => clamp(angDiff(a.a, Math.atan2(y - a.y, x - a.x)), -1.1, 1.1);
    switch (b.mood) {
      case 'bolt': { const h = (b.hd ?? 0) + ((a.id % 7) / 7 - .5) * .35, t = g.t - b.ran; if (t < (a.id % 5) * .06) break; if (b.push && g.t < b.push.t) { /* driven: each finds its own way around tents and crates, and waits for nobody */ if (!(a.veerT > g.t)) { a.veerT = g.t + .16; a.veer = escape(h, a.veer ?? null, (q) => Math.min(6, g.world.cast(a.x, a.y, Math.cos(q), Math.sin(q), 6, MOVES)) * 2); } walk(a, a.x + Math.cos(a.veer) * 7, a.y + Math.sin(a.veer) * 7, A.run * (.93 + (a.id % 5) * .025) * slow, dt, 7); break; } a.veer = null; walk(a, a.x + Math.cos(h) * 7 + (b.x - a.x) * .35, a.y + Math.sin(h) * 7 + (b.y - a.y) * .35, A.run * (t > 6 ? .7 : 1) * (.93 + (a.id % 5) * .025) * slow, dt, 7); break; }
      case 'alert': case 'warn': if (b.watch) { const q = away(b.watch.x, b.watch.y); look = q; if (Math.abs(q) > .9) a.a += Math.sign(q) * dt * 2.5; } break;
      case 'rest': { const x = b.gx + Math.cos(a.slot * 2.4) * (.6 + Math.sqrt(a.slot) * (a.r * 2 + .5)), y = b.gy + Math.sin(a.slot * 2.4) * (.6 + Math.sqrt(a.slot) * (a.r * 2 + .5)); if (hyp(x - a.x, y - a.y) > 1.2 && !(a.lain && hyp(x - a.x, y - a.y) < 3)) { a.lain = 0; walk(a, x, y, A.walk, dt, 3); } else { a.lain = 1; sit = 1; } break; }
      case 'walk': { const s = Math.min(3.5, .7 + Math.sqrt(a.slot) * (a.r * 2.2 + .6)), x = b.gx + Math.cos(a.slot * 2.4) * s, y = b.gy + Math.sin(a.slot * 2.4) * s, d = hyp(x - a.x, y - a.y), back = hyp(b.x - a.x, b.y - a.y); if (d > .8) walk(a, x + (b.x - a.x) * .4, y + (b.y - a.y) * .4, b.pass || b.bait ? A.run * .55 : A.walk * (back > 6 ? 2.2 : 1.35), dt, 3); break; }
      case 'graze': case 'drink': { if ((a.tT = (a.tT || 0) - dt) <= 0) { a.tT = roll(4, 11); const q = b.mood === 'drink' ? .8 + a.slot * .5 : 3 + Math.sqrt(b.list.length) * 1.6; a.tx = b.gx + roll(-q, q); a.ty = b.gy + roll(-q, q); if (!ground(a.tx, a.ty)) { a.tx = a.x; a.ty = a.y; } }
        const d = hyp(a.tx - a.x, a.ty - a.y); /* they take turns keeping watch, more of them the more uneasy they are */ const guard = (Math.floor(g.t / 5) + a.slot) % Math.max(2, Math.round(b.list.length / (1 + b.fear * 5))) === 0; if (d > .9 && a.tT > 1) walk(a, a.tx, a.ty, A.walk * (d > 7 ? 1.6 : .8), dt, 2.5); else if (guard && n.bolt) look = Math.sin(g.t * .7 + a.id) * .9; else out.graze = A.fly || n.hunts && !n.carrion && b.mood !== 'drink' ? 0 : 1; if (n.hunts && b.mood === 'graze' && !out.run && d <= .9 && a.id % 2) sit = 1; break; }
      case 'feed': { const f = b.food; if (!f) break; const s = a.slot * 2.4 + 1, x = f.x + Math.cos(s) * (.5 + a.r), y = f.y + Math.sin(s) * (.5 + a.r), d = hyp(x - a.x, y - a.y); if (d > .55 && !(a.eats && d < 1.3)) { a.eats = 0; walk(a, x, y, d > 9 ? A.run * .6 : A.walk * 1.6, dt); } else { a.eats = 1; const q = Math.atan2(f.y - a.y, f.x - a.x); a.a += clamp(angDiff(a.a, q), -dt * 3, dt * 3); out.graze = Math.sin(g.t * .8 + a.id) > -.75 ? 1 : 0; } break; }
      case 'stalk': { const h = b.hunt; if (!h) break; const d = hyp(a.tx - a.x, a.ty - a.y), q = hyp(h.prey.x - a.x, h.prey.y - a.y), close = q < h.r * 1.9; if (d > .8) walk(a, a.tx, a.ty, close ? A.walk * 1.35 : A.run * .5, dt); else { const z = angDiff(a.a, Math.atan2(h.prey.y - a.y, h.prey.x - a.x)); a.a += clamp(z, -dt * 4, dt * 4); } if (close) sit = .45; break; }
      case 'hunt': { const h = b.hunt; if (!h) break; const t = h.prey, hp = t.hp, k = bite(t, A.dmg || 9, a.r + (t.r || .3) + .55); if (t.kind && t.hp < hp) { t.flash = 1; t.lame = g.t + 3; t.tgt = a; g.fx.burst('ichor', t.x, t.y, .6, 6); if (t.dead) g.bus.emit('animalDead', { a: t, by: a }); } if (k > a.r + .6) { const q = ahead(a, t, A.run), s = (a.slot % 3 - 1) * Math.min(3.5, k * .28), e = Math.atan2(q.y - a.y, q.x - a.x) + Math.PI / 2; walk(a, q.x + Math.cos(e) * s, q.y + Math.sin(e) * s, A.run * (g.t - h.t0 < 3.5 ? 1.16 : g.t - h.t0 > 13 ? .8 : 1) * slow, dt, 9); } break; }
      case 'circle': { const h = b.hunt; if (!h) break; const t = h.prey, d = hyp(t.x - a.x, t.y - a.y); if (a.inT > g.t && !(a.back > g.t)) { a.mood = 'hunt'; const at = a.atk, k = bite(t, A.dmg || 9, a.r + (t.r || .3) + .55); if (at <= 0 && a.atk > 0) { a.back = g.t + roll(1.2, 2.2); a.inT = 0; } if (k > a.r + .6) { const q = towards(a, t); walk(a, q.x, q.y, A.run * .95 * slow, dt, 9); } break; }
        const me = Math.atan2(a.y - t.y, a.x - t.x), way = b.id & 1 ? 1 : -1, r = h.r + (a.slot % 3) * .9 + (a.back > g.t ? 1.5 : 0), q = me + way * .55, x = t.x + Math.cos(q) * r, y = t.y + Math.sin(q) * r; if (d > r + 7) walk(a, x, y, A.run * .85, dt, 7); else walk(a, x, y, Math.abs(d - r) > 1.5 ? A.run * .6 : 2.6 + (a.id % 3) * .3, dt, 6); look = away(t.x, t.y); if (R.ch(dt * .12)) say(a, .9); break; }
    }
    a.sit = damp(a.sit || 0, sit, 4, dt); a.look = damp(a.look || 0, look, 5, dt); return out;
  }
  return {
    get bands() { return bands; }, /** cages and pens, to walk around */ set boxes(L: (Box & { lv: number })[]) { boxes = L; }, hear, animal, frighten,
    init(G: Game) { g = G; bands = []; live.clear(); lairOf.clear(); joinT = lairT = 0; for (const a of g.animals) a.wit = null; },
    /** false: this kind has homes of its own, so the engine does not put it down at random */ stray: (k: string) => !c.animals[k]?.home,
    update(dt: number) {
      if ((joinT -= dt) <= 0) { joinT = .4; gather(); } if ((lairT -= dt) <= 0) { lairT = g.started && g.t > 4 ? 1.1 : .15; homes(); }
      for (const b of bands) { if (!b.list.length || g.t < b.next) continue; if (b.list[0].dead) { joinT = 0; continue; } const d = hyp(b.x - g.player.x, b.y - g.player.y); b.next = g.t + (b.mood === 'bolt' || b.hunt ? .22 : d > 50 ? .8 : .4) * roll(.9, 1.1); think(b); }
    },
    /** A pack or a single hunter comes from direction `angle`, whatever the hour: for the player, or for a kind of animal. Returns the band, or null when there is no room there */
    hunt(k: string, n: number, angle: number, dist = 50, after = 'player'): Band | null { return send(k, n, angle, dist, (b) => { b.sent = 1; b.after = after; b.hunger = 1; b.nerve = Math.max(b.nerve, .6); }); },
    /** a herd crosses in front of the player, from direction `angle` to the other side */
    pass(k: string, n: number, angle: number, dist = 50): Band | null { const p = g.player; return send(k, n, angle, dist, (b) => { b.pass = { x: p.x - Math.cos(angle) * 85 - Math.sin(angle) * 9, y: p.y - Math.sin(angle) * 85 + Math.cos(angle) * 9 }; set(b, 'walk', b.pass, 60); }); },
    /** These animals are let loose: hunters go for the people around, one after the other, a herd runs out in direction `angle`. thanks: seconds in which the player is safe from them */
    loose(list: Any[], angle: number, o: { secs?: number; thanks?: number; by?: 'player' | null } = {}): Band | null {
      const a = list[0]; if (!a || !c.animals[a.kind]) return null; const n = c.animals[a.kind], x = list.reduce((q, v) => q + v.x, 0) / list.length, y = list.reduce((q, v) => q + v.y, 0) / list.length, b = fresh(a.kind, x, y, 'loose:' + ids); for (const q of list) { q.hx = x; q.hy = y; q.a = angle; enter(q, b); }
      if (kind(a.kind).dmg && n.hunts) { b.rage = { until: g.t + (o.secs ?? 90), thanks: g.t + (o.thanks ?? 20), by: o.by ?? null, kills: 0, idle: 0, at: null }; b.nerve = 1; } else { b.push = { a: angle, t: g.t + 5 }; frighten(b, x - Math.cos(angle) * 4, y - Math.sin(angle) * 4); b.until = g.t + 8; } return b;
    },
    /** tells everything hungry within `r` metres that something to eat lies there. Returns how many bands come */
    tempt(f: Any, r: number): number { let n = 0; for (const b of bands) if (b.bait === f || b.list.length && !b.rage && !b.bait && !b.hunt?.angry && (b.n.carrion || b.n.hunts) && kind(b.kind).dmg && g.t > b.tired && hyp(b.x - f.x, b.y - f.y) < r) { if (b.bait !== f) { b.bait = f; b.hunt = null; say(b.list[0], 1); } n++; } return n; },
    /** a few of a kind come from far off, because of bait */ lured(k: string, f: Any): Band | null { const p = g.player, a = Math.atan2(f.y - p.y, f.x - p.x); return send(k, Math.max(1, Math.round((c.animals[k]?.herd?.[0] ?? 1))), a, hyp(f.x - p.x, f.y - p.y) + 38, (b) => { b.bait = f; b.hunger = 1; }); },
    save: () => ({ lairs: { ...saved } }), load(d: Any) { saved = d?.lairs || {}; },
  };
  function send(k: string, n: number, angle: number, dist: number, f: (b: Band) => void): Band | null { if (!c.animals[k] || g.world.level) return null; const p = g.player; for (let i = 0; i < 18; i++) { const a = angle + roll(-.35, .35) * (i / 5), q = dist + roll(-6, 6), x = p.x + Math.cos(a) * q, y = p.y + Math.sin(a) * q; if (!ground(x, y) || i < 14 && g.flow[g.world.idx(Math.floor(x), Math.floor(y))] === 65535) continue; /* not into a pen, or behind a wall nobody gets around */ const b = fresh(k, x, y, 'sent:' + ids); for (let j = 0; j < n; j++) { const z = j ? beside(x, y) : { x, y }; enter(mkAnimal(g, k, z.x, z.y, { hx: x, hy: y, keep: true, lent: true }), b); } f(b); return b; } return null; }
}
