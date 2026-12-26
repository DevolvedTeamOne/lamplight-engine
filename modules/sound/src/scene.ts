// The soundscape: beds under everything, weather, far-off life, crowds, the heartbeat and the music. What plays where is decided in game/sounds.ts.
import { hyp } from '../../../src/util';
import { Mixer, Opt } from './mixer';
import { TEX } from '../../../src/tex';
import { chorus, type Around } from './life';
import { pane, wetOn } from './rain';
import { carry } from '../../../src/earshot'; import { OUTSIDE } from '../../../src/damage';
import { INDOOR, LIFE, TITLE_MUSIC, music, outdoorBed, type Place } from '../../../game/sounds';
type Any = any;
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), rnd = (a: number, b: number) => a + Math.random() * (b - a);
const sm = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const NATURE = new Set(['grass', 'leaflitter', 'needles', 'dirt', 'mud', 'crop', 'frost', 'gravel', 'stone', 'water', 'moss', 'plow', 'sand', 'snow', 'ice', 'fallen']), HARD = new Set(['tile', 'labtile', 'concrete', 'metal', 'steelpanel', 'plate', 'stone', 'glass', 'checker', 'hexfloor']), SOFT = new Set(['carpet', 'rug', 'cloth']);
export const place0 = (): Place & Around => ({ level: 0, size: 8, open: 1, wet: 0, region: '', district: '', indoor: false, type: '', home: false, wild: 0, water: 0, night: 0, hour: 12, stage: 1, power: true, rain: 0, wind: 0.2, cold: 0.3, fog: 0, storm: 0, snow: 0, ash: 0, vehicle: null, aware: 0, near: 99, crowd: 0 });

export class Scene {
  c = place0();
  /** how much the world holds its breath, 0..1: loud noises, crowds and hordes raise it */ hush = 0;
  /** id of the open screen, '' in play */ screen = '';
  score: Score;
  /** the shape of the place: a long narrow one is a corridor, or a tunnel under ground and between hard walls */ shape: '' | 'corridor' | 'tunnel' = '';
  private ready = false; private danger = 0; private tick = 0; private shots = 0; private hordeT = 0; private beat = 0; private breathT = 0;
  private close = 99; private cx = 0; private cy = 0;
  private ground = ''; private sizeT = 0; private bangs = 0; private visits: { id: string; name: string; t: number; secs: number; way: number; vol: number }[] = [];
  private lifeT = LIFE.map(() => rnd(0, 1)); private slot: Record<string, string> = {};
  constructor(private m: Mixer) { this.score = new Score(m); }

  /** a loud noise that carries r metres: living things go quiet for a while */
  bang(r: number) {
    this.shots = Math.max(this.shots, clamp(r / 45)); const c = this.c, m = this.m; if (r < 30 || c.night > 0.6 || c.indoor || c.wild < 0.25 || c.rain > 0.6 || m.now < this.bangs) return;
    // birds nearby take off, and after that it is quiet
    this.bangs = m.now + 25; const a = rnd(0, 6.283), d = rnd(9, 20); m.play('bird.flush', { x: m.lx + Math.cos(a) * d, y: m.ly + Math.sin(a) * d, at: rnd(0.15, 0.4), late: 1500 }); if (c.wild > 0.5) m.play('animal.crow', { x: m.lx - Math.cos(a) * 40, y: m.ly - Math.sin(a) * 40, at: rnd(1, 1.8), late: 3000 });
  }
  /** many foes are coming */
  horde() { this.hordeT = this.m.now + 45; }
  /** thunder follows its flash: at once when near, seconds later when far. Near it cracks and then falls, far off only the long roll is left */
  lightning(x: number, y: number, dist: number, near: boolean) {
    const m = this.m, wall = this.c.indoor, pan = clamp((x - m.lx - (y - m.ly)) / Math.max(20, dist * 1.2), -0.7, 0.7), far = clamp(dist / 2900), at = Math.max(0, dist - 12) / (m.speed || 343);
    m.play(near ? 'thunder.strike' : dist < 700 ? 'thunder' : 'thunder.roll', { pan, at, late: 12000, vol: near ? 1 : (1.05 - far * 0.65) * (wall ? 0.75 : 1), pitch: near ? 1 : 1.04 - far * 0.2, lp: near ? (wall ? 2600 : 20000) : Math.min(wall ? 700 : 20000, 500 + 9000 * Math.exp(-dist / 520)) });
    if (near) { m.play('thunder.roll', { pan, at: at + 0.7, late: 12000, vol: 0.7, part: true, lp: wall ? 700 : 20000 }); m.after(at, () => { m.duck(0.55, 2.6); this.bang(60); }); this.rattle(dist, at); }
  }
  /** a blow in the air shakes the panes of a window close by. d: how far off it was */
  rattle(d: number, at: number) { const m = this.m; if (d > 60 || !m.paths) return; const w = pane(m.g?.world, m.lx, m.ly, 6); if (w) m.play('rattle.window', { x: w.x, y: w.y, at: at + 0.04, late: 1500, vol: 1.2 - d / 80 }); }

