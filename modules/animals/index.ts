// Animals worth staring at: coats of their own, dirt and weather on them, feet that stand still, and all the small things a body does by itself.
// It decides how they look and move, never what they do: that is modules/creatures, or the plain ways of the engine. How to use it: README.md.
import type { Game, Module } from '../../src/api';
import { ANIMALS } from '../../game/data';
import { PELT } from '../../src/pelt.glsl';
import { BEASTS, pelts, type BPose } from '../../src/rig';
import { SOFT_SHOES, pass, wash, wound } from '../../src/soil';
import type { Soil } from '../../src/wear';
import type { Parts } from '../../src/parts';
import { TEX } from '../../src/tex';
import { clamp, hash, hyp, type Frame } from '../../src/util';
import { COATS, coatOf, seedOf, wintry } from './coat';
import { dirtKey, drawBeast, paint, type Paint } from './draw';
import { NAMES } from './gait';
import { listen, live, move, type Around, type Live } from './life';
import type { Coat, Options } from './types';
export { COATS, coatOf, seedOf } from './coat';
export type { Coat, CoatKind, CoatNote, Morph, Options } from './types';

type Any = any;
/** more animals than this in one picture, and each is drawn with fewer parts. It takes a quarter less to go back, so nothing flickers */ const MANY = [9, 26, 60];
/** what the module keeps for one animal, for as long as the animal is there */
interface Mine { a: Any; live: Live; seed: number; first: boolean; herd: number; home: number; coat: Coat; note: string; paint: Paint; soilT: number; x: number; y: number; hp: number; season: number; in: number; kind: string }

