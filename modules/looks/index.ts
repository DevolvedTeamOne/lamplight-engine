// People who look like themselves: bodies, faces and clothes from a wardrobe, coats and umbrellas when the weather turns, dirt that comes and goes,
// weapons on the back, and a screen to make a character. What it takes stands in types.ts, how to use it in README.md.
import type { Game, Look, Module, Person } from '../../src/api';
import { hash, hyp } from '../../src/util';
import { detail } from '../../src/figure';
import { wearing, type Pose } from '../../src/rig';
import { TEX } from '../../src/tex';
import type { Soil } from '../../src/wear';
import { creator, type CreateOpts } from './creator';
import { apart, differ, flesh, make, shelter, skyOf, wrap } from './make';
import { SOFT_SHOES, dirty, old, pass, roll, wash, wound, add } from './soil';
import { town } from './wardrobe';
import type { Sky, Wardrobe, Who } from './types';
export type { Wardrobe, Outfit, Who } from './types';

export interface LooksOpts {
  /** what there is to wear. `town` if left out */ wardrobe?: Wardrobe;
  /** gives bodies and faces also to people and foes who have a plain look. They keep their colours and clothes. Off by default, so nobody in an older game changes */ everyone?: boolean;
  /** coats, scarves, hoods and umbrellas. true by default, for people with a body of their own */ weather?: boolean | ((g: Game) => Sky);
  /** mud, blood, water, soot and snow on people. true by default, for the same */ dirt?: boolean;
  /** the weapon that is not in the hand hangs on the body */ carry?: boolean;
  /** how many seconds until a foe looks as if it had been out there for years: false for foes who wash */ worn?: boolean;
  /** a row in the menu that opens the creator: its name, such as "Your looks" */ menu?: string;
  /** props people can wash at, and a mirror opens the creator */ sinks?: string[]; mirrors?: string[];
  /** do not touch this one */ skip?: (o: any) => boolean;
}
const text = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h >>> 0; };
/** a number for a name, for `Who.seed` */ export const seedOf = (name: string) => text(name);
interface Worn { from: Look; seed: number; base: Look; /** the weather their clothes are for */ kind: number; coat: Look; /** in the rain right now, with a free hand */ up: number; now: Look }