  update(dt: number, g: Any) {
    const m = this.m, p = g.player; if (!p || !m.ready) return;
    m.g = g; m.lx = p.x; m.ly = p.y; m.air = !!p.vehicle?.fly; m.lz = m.air ? p.z || 0 : 0; m.tick(); dt = Math.min(dt, 0.1);
    if ((this.tick -= dt) <= 0) { this.tick = 0.25; this.look(g); if ((this.sizeT -= 0.25) <= 0) { this.sizeT = 0.5; this.measure(g); } this.beds(g); }
    const c = this.c; this.shots = Math.max(0, this.shots - dt / 28);
    const want = clamp(Math.max(m.now < this.hordeT ? 1 : 0, sm(14, 34, c.crowd), sm(3, 9, c.aware) * 0.8, this.shots));
    this.hush += (want - this.hush) * (1 - Math.exp(-dt / (want > this.hush ? 1.1 : 9)));
    this.visitors(dt); if (!this.screen) { this.life(dt); this.heart(dt, g); }
    this.score.update(dt, g, this); m.muffleMusic(this.screen && this.screen !== 'title' ? 0.45 : 0);
  }

  /** read the world into `c` */
  private look(g: Any) {
    const c = this.c, w = g.world, p = g.player, W = g.weather || {}, b = w.building?.(p.x, p.y), d = w.land?.districtAt?.(p.x, p.y);
    c.night = g.night ?? 0; c.hour = g.hour ?? 12; c.stage = g.stage ?? 1; c.power = !!g.power;
    c.rain = W.rain || 0; c.wind = W.wind ?? 0.2; c.cold = W.cold ?? 0.3; c.fog = clamp(W.fog || 0); c.storm = clamp(W.storm || 0); c.snow = clamp(W.snow || 0); c.ash = clamp(W.ash || 0); c.wet = clamp(W.wet || 0); if (c.storm > 0.15 && !this.ready) { this.ready = true; this.m.ahead(['thunder.strike', 'rattle.window'], 1); } // a strike beside you must not be late
    c.vehicle = p.vehicle || null; c.indoor = !p.vehicle?.fly && !!(p.inside || w.indoor?.(p.x, p.y)); /* over a roof is not under it */ c.type = c.indoor ? String(b?.type || 'house').toLowerCase() : ''; c.home = c.indoor && !!g.isHome?.(); c.region = b?.region || d?.region || c.region; c.district = d?.id || c.district;
    this.m.inside = c.indoor; this.m.fog = c.indoor ? c.fog * 0.3 : Math.max(sm(0.25, 0.9, c.fog), c.snow * 0.6, c.ash * 0.35);
    let wild = 0, water = 0, n = 0;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { const a = i * 1.047 + j, r = 5 + j * 7, q = TEX[w.material(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r)] || ''; n++; if (NATURE.has(q)) wild++; if (q === 'water') water++; }
    c.wild = wild / n; c.water = water / n; c.aware = c.crowd = 0; c.near = this.close = 99; let sx = 0, sy = 0;
    for (const z of g.foes || []) { if (z.dead || z.hp <= 0) continue; const q = hyp(z.x - p.x, z.y - p.y); if (q > 70) continue; c.crowd++; sx += z.x; sy += z.y; this.close = Math.min(this.close, q); if (z.aware > 0.5 && q < 34) { c.aware++; c.near = Math.min(c.near, q); } }
    this.cx = c.crowd ? sx / c.crowd : 0; this.cy = c.crowd ? sy / c.crowd : 0;
  }