export function animals(opt: Options = {}) {
  let G: Any = null, on = opt.on !== false, drawn = 0, tier = 0, season: number | null = null, held: number | null = null, seasonT = 0, seen: Mine[] = []; const mine = new WeakMap<object, Mine>(), still = new Map<string, Paint>(), look = opt.coats ? { ...COATS, ...opt.coats } : COATS, dirt = opt.dirt !== false, gaits = opt.gaits !== false, most = opt.detail ?? 2;
  const A: Around = { h: 1, cold: 0, mad: false, flee: false, graze: 0, sit: 0, lame: false, dead: false, water: 0, flag: false, hoof: false, glad: false };

  const yearNow = (): number | null => { if (held !== null) return held; if (opt.seasons === false) return null; const o = opt.season; if (typeof o === 'number') return o; if (o) return o(G); const n = G?.world?.nature?.season?.(); if (n !== undefined && n !== null) return n; return G?.atmos?.climate?.year ? G.atmos.season : null; };
  const noteOf = (a: Any) => (a.coat ? `${a.coat.seed},${a.coat.age},${a.coat.scars},${a.coat.morph}` : '');
  /** which one of its home it is. The same places give the same animals, whoever puts them there */
  function enter(a: Any): Mine {
    const hx = Math.round(a.hx ?? a.x), hy = Math.round(a.hy ?? a.y); let n = 0, all = 0; for (const o of G?.animals || []) if (o.kind === a.kind && Math.round(o.hx) === hx && Math.round(o.hy) === hy) { if (o === a) n = all; all++; }
    const m = { a, live: live(a.id | 0, a.x, a.y, a.a), seed: seedOf(a.kind, hx, hy, n), first: n === 0, herd: Math.max(all, ANIMALS[a.kind]?.herd ? 2 : 1), home: seedOf(a.kind, hx, hy, 99), soilT: hash(a.id | 0, 9, 3) * .3, x: a.x, y: a.y, hp: a.hp, in: 0, kind: a.kind } as Mine; mine.set(a, m); dress(m); return m;
  }
  function dress(m: Mine) { const a = m.a, c = a.coat || {}; m.kind = a.kind; m.note = noteOf(a); m.season = Math.round(wintry(season) * 8) * 100 + Math.round((season ?? 0) * 24); m.coat = coatOf(a.kind, c.seed ?? m.seed, { age: c.age ?? (opt.ages === false ? 'grown' : undefined), scars: c.scars, morph: c.morph, season, first: m.first, home: c.seed === undefined ? m.home : undefined, herd: m.herd }, look); m.paint = paint(m.coat, dirt ? a.soil : null); }
  const of = (a: Any): Mine => { const m = mine.get(a); return m && m.kind === a.kind ? m : enter(a); };

  function draw(P: Parts, F: Frame, k: string, s: BPose): boolean {
    const b = BEASTS[k]; if (!on || !b) return false; const a = s.who;
    if (!a) { // the editor, a picture: nobody we know, so the place says who it is
      const key = k + Math.round(F[9] * 2) + ',' + Math.round(F[10] * 2); let p = still.get(key); if (!p) { if (still.size > 300) still.clear(); still.set(key, (p = paint(coatOf(k, seedOf(k, F[9] * 2, F[10] * 2, 0), { age: 'grown' }, look)))); } drawBeast(P, F, b, p, null, s, 1); return true;
    }
    const m = of(a), sz = a.sz || 1; drawn++; const px = (b.len + b.neck) * sz * m.coat.size * (G?.ht || 22), D = Math.min(most, G?.gfx?.lean ? 1 : 2, px < 11 || tier > 1 && px < 50 || tier > 2 && px < 120 ? 0 : px < 24 || tier && px < 60 ? 1 : 2) as 0 | 1 | 2;
    drawBeast(P, F, b, m.paint, gaits ? m.live : null, s, D, sz, { eyes: G && G.night > .55 && !a.dead && !P.indoor && ANIMALS[k]?.r && ((ANIMALS[k] as Any).pred || (ANIMALS[k] as Any).night) ? .34 : 0, flag: true }); return true;
  }

  function weathering(m: Mine, dt: number) {
    const a = m.a, g = G, w = g.weather, d = Math.min(6, hyp(a.x - m.x, a.y - m.y)), up = (a.z || 0) > .3; m.x = a.x; m.y = a.y; const inside = g.world.indoor(a.x, a.y), shore = up ? 0 : g.world.shore(a.x, a.y); m.in = shore > 0 ? (shore > 2 ? 1 : .5) : 0;
    if (!a.soil && !d && !shore && (inside || w.rain < .08 && !(w.snow > .05))) return; const n = g.world.material(a.x, a.y), s: Soil = (a.soil ||= { seed: m.coat.seed });
    pass(s, { rain: inside ? 0 : w.rain, snow: inside ? 0 : w.snow || 0, cold: w.cold, wet: inside ? 0 : w.wet, indoors: inside, water: m.in, soft: up || a.dead || n < 0 ? 0 : SOFT_SHOES[TEX[n]] ?? 0, walked: up ? 0 : d, run: a.run }, dt);
  }
  const mod: Module = {
    id: 'animals',
    init(g) {
      G = g; pelts.draw = draw; drawn = tier = 0; season = yearNow(); seasonT = 0; seen = []; (g as Any).pelts = api; const gfx = (g as Any).gfx || (globalThis as Any).gfx; gfx?.plug?.({ def: 'PELT', parts: PELT, low: true, bind() {} });
      g.bus.on('noise', (e: Any) => { if (!on || e.src === 'thunder') return; for (const m of seen) { if (m.a.dead) continue; const d = e.seems?.(m.a.x, m.a.y) ?? hyp(m.a.x - e.x, m.a.y - e.y); if (d < e.r * 1.4 && d > .5) listen(m.live, e.x, e.y, clamp(1 - d / (e.r * 1.4))); } });
    },
    update(g, dt) {
      if (!on) return; const p = g.player, w = g.weather, year = (seasonT -= dt) <= 0; if (year) { seasonT = 5; season = yearNow(); } seen.length = 0;
      for (const a of g.animals as Any[]) {
        const q = hyp(a.x - (g.cut?.x ?? p.x), a.y - (g.cut?.y ?? p.y)); if (q > 45 || a.hidden) continue; const m = of(a), l = m.live, K = ANIMALS[a.kind] as Any, b = BEASTS[a.kind]; seen.push(m); if (!b) continue;
        A.h = b.ht * (a.sz || 1) * m.coat.size * m.coat.legs; A.cold = w.cold; A.mad = a.mad > 0 || a.atk > .3 || a.warn > 0; A.flee = a.flee > 0 || !!(a.wit && a.run > .6 && !K?.dmg); A.graze = a.graze; A.sit = a.sit || 0; A.lame = a.lame > g.t; A.dead = !!a.dead; A.water = m.in; A.flag = m.coat.flag; A.hoof = m.coat.feet === 'hoof'; A.glad = !!a.ally && q < 5;
        const was = l.shake, feet = move(l, a.x, a.y, a.a, dt, A); if (l.shake > was) { if (a.soil) { a.soil.wet = Math.min(a.soil.wet || 0, .4); if (a.soil.snow) a.soil.snow *= .3; } g.bus.emit('animalShakes', { a }); }
        if (feet && q < 20 && !(a.z > .1)) for (let i = 0; i < 4; i++) if (feet & 1 << i && (!b.bird || i < 2)) g.bus.emit('animalStep', { a, x: a.x + Math.cos(a.a) * b.len * (i < 2 ? .3 : -.3), y: a.y + Math.sin(a.a) * b.len * (i < 2 ? .3 : -.3), foot: i, run: l.gait.way > 1 });
        if (dirt) { if (a.hp < m.hp - .01) wound((a.soil ||= { seed: m.coat.seed }), (m.hp - a.hp) / (a.hpMax || 40)); m.hp = a.hp; if ((m.soilT += dt) > .3) { if (a.graze > .8 && K?.dmg && !a.dead && (a.soil?.blood || 0) < .55 && g.t % 40 > 1) { /* it eats meat */ const s = (a.soil ||= { seed: m.coat.seed }); s.blood = Math.min(.55, (s.blood || 0) + m.soilT * .05); } weathering(m, m.soilT); m.soilT = 0; } if (dirtKey(a.soil) !== m.paint.key) m.paint = paint(m.coat, a.soil); }
        if (a.coat ? noteOf(a) !== m.note : m.note) dress(m); else if (year && season !== null && m.season !== Math.round(wintry(season) * 8) * 100 + Math.round((season ?? 0) * 24)) dress(m);
      }
    },
    /** how many were drawn in this picture decides how fine the next one is */ draw() { while (tier < 3 && drawn > MANY[tier]) tier++; while (tier && drawn < MANY[tier - 1] * .75) tier--; drawn = 0; },
  };
  /** what a game may ask and change: g.pelts */
  const api = {
    get on() { return on; }, /** off draws them as without the module, at once */ set on(v: boolean) { on = v; }, /** how this one looks: coat.ts */ of: (a: Any) => of(a).coat, /** what sticks to it, to change as well */ soil: (a: Any): Soil => (a.soil ||= { seed: of(a).coat.seed }), wash: (a: Any) => { if (a.soil) wash(a.soil); },
    /** walk, trot or gallop, or stand */ gait: (a: Any) => { const l = of(a).live.gait; return l.go < .3 ? 'stand' : NAMES[l.way]; }, /** its breath, ears, tail and feet */ life: (a: Any) => of(a).live, /** looks at animal.coat and the season again */ dress: (a: Any) => dress(of(a)), /** the year from now on, or null for the one of the world */ year: (s: number | null) => { held = s; season = yearNow(); for (const m of seen) dress(m); }, /** the most detail: 0, 1, 2 */ get detail() { return most; }, coats: look,
  };
  return Object.assign(mod, { pelts: api });
}
export default animals;