export function looks(opts: LooksOpts = {}) {
  let W = opts.wardrobe || town, G: Game, sky = 0, slow = 0, S: { p?: Soil; who: Record<string, Soil>; seeds: Record<string, number> } = { who: {}, seeds: {} };
  const worn = new WeakMap<object, Worn>(), plain = new WeakMap<Look, Look>(), byText = new Map<string, Look>(), last = new WeakMap<object, [number, number]>(), weather = opts.weather !== false, dirt = opts.dirt !== false;

  /** a plain look with a body, the same one for the same look, in pictures and in the world */
  function full(L: Look): Look { if (L.fig || !opts.everyone) return L; let q = plain.get(L); if (q) return q; const k = JSON.stringify(L); q = byText.get(k); if (!q) { if (byText.size > 400) byText.clear(); byText.set(k, (q = flesh(L, text(k), W))); } plain.set(L, q); return q; }
  /** guards and crews share a few looks between them. Each of them still gets a face of their own */ const shared = (o: any) => !!(o.camp || o.law || o.rank);
  const seedFor = (o: any) => (o.pid ? text(o.pid) : hash(o.id | 0, 5, 411) * 4e9 >>> 0);
  function enter(o: any, L: Look): Worn { const seed = seedFor(o), base = L.fig || !opts.everyone ? L : shared(o) ? flesh(L, seed, W, !o.affix?.length && !o.boss) : full(L), e = { from: L, seed, base, kind: 0, coat: base, up: 0, now: base }; worn.set(o, e); return e; }
  /** Every body that is drawn comes through here, see `wearing` in src/rig.ts */
  function of(L: Look, s: Pose): Look {
    const o = s.who; if (!o) return full(L); if (opts.skip?.(o)) return L; const me = o === G?.player, foe = !!o.rank;
    if (opts.carry && !s.carry) { const q = me ? o.weps?.[1 - o.slot] : o.spare; if (q) s.carry = [q]; }
    let e = worn.get(o); if (!e || e.from !== L) { const was = e; e = enter(o, L); if (was && !me) e.kind = was.kind; if (weather && !me && !foe && !o.dead) { e.kind = sky; } if (e.kind && e.base.fig) e.coat = wrap(e.base, e.seed, e.kind, W); e.now = e.coat; }
    if (!e.base.fig) return L; if (dirt && !s.soil) s.soil = foe ? (o.soil ||= opts.worn === false ? undefined : old((n) => hash(o.id | 0, n, 412), o.bloodCol)) : o.soil;
    if (!weather || foe) return e.now; const roof = !!G.fx.parts.indoor;
    if (!me && !o.dead && e.kind !== sky && (roof || (o.vis ?? 1) < .25 || o.away)) { e.kind = sky; e.coat = wrap(e.base, e.seed, sky, W); e.up = -1; }
    const up = sky & 2 && !roof ? (me || o.dead || o.weapon || o.hostile || s.sit || s.hl || o.mode === 'work' || o.mode === 'flee' ? 1 : 2) : 0; if (up !== e.up) { e.up = up; e.now = up ? shelter(e.coat, e.seed, W, up === 2) : e.coat; }
    if (e.now.umbrella) s.hl = [.2, .2, 1.12]; return e.now;
  }

  // ---------- dirt ----------
  const soilOf = (o: any): Soil => (o.soil ||= { seed: 1 + (seedFor(o) % 9973) });
  const softAt = (o: any) => { const n = G.world.material(o.x, o.y); return n < 0 ? 0 : SOFT_SHOES[TEX[n]] ?? 0; };
  function weathering(dt: number) {
    const g = G as any, w = g.weather, p = g.player, one = (o: any) => {
      const l = last.get(o), d = l ? Math.min(6, hyp(o.x - l[0], o.y - l[1])) : 0; if (l) { l[0] = o.x; l[1] = o.y; } else last.set(o, [o.x, o.y]); if (o.vehicle?.closed) return;
      const me = o === p, inside = g.world.indoor(o.x, o.y), shore = g.world.shore(o.x, o.y), umbrella = !!worn.get(o)?.now.umbrella; if (!o.soil && !inside && !w.rain && !w.snow && !d && !shore) return;
      pass(soilOf(o), { rain: umbrella ? 0 : w.rain, snow: umbrella ? 0 : w.snow || 0, cold: w.cold, wet: inside ? 0 : w.wet, indoors: inside, water: shore > 0 && !o.vehicle ? (shore > 2 ? 1 : .5) : 0, warm: me && g.campNear?.(4) ? 1 : 0, soft: o.vehicle || o.riding ? 0 : softAt(o), walked: d, run: o.run }, dt);
    };
    one(p); for (const o of g.people as any[]) if (hyp(o.x - p.x, o.y - p.y) < 45) one(o);
  }
  /** Clean and dry. Without a name it is the player */
  function washed(pid?: string) { const o: any = pid ? G.person(pid) : G.player; if (pid) delete S.who[pid]; if (o?.soil) wash(o.soil); }

  // ---------- making people ----------
  const mk = (who: Who) => make(who, W);
  /** Somebody new who does not look like the people around. `key` is a name of your own: the same key gives the same person again, also after loading */
  function someone(key: string, who: Omit<Who, 'seed'> & { seed?: number } = {}): Look {
    const seed = who.seed ?? text(key), S0 = S.seeds[key]; if (S0 !== undefined) return mk({ ...who, seed: S0 }); const p = G?.player, near = G ? G.people.filter((o) => hyp(o.x - p.x, o.y - p.y) < 60).map((o) => worn.get(o)?.base || o.look).filter((l) => l.fig) : [];
    const [l, s] = apart({ ...who, seed }, W, near); if (s !== seed) S.seeds[key] = s; return l;
  }

  // ---------- the creator ----------
  /** what the player wears below the gear of modules/items */ const mine = (): Look => (G as any).goods?.skin?.() || G.player.look;
  /** Gives the player a look, also when a module keeps gear on top of it */
  function wear(L: Look) { G.player.look = L; G.bus.emit('lookChanged', { look: L }); }
  /** Opens the screen where a character is made. It starts from the player and gives them the result, or whatever `done` does with it */
  function create(o: Partial<CreateOpts> = {}) { const look = full2(o.look || mine()); G.ui.open(creator(G, { W, ...o, look, done: o.done || wear })); }
  /** the creator needs a body to work on, also in a game that keeps its plain people */ const full2 = (L: Look) => (L.fig ? L : opts.everyone ? full(L) : flesh(L, text(JSON.stringify(L)), W));

  const mod: Module = {
    id: 'looks',
    init(g) {
      G = g; slow = 0; (g as any).looks = api; wearing.of = of; detail.drawn = 0; detail.fine = 1; if (S.p) g.player.soil = S.p; else delete g.player.soil; sky = read();
      if (opts.menu) (g as any).menuRows.push(() => [[opts.menu, 'Body, face, hair and clothes', () => create()]]);
      if (!dirt) return; const p = g.player as any, on = g.bus.on.bind(g.bus), pers = (pid: string) => g.person(pid) as any;
      on('playerHurt', (e) => { if (e.kind === 'fire') add(soilOf(p), 'soot', e.dmg * .012); else if (['hit', 'grab', 'gun', 'crash', undefined].includes(e.kind)) wound(soilOf(p), e.dmg / (p.hpMax || 100)); if (e.kind === 'fall') roll(soilOf(p), softAt(p), g.weather.wet, .2); });
      on('hit', (e) => { if (!e.d || e.kind !== 'melee') return; const d = e.d, k = e.heavy ? .05 : .022; if (hyp(d.x - p.x, d.y - p.y) < 2.2) add(soilOf(p), 'blood', k); if (d.rank && d.soil) add(d.soil, 'blood', k * 3); });
      on('personStruck', (e) => { if (e.person && e.dmg) { wound(soilOf(e.person), e.dmg / (e.person.hpMax || 90)); if (e.kind === 'melee' && hyp(e.person.x - p.x, e.person.y - p.y) < 2.2) add(soilOf(p), 'blood', .03); } });
      on('dodge', () => { if (!p.inside) roll(soilOf(p), softAt(p), g.weather.wet, .09); }); on('playerDown', () => roll(soilOf(p), softAt(p), g.weather.wet, .4)); on('bandage', () => { const s = soilOf(p); s.band = 1; add(s, 'blood', -.12); });
      on('exploded', (e) => { for (const o of [p, ...g.people] as any[]) { const q = hyp(o.x - e.x, o.y - e.y); if (q < 9) add(soilOf(o), 'soot', .5 * (1 - q / 9)); } }); on('personAt', (e) => { const o = pers(e.pid); if (o && S.who[e.pid] && !o.soil) o.soil = S.who[e.pid]; });
    },
    update(g, dt) {
      // more people than anybody can look at one by one: fewer small parts on each. It takes a clear change to switch, so nothing flickers
      const n = detail.drawn; detail.drawn = 0; if (detail.fine < 2) detail.fine = n > (detail.fine ? 70 : 52) ? 0 : 1;
      slow += dt; if (slow < .3) return; const t = slow; slow = 0; sky = read(); if (dirt) { weathering(t); for (const o of g.people as any[]) if (!o.soil && S.who[o.pid]) o.soil = S.who[o.pid]; }
    },
    interact(g) {
      if (!opts.sinks && !opts.mirrors) return []; const p = g.player, L: any[] = []; if (dirty(p.soil, .12)) for (const k of opts.sinks || []) { const q = g.world.findProp(k, p.x, p.y, 1.8); if (q) L.push({ x: q.x, y: q.y, r: 1.8, label: 'Wash', hold: true, go: () => { washed(); g.sound.play('step.water', { vol: .8 }); g.saveSoon(); } }); }
      for (const k of opts.mirrors || []) { const q = g.world.findProp(k, p.x, p.y, 1.6); if (q) L.push({ x: q.x, y: q.y, r: 1.6, label: 'Look in the mirror', go: () => create() }); } return L;
    },
    save() { const who: Record<string, Soil> = {}; let n = 0; if (G) for (const o of G.people as any[]) if (o.pid && dirty(o.soil, .3) && n++ < 60) who[o.pid] = o.soil; return { p: G && dirty(G.player.soil, .02) ? G.player.soil : undefined, who, seeds: S.seeds }; },
    load(d) { S = { p: d?.p, who: d?.who || {}, seeds: d?.seeds || {} }; if (G) { if (S.p) G.player.soil = S.p; else delete G.player.soil; } },
  };
  function read() { if (!weather || !G) return 0; const w: any = G.weather, s: Sky = typeof opts.weather === 'function' ? opts.weather(G) : { rain: w.rain, cold: w.cold, snow: w.snow }, k = skyOf(s); return k; }
  /** what is worn right now, with the coat and the umbrella, for whoever wants to describe it */ const seen = (o: Person | any): Look => worn.get(o)?.now || full(o.look);
  const api = { make: mk, someone, full, create, wear, wash: washed, seen, soil: soilOf, differ, dirty: (o: any, over = .3) => dirty(o.soil, over), /** another wardrobe from now on, for everybody new */ use: (w: Wardrobe) => { W = w; }, wardrobe: () => W, of };
  return Object.assign(mod, api);
}
export default looks;