  /** how big is the place the player stands in? Eight looks around tell */
  private measure(g: Any) {
    const c = this.c, w = g.world, p = g.player, far = 26, cast = (a: number, x = p.x, y = p.y) => { const X = Math.cos(a), Y = Math.sin(a); let lo = 0; for (const d of [1, 2, 3, 4.5, 6, 8, 11, 15, 20, far]) { if (!w.ray(x + X * lo, y + Y * lo, x + X * d, y + Y * d)) return (lo + d) / 2; lo = d; } return far; };
    c.level = w.level || 0; this.ground = TEX[w.material(p.x, p.y)] || ''; if (!w.ray) return; const L = Array.from({ length: 8 }, (_, i) => cast(0.26 + i * 0.7854)).sort((a, b) => a - b); c.open = L.filter((d) => d >= far).length / 8; c.size = L.slice(0, 6).reduce((a, d) => a + Math.min(d, 20), 0) / 6; // the two longest may be windows
    if (c.wild > 0.7 && c.open > 0.85) { let n = 0; for (const t of w.trees || []) if (Math.abs(t.x - p.x) < 18 && Math.abs(t.y - p.y) < 18) n++; if (n > 9) c.open = 0.6; }
    this.m.carry = c.indoor || c.level ? 1 : carry(g, p.x, p.y);
    // a long narrow place? Along both axes, both ways, three times side by side, so that one open door in the wall does not make it wide
    const span = (a: number) => [-2, 0, 2].map((k) => { const x = p.x - Math.sin(a) * k, y = p.y + Math.cos(a) * k; return k && !w.ray(p.x, p.y, x, y) ? 0 : cast(a, x, y) + cast(a + Math.PI, x, y); }).sort((q, r) => q - r), X = span(0), Y = span(Math.PI / 2), long = Math.max(X[2], Y[2]), wide = X[2] > Y[2] ? Y[1] : X[1], b = w.building?.(p.x, p.y); this.shape = (c.indoor || c.level < 0) && long >= 14 && wide <= 4.5 && long >= wide * 4 ? (c.level < 0 || (b && Math.min(b.w, b.h) <= 6 && /stone|concrete|metal|brick/.test(OUTSIDE[b.ext] || '')) ? 'tunnel' : 'corridor') : '';
  }
  /** the echo of this place: a game's own choice in INDOOR first, then what was measured */
  private echo(own: string, car: boolean) {
    const c = this.c; if (car) return 'car'; if (c.indoor || c.level) { if (this.shape && this.m.paths && (!own || own === 'room')) return this.shape; if (c.level < 0 && (!own || own === 'room')) return c.size > 9 ? 'cave' : 'cellar'; if (own && own !== 'room') return own; if (c.size < 2.2) return 'closet'; if (SOFT.has(this.ground)) return 'soft'; if (c.size > 5.5) return 'big'; return HARD.has(this.ground) ? 'tiled' : 'room'; }
    if (c.wild > 0.7) return c.open > 0.85 ? 'open' : 'forest'; return c.size < 5 && c.open < 0.4 ? 'alley' : 'street';
  }
  /** which tail a big noise here has: tail.street, tail.field and so on */
  get tail() { const c = this.c; return this.space === 'tunnel' ? 'tunnel' : c.level < 0 ? 'cellar' : c.indoor ? (c.size > 5.5 || /hall|stone|metal|cave/.test(this.space) ? 'hall' : 'room') : c.wild > 0.7 ? (c.open > 0.85 ? 'field' : 'forest') : 'street'; }
  /** the echo in use, a name from SPACES */ space = ''; /** a new echo has to last a second, unless the player went through a door */ private due = 0; private moved = '';

  /** beds a game plays itself, by slot: 'wind', 'water', 'out' and so on. A sea with its own swell takes 'water' */ own = new Set<string>();
  /** one loop per slot; a new name fades over the old one */
  private bed(slot: string, name: string, o: Opt = {}) { if (this.own.has(slot)) name = ''; const id = 'bed.' + slot, l = this.m.loops.get(id); if (l && this.slot[slot] !== name) { l.stop(1.3); this.m.loops.delete(id); } this.slot[slot] = name; this.m.loop(id, name, name ? o : null); }
  private beds(g: Any) {
    const m = this.m, c = this.c, car = !!c.vehicle?.closed, deep = c.level < 0, wall = deep ? 0.05 : c.indoor ? 0.3 : car ? 0.45 : 1, fog = sm(0.25, 0.9, c.fog), lp = Math.min(deep ? 220 : c.indoor ? 650 : car ? 1100 : 20000, 20000 * Math.pow(0.09, fog)), V = (v: number) => v * (this.screen && this.screen !== 'title' ? 0.5 : 1);
    this.bed('out', outdoorBed(c), { vol: V(wall * (1 - fog * 0.4) * (1 - c.snow * 0.5)), lp });
    const room = c.indoor ? INDOOR.find(([re]) => re.test(c.type)) : undefined; this.bed('in', deep && (!room || room[1] === 'bed.room') ? 'bed.cellar' : room ? room[1] : '', { vol: V(room ? room[3] : deep ? 1 : 0) }); const e = this.echo(room ? room[2] : '', car), move = `${c.indoor}${car}${deep}`; if (e === this.space) this.due = 0; else if (move !== this.moved || ++this.due > 3) { this.space = e; this.due = 0; } this.moved = move; m.setSpace(this.space);
    const r = clamp(c.rain), w = clamp(c.wind / 2.5), gust = 0.85 + w * 0.3 * Math.sin(m.now * 0.7) * Math.sin(m.now * 0.31 + 1);
    this.bed('rain', r > 0.04 ? 'rain' : '', { vol: V(wall * gust * (0.35 + r * 0.75)), lp: c.indoor ? 900 : 20000 }); this.falling(g, V, r, gust, car); this.nature(V, wall, lp, r, w);
    this.bed('wind', 'wind', { vol: V(wall * (0.2 + w * 0.9)), lp }); const cr = c.night * (1 - r) * (1 - c.cold * 0.7) * (1 - this.hush) * (0.25 + c.wild * 0.75); this.bed('crickets', cr > 0.05 ? 'crickets' : '', { vol: V(cr * wall), lp }); this.bed('water', c.water > 0.04 ? (c.water > 0.45 ? 'shore' : 'river') : '', { vol: V(clamp(c.water * 4) * wall), lp });
    const k = sm(7, 40, c.crowd); this.bed('horde', k > 0.03 ? (this.close < 26 && c.crowd > 16 ? 'horde.near' : 'horde.far') : '', { vol: V(k * wall * (0.5 + 0.5 * clamp(1 - this.close / 60))), pan: clamp((this.cx - m.lx - (this.cy - m.ly)) / 50, -0.7, 0.7), lp: c.indoor ? 700 : 20000 });
    const v = c.vehicle, sp = v && !v.afloat ? hyp(g.player.vx || 0, g.player.vy || 0) : 0; this.bed('tires', sp > 1 ? 'tires' : '', { vol: V(clamp(sp / 16) * (0.35 + (g.weather?.wet || 0) * 0.65)), pitch: 0.7 + sp / 26 });
    // every fire near the player adds up
    let fire = 0, px = 0; for (const f of g.fx?.fires || []) { const d = hyp(f.x - m.lx, f.y - m.ly); if (d > 60) continue; const s = Math.max(0.3, f.r || 1), q = (s * s) / (1 + (d / (4 + s * 2)) ** 2); fire += q; px += q * clamp((f.x - m.lx - (f.y - m.ly)) / 14, -0.8, 0.8); }
    this.bed('fire', fire > 0.03 ? (fire > 5 ? 'fire.big' : 'fire') : '', { vol: V(clamp(Math.sqrt(fire) * 0.55, 0, 1.5)), pan: fire ? clamp(px / fire, -0.8, 0.8) : 0 });
  }

  /** what the rain drums on: the roof overhead, tin and glass close by from their own side, open water */
  private falling(g: Any, V: (v: number) => number, r: number, gust: number, car: boolean) {
    const m = this.m, c = this.c, on = r > 0.04, k = (0.35 + r * 0.7) * gust; if (!m.paths) { this.bed('roof', on && c.level >= 0 && (c.indoor || car) ? 'rain.roof' : '', { vol: V(k * (c.level > 0 ? 1.35 : 1)) }); for (const q of ['raintin', 'rainglass', 'rainwater']) this.bed(q, ''); return; }
    const q = on ? wetOn(g, c) : null, side = (x: number, y: number) => clamp((x - m.lx - (y - m.ly)) * 0.7071 / (2.5 + hyp(x - m.lx, y - m.ly) * 0.6), -0.85, 0.85), shut = c.indoor || car;
    this.bed('roof', q?.roof || '', { vol: q ? V(k * (0.6 + 0.4 * q.over) * (q.over === 1 ? 1.2 : q.over)) : 0 });
    this.bed('raintin', q?.tin && q.tin.k > 0.02 ? 'rain.tin' : '', q?.tin ? { vol: V(k * q.tin.k * 1.3 * (shut ? 0.4 : 1)), pan: side(q.tin.x, q.tin.y), lp: shut ? 1100 : 20000 } : {});
    this.bed('rainglass', q?.glass && q.glass.k > 0.04 ? 'rain.glass' : '', q?.glass ? { vol: V(k * q.glass.k * 1.5), pan: side(q.glass.x, q.glass.y) } : {});
    const wet = q ? q.water * (shut ? 0.25 : 1) : 0; this.bed('rainwater', wet > 0.05 ? 'rain.water' : '', { vol: V(k * wet), lp: shut ? 900 : 20000 });
  }

  /** leaves, choirs, drips and what the wind does to a house: all of it follows from the place, the hour and the weather */
  private nature(V: (v: number) => number, wall: number, lp: number, r: number, w: number) {
    const c = this.c, calm = 1 - this.hush, warm = clamp(1.15 - c.cold), dry = clamp(1 - r * 1.5), up = c.level < 0 ? 0 : 1, put = (slot: string, name: string, v: number, o: Opt = {}) => this.bed(slot, v > 0.03 ? name : '', { vol: V(v), lp, ...o });
    put('leaves', 'leaves', c.wild * up * wall * (0.12 + w * 1.1) * (1 - c.snow * 0.6)); put('leafrain', 'rain.leaves', sm(0.35, 0.8, c.wild) * up * wall * r * 0.9); put('drips', 'drips', up * wall * sm(0.25, 0.7, c.wet) * clamp(1 - r * 6) * 0.9);
    put('dawn', 'dawn', sm(0.15, 0.75, c.wild) * up * wall * chorus(c.hour) * dry * calm * calm * (0.35 + 0.65 * warm) * (1 - c.snow)); put('frogs', 'frogs', clamp(c.water * 5) * up * wall * c.night * warm * calm * calm * (1 - r * 0.4)); put('insects', 'insects', c.wild * up * wall * (1 - c.night) * dry * calm * clamp(1.05 - c.cold * 2) * sm(9, 13, c.hour) * (1 - sm(17, 20, c.hour)));
    put('draft', 'draft', c.indoor && up ? sm(0.12, 0.9, w) * (c.level > 0 ? 1.1 : 0.8) : 0, { lp: 20000 }); put('fridge', 'hum.fridge', c.indoor && up && c.power && /(?<!ware)house|home|flat|apart|diner|shop|store|\bbar\b|kitchen/.test(c.type) ? 0.5 : 0, { lp: 20000 });
  }
  /** a loop named in LIFE comes, passes and leaves again */
  private visitors(dt: number) {
    for (const v of this.visits) { v.t += dt; const u = v.t / v.secs; this.m.loop(v.id, v.name, u < 1 && !this.screen ? { vol: v.vol * Math.sin(Math.min(1, u) * 3.1416), pan: v.way * (u * 1.7 - 0.85), lp: this.c.indoor ? 420 : 1600 } : null); } this.visits = this.visits.filter((v) => v.t < v.secs);
  }

  private life(dt: number) {
    const c = this.c, quiet = (1 - this.hush) * (1 - 0.7 * sm(0.3, 0.85, c.fog)) * (1 - 0.6 * Math.max(c.snow, c.ash));
    LIFE.forEach(([name, rate, near, far, alive], i) => { this.lifeT[i] -= (rate(c) * (alive ? quiet : 1) * dt) / 60; if (this.lifeT[i] > 0) return; this.lifeT[i] = rnd(0.5, 1.5);
      const D = this.m.def(name); if (D?.loop) { const id = 'visit.' + name; if (!this.visits.some((v) => v.id === id)) this.visits.push({ id, name, t: 0, secs: rnd(14, 26), way: Math.random() < 0.5 ? 1 : -1, vol: rnd(0.12, 0.3) }); return; }
      if (!far) { this.m.play(name, { vol: rnd(0.25, 0.5), pan: rnd(-0.8, 0.8), lp: c.indoor ? 500 : /^(far|gust|bird)/.test(name) ? 20000 : 1800, late: 4000 }); return; } const a = rnd(0, 6.283), d = rnd(near, far); this.m.play(name, { x: this.m.lx + Math.cos(a) * d, y: this.m.ly + Math.sin(a) * d, vol: rnd(0.6, 1), late: 4000 }); });
  }
  private heart(dt: number, g: Any) {
    const c = this.c, p = g.player, hp = clamp(p.hp / (p.hpMax || 100)), want = clamp(Math.max(sm(0.5, 0.08, hp), sm(9, 1.5, c.near) * 0.55 + sm(4, 14, c.aware) * 0.45)); this.danger += (want - this.danger) * (1 - Math.exp(-dt / 0.8));
    if (this.danger > 0.22 && (this.beat -= dt) <= 0) { this.beat = 0.62 + this.danger * 0.95; this.m.play('heartbeat', { vol: 0.35 + this.danger * 0.9, pitch: 1.06 - this.danger * 0.22 }); }
    if ((this.breathT -= dt) <= 0 && p.stam < p.stamMax * 0.22) { this.breathT = rnd(2.4, 3.4); this.m.play('breath.tired', { vol: 0.8 }); }
  }
}

/** Music: one looping track at a time, faded, with long rests between calm ones. modules/music takes its place when a game has it. */
export class Score {
  /** the track playing now, '' for none */ now = '';
  private heat = 0; private hold = 0; private playT = 0; private rest = 12; private forced = ''; private forceT = 0; private vol = 0;
  /** whoever writes the music instead. Asked every frame, on the title screen and in menus too */ by: ((dt: number, g: Any, s: Scene) => string) | null = null;
  constructor(private m: Mixer) {}
  /** hold one track for a scene, whatever happens. '' lets go */
  force(name: string, secs = 1e9) { this.forced = name; this.forceT = secs; }
  private choose(dt: number, g: Any, s: Scene): string {
    if (this.forced) { if ((this.forceT -= dt) > 0) return this.forced; this.forced = ''; }
    if (s.screen === 'title') return TITLE_MUSIC; if (s.screen) return this.now;
    const c = s.c, near = (g.people || []).some((o: Any) => o.m === 'fight' && hyp(o.x - g.player.x, o.y - g.player.y) < 38), h = c.aware >= 12 ? 3 : near || (c.aware >= 3 && c.near < 15) ? 2 : c.aware >= 1 && c.near < 12 ? 1 : 0;
    if (h >= this.heat) { this.heat = h; this.hold = 7; } else if ((this.hold -= dt) <= 0) { this.heat = h; this.hold = 5; }
    const n = music(this.heat, c, g); if (this.heat) return n;
    if (this.now === n && n) { if ((this.playT += dt) > 105) { this.playT = 0; this.rest = rnd(60, 150); return ''; } return n; } if ((this.rest -= dt) > 0) return ''; this.playT = 0; return n;
  }
  update(dt: number, g: Any, s: Scene) {
    if (this.by) { this.now = this.by(dt, g, s); return; }
    const n = this.choose(dt, g, s); if (n !== this.now) { if ((this.vol -= dt / (this.heat >= 2 ? 0.4 : 2)) <= 0 || !this.now) { this.m.loop('music', '', null); this.now = n; this.vol = 0; } } else this.vol = Math.min(1, this.vol + dt / (this.heat >= 2 ? 0.5 : 3));
    if (this.now) this.m.loop('music', this.now, { vol: this.vol });
  }
}
