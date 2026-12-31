// Explosions: what flies, rolls and lingers for each fuel, the ring of air that races out, and the fires that light the smoke from inside.
import { R, TAU, clamp, hyp } from '../../src/util'; import { T } from '../../src/tex'; import { flame } from '../../src/lamps'; import type { Fuel } from './fuels'; import { LH } from '../../src/api';
export interface Boomed { x: number; y: number; r: number; t: number; /** number of its fuel */ f?: number; ind?: boolean; /** the level it went off on */ lv?: number }
/** how far above or below the player's floor it burns */
export const rise = (b: Boomed, g: any) => ((b.lv ?? g.world.level) - g.world.level) * LH;
/** how far the front has come t seconds after a blast of radius r. The ring that bends the picture, the dust and the grass all follow it */
export const FRONT_T = .5, front = (t: number, r: number) => r * (.5 + 3.2 * (1 - (1 - clamp(t / FRONT_T)) ** 2));
const SWAY = 1.7;
export interface Wave { x: number; y: number; r: number; t: number; lv: number; due: number; /** ticks so far */ n: number }
/** grass bows as the front passes, springs back and trembles for a moment */
export const WAVE_VS = `uniform vec4 uWave[4];
vec3 wave(vec3 p,float h){for(int i=0;i<4;i++){float k=uWave[i].w;if(k<=0.)continue;vec2 d=p.xy-uWave[i].xy;float l=length(d),R=uWave[i].z,b=R-l;if(b<-1.6||l<.05)continue;
 float s=b<0.?1.+b/1.6:exp(-b*.42)*cos(b*1.15);s*=k/(1.+l*.05);float m=min(h,1.5)*(h>2.?.45:.95);p.xy+=d/l*s*m;p.z-=s*s*min(h,1.5)*.5;}return p;}`;
const PAVED = new Set(['asphalt', 'concrete', 'sidewalk', 'cobble', 'brick', 'tile', 'planks', 'metal', 'stone', 'carpet', 'lino', 'plate'].map((k) => T[k]).filter((v) => v !== undefined));
const EARTH: Record<number, string> = Object.fromEntries(([['sand', '#cdb07c'], ['dirt', '#8f7256'], ['mud', '#6d5844'], ['gravel', '#9a948a'], ['soil', '#6f553f']] as [string, string][]).filter(([k]) => T[k] !== undefined).map(([k, c]) => [T[k], c]));
const GREEN = new Set([T.grass, T.moss].filter((v) => v !== undefined));
export class Blasts {
  waves: Wave[] = [];
  constructor(public a: any) { }
  /** the look of a blast; game.blast still deals the damage */
  boom(x: number, y: number, r: number, o: { fuel?: string; lv?: number } = {}) {
    const A = this.a, g = A.g, ind = g.world.indoor(x, y), k = clamp(r / 4, .45, 2.2), id = A.fuels.id(A.fires.plain ? undefined : o.fuel), F: Fuel = A.fuels.list[id], lv = o.lv ?? g.world.cur ?? 0;
    const other = lv !== (g.world.level ?? 0), up: number | undefined = other ? g.world.at(lv, () => g.floors.sight(x, y)) : 0;
    if (up !== undefined) { A.booms.push({ x, y, r, t: 0, f: id, ind, lv }); g.fx.at(up, () => { if (id) this.fuelled(x, y, k, F, id, ind); else { if (A.q >= 3) this.big(x, y, k, ind); this.usual(x, y, k, ind); } }); if (other) g.fx.flash((id ? .12 + .23 * Math.min(1.5, F.boom.white) : .35) * .6); }
    if (other) { this.elsewhere(x, y, r, lv, ind, id); return; }
    A.f.add(A.f.fog, x, y, r * 2.2, -.95); A.f.add(A.f.smoke, x, y, r * .9, (ind ? .95 : id ? .3 : .55) * (id ? Math.min(1.4, .15 + F.boom.soot) : 1)); A.haz.shock(x, y, r); if (!ind) A.tr.stamp(x, y, r * 1.1, 1); g.fx.shake(clamp(1.1 - hyp(x - g.player.x, y - g.player.y) / 45, .1, 1.1)); g.fx.flash(id ? .12 + .23 * Math.min(1.5, F.boom.white) : .35);
    if (A.on('front')) { this.waves.push({ x, y, r, t: 0, lv, due: 0, n: 0 }); if (this.waves.length > 4) this.waves.shift(); }
    this.after(x, y, r, lv, ind, id);
  }
  /** on another floor: the player feels it, and finds the coals later. Fire only shows where nothing is between, see floors.sight() */
  private elsewhere(x: number, y: number, r: number, lv: number, ind: boolean, id: number) {
    const A = this.a, g = A.g; A.haz.shock(x, y, r); if (!ind && !lv) A.tr.stamp(x, y, r * 1.1, 1); g.fx.shake(clamp(1.1 - hyp(x - g.player.x, y - g.player.y) / 45, .1, 1.1) * .6); if (A.on('front')) { this.waves.push({ x, y, r, t: 0, lv, due: 0, n: 0 }); if (this.waves.length > 4) this.waves.shift(); } this.after(x, y, r, lv, ind, id);
  }
  /** what it leaves behind, and who is told */
  private after(x: number, y: number, r: number, lv: number, ind: boolean, id: number) {
    const A = this.a, F: Fuel = A.fuels.list[id]; if (A.on('columns') && r > 2 && !ind && F.boom.column > .2) A.emb.add(x, y, lv, r * .8, A.fuels.names[id], (24 + r * 6) * F.boom.column, A.beds);
    A.g.bus.emit('blastfront', { x, y, lv, r, fuel: A.fuels.names[id] });
  }
  /** a blast by its fuel: a flash, a ball that rolls up and darkens, smoke that closes over it, sparks, a skirt of dust */
  private fuelled(x: number, y: number, k: number, F: Fuel, f: number, ind: boolean) {
    const A = this.a, p = A.p, B = F.boom, q = A.q, hi = ind ? .4 : 1, many = (n: number[], m: number) => Math.round(n[q] * Math.min(1.5, Math.sqrt(m)) * Math.min(1.25, .55 + k * .45)), quick = B.soot < .3, long = quick ? .46 : .72 + .28 * Math.min(1.5, B.ball), size = .62 + .38 * Math.min(1.5, B.ball);
    p.puff('star', x, y, .9 * k, { s: 1.7 * k * (.5 + .5 * B.white), s1: 2.2 * k * (.5 + .5 * B.white), life: .07 + .05 * B.white, f }); p.puff('ring', x, y, .05, { s: .5 * k, s1: 4.8 * k, life: .34, a: .4, c: '#e4e0da' });
    // the ball: a shell that swells, and a heart that climbs through it
    for (let i = 0, n = many([11, 15, 19, 34], B.ball); i < n; i++) { const up = i % 5 < 2, a = i * 2.4 + R.r(-.3, .3), e = up ? R.r(.9, 1.5) : R.r(.02, 1.05), v = (up ? R.r(2.6, 6.6) : R.r(2.2, 5.6)) * k * (quick ? 1.5 : 1); p.puff('fireball', x + Math.cos(a) * .3 * k, y + Math.sin(a) * .3 * k, R.r(.35, 1) * k, { vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(a) * Math.cos(e) * v, vz: (Math.sin(e) * v * .9 + 1) * hi, s: R.r(.34, .62) * k * size, s1: R.r(1, 1.75) * k * size, life: R.r(1, 2.05) * long, a: quick ? .7 : 1, delay: up ? R.r(0, .16) : 0, c: F.sootC, f, ind }); }
    // smoke that forms on its skin and rolls over it, still glowing from below
    for (let i = 0, n = many([9, 12, 16, 36], B.soot); i < n && B.soot > .05; i++) { const a = i * 2.4 + 1, e = R.r(.1, 1.35), d = (.7 + .9 * R.f()) * k * size, late = R.r(.12, .95) * long; p.puff('soot', x + Math.cos(a) * Math.cos(e) * d, y + Math.sin(a) * Math.cos(e) * d, (.7 + Math.sin(e) * 1.7 + late * 2.2) * k * hi, { delay: late, vx: Math.cos(a) * R.r(.4, 1.3) * k, vy: Math.sin(a) * R.r(.4, 1.3) * k, vz: R.r(1.3, 3.2) * hi, s: R.r(.36, .62) * k, s1: R.r(.85, 1.65) * k * Math.min(1.25, .7 + B.soot * .25), life: R.r(2.4, 4.6) * Math.min(1.35, .6 + B.soot * .4), heat: .5, c: F.sootC, a: .95, f, ind }); }
    if (B.soot < .3) for (let i = 0; i < 4; i++) p.puff('steam', x + R.r(-.9, .9) * k, y + R.r(-.9, .9) * k, R.r(1, 2.4) * k, { delay: R.r(.3, .55), s: .2 * k, s1: .6 * k, life: R.r(.6, 1.1), a: .28, ind });
    for (let i = 0, n = many([8, 10, 12, 30], B.dust); i < n; i++) { const a = i / n * TAU + R.r(-.15, .15), v = R.r(5.5, 11) * k; p.puff('dust', x + Math.cos(a) * .5, y + Math.sin(a) * .5, .12, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: .45, s: .24 * k, s1: .95 * k, life: R.r(.8, 1.4), solid: q >= 3, a: q >= 3 ? .45 : undefined, c: A.w.cover > .3 ? '#d3dcea' : undefined, ind }); }
    // sparks: fast ones that streak, scraps that bounce and smoke, embers that float up
    const S = k * B.sparks, few = q >= 3 ? 1.5 : 1, hot = F.hot, mid = F.mid; for (let i = 0; i < 30 * S * few; i++) { const a = R.r(0, TAU), v = R.r(3, 12) * Math.sqrt(k); p.bit(x, y, .5, Math.cos(a) * v, Math.sin(a) * v, R.r(2, 9), { l: R.r(.4, 1.4), e: 1.5, c: hot, len: .035, dr: .7, bounce: .4 }); }
    for (let i = 0; i < 7 * k * Math.min(1.6, B.sparks + .3) * few; i++) { const a = R.r(0, TAU), v = R.r(2.5, 8); p.bit(x, y, .6, Math.cos(a) * v, Math.sin(a) * v, R.r(4, 10), { l: R.r(1, 2.2), c: mid, e: 1.3, len: .022, dr: .2, smoke: B.soot > .3 ? (q >= 3 ? 24 : 14) : undefined, bounce: .4 }); }
    for (let i = 0; i < 22 * k * F.embers * few; i++) { const a = R.r(0, TAU), v = R.f() * 3; p.bit(x + R.r(-.8, .8) * k, y + R.r(-.8, .8) * k, R.r(.6, 2.4), Math.cos(a) * v, Math.sin(a) * v, R.r(1.5, 6), { l: R.r(1.6, 4.6), c: mid, e: 1.25, g: -.2, dr: 1.2, len: .008 }); }
    if (F.sootC && this.a.fuels.names[f] === 'wood') A.g.fx.burst('wood', x, y, .6, Math.round(18 * k), { sp: 6, up: 5 });
  }
  /** the usual blast, for one that does not say what blew up */
  private usual(x: number, y: number, k: number, ind: boolean) {
    const p = this.a.p, q = this.a.q; p.puff('star', x, y, .9 * k, { s: 2.3 * k, s1: 2.6 * k, life: .1 }); p.puff('ring', x, y, .05, { s: .5 * k, s1: 4.6 * k, life: .42 }); p.puff('ring', x, y, .05, { s: .3 * k, s1: 3 * k, life: .6, delay: .05, a: .5 });
    for (let i = 0; i < 16 * Math.min(1.4, k); i++) { const a = R.r(0, TAU), e = R.r(0, 1.25), v = R.r(2, 6.5) * k; p.puff('fireball', x + Math.cos(a) * .2 * k, y + Math.sin(a) * .2 * k, R.r(.3, 1) * k, { vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(a) * Math.cos(e) * v, vz: Math.sin(e) * v * .85 + .8, s: R.r(.35, .6) * k, s1: R.r(1.0, 1.7) * k, life: R.r(.9, 1.7), delay: i > 9 ? R.r(0, .12) : 0, ind }); }
    for (let i = 0; i < 9; i++) p.puff('soot', x + R.r(-.5, .5) * k, y + R.r(-.5, .5) * k, R.r(.8, 1.8) * k, { delay: R.r(.25, .8), s: R.r(.5, .8) * k, s1: R.r(1.5, 2.4) * k, life: R.r(2.6, 4.6), vz: R.r(1.4, 2.8), heat: .45, ind });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + R.r(-.2, .2), v = R.r(5, 9) * k; p.puff('dust', x + Math.cos(a) * .5, y + Math.sin(a) * .5, .12, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: .5, s: .28 * k, s1: 1.05 * k, life: 1.1, ind, solid: q >= 3, a: q >= 3 ? .45 : undefined }); }
    for (let i = 0; i < 34 * k; i++) { const a = R.r(0, TAU), v = R.r(3, 11) * Math.sqrt(k); p.bit(x, y, .5, Math.cos(a) * v, Math.sin(a) * v, R.r(2, 8), { l: R.r(.5, 1.5), e: 1.7, c: '#ffc46a', len: .035, dr: .7 }); } for (let i = 0; i < 8 * k; i++) { const a = R.r(0, TAU), v = R.r(2, 7); p.bit(x, y, .6, Math.cos(a) * v, Math.sin(a) * v, R.r(4, 9), { l: R.r(1, 1.8), c: '#ff8a3a', e: 1.2, len: .02, dr: .2, smoke: 16, bounce: .4 }); } for (let i = 0; i < 22 * k; i++) { const a = R.r(0, TAU); p.bit(x, y, 1, Math.cos(a) * R.r(.4, 2.6), Math.sin(a) * R.r(.4, 2.6), R.r(1.5, 5), { l: R.r(1.6, 3.6), c: '#ff9a3c', e: 1.3, g: -.25, dr: 1.3, len: .01 }); }
  }
  /** the extra a strong card buys the usual blast: a column that climbs and rolls, burning scraps on smoke trails, smoke that lingers, a skirt of dust */
  private big(x: number, y: number, k: number, ind: boolean) {
    const p = this.a.p, hi = ind ? .4 : 1;
    for (let i = 0; i < 26; i++) { const a = R.r(0, TAU), e = R.f(), v = R.r(1, 4.5) * k; p.puff('fireball', x + Math.cos(a) * .5 * k, y + Math.sin(a) * .5 * k, R.r(.4, 1.2) * k, { vx: Math.cos(a) * v * (1 - e * .7), vy: Math.sin(a) * v * (1 - e * .7), vz: (1.5 + e * 6.5) * k * hi, s: R.r(.18, .4) * k, s1: R.r(.6, 1.15) * k, life: R.r(1, 2.1), delay: R.r(0, .28), ind }); }
    for (let i = 0; i < 18; i++) { const a = R.r(0, TAU), e = R.f(); p.puff('soot', x + Math.cos(a) * e * k, y + Math.sin(a) * e * k, (1 + e * 3) * k * hi, { delay: R.r(.4, 1.6), vx: Math.cos(a) * .7, vy: Math.sin(a) * .7, vz: R.r(1.2, 3.4) * hi, s: R.r(.5, .9) * k, s1: R.r(1.8, 3.2) * k, life: R.r(4, 8), heat: .5, ind }); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + R.r(-.12, .12), v = R.r(7, 13) * k; p.puff('dust', x + Math.cos(a) * .6, y + Math.sin(a) * .6, .1, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: .3, s: .2 * k, s1: .85 * k, life: R.r(.8, 1.5), a: .4, solid: true, delay: R.r(0, .06), c: this.a.w.cover > .3 ? '#d3dcea' : undefined, ind }); }
    for (let i = 0; i < 12 * k; i++) { const a = R.r(0, TAU), v = R.r(3, 9); p.bit(x, y, .7, Math.cos(a) * v, Math.sin(a) * v, R.r(5, 12), { l: R.r(1.4, 2.8), c: '#ff9a44', e: 1.4, len: .022, dr: .15, smoke: 26, bounce: .45 }); }
    for (let i = 0; i < 70 * k; i++) { const a = R.r(0, TAU), v = R.f() * 3.4; p.bit(x + R.r(-1, 1), y + R.r(-1, 1), R.r(1, 3), Math.cos(a) * v, Math.sin(a) * v, R.r(1, 7), { l: R.r(2, 5.5), c: '#ffa040', e: 1.2, g: -.12, dr: 1.1, len: .008 }); }
  }
  /** the front runs on: what lies loose jumps as it passes, dust on dry ground, blades and leaves on grass, spray on water, powder on snow */
  update(g: any, dt: number) {
    const A = this.a; for (const w of this.waves) {
      const t0 = w.t; w.t += dt; if (t0 >= FRONT_T || w.lv !== g.world.level) continue; const R0 = front(t0, w.r), R1 = front(w.t, w.r), left = 1 - t0 / FRONT_T; if (w.n++ % 4 === 0) A.f.add(A.f.fog, w.x, w.y, R1, -.68); /* thins the fog. A wide ring is dear, so not in every frame */
      for (w.due += [12, 20, 32, 48][A.q] * dt / FRONT_T * Math.min(1.3, .5 + w.r / 6); w.due >= 1; w.due--) { const a = R.f() * TAU, c = Math.cos(a), s = Math.sin(a), d = R0 + (R1 - R0) * R.f(); if (g.world.cast(w.x, w.y, c, s, d + .2) < d + .19) continue; /* a wall stands between */ this.lift(g, w.x + c * d, w.y + s * d, c, s, 1.6 + 4.2 * left, d < w.r * 2.1 || R.ch(.25)); }
    }
    if (this.waves.length) this.waves = this.waves.filter((w) => w.t < SWAY);
  }
  private lift(g: any, x: number, y: number, c: number, s: number, v: number, near: boolean) {
    const A = this.a, p = A.p, m = g.world.material(x, y), ind = g.world.indoor(x, y), dust = (col: string | undefined, a: number, s1 = 1) => { for (let i = 0; i < 3; i++) p.bit(x + R.r(-.3, .3), y + R.r(-.3, .3), .06, c * v * R.r(.5, 1.3), s * v * R.r(.5, 1.3), R.r(.8, 2.6), { c: col || '#b7a88e', e: .75, l: R.r(.35, .8), g: 7, dr: 1.4, len: .028, lit: 1 }); if (near) p.puff('dust', x, y, .1, { vx: c * v, vy: s * v, vz: R.r(.5, 1.3), s: .16, s1: R.r(.6, 1) * s1, life: R.r(.6, 1.2), c: col, a, ind, solid: A.q >= 2 }); };
    if (!ind && A.w.cover > .3) { dust('#dfe8f4', .7, 1.2); return; } if (m === T.water) { p.puff('splash', x, y, .08, { vx: c * v * .5, vy: s * v * .5, s: .14, s1: .5, life: .6 }); return; }
    if (!ind && g.weather.wet > .6) { for (let i = 0; i < 3; i++) p.bit(x, y, .05, c * v * R.r(.3, .9), s * v * R.r(.3, .9), R.r(1, 2.4), { c: '#a9bbd8', e: .7, l: .4, g: 9, len: .03, lit: 1 }); return; }
    if (EARTH[m]) dust(EARTH[m], .75, 1.15); else if (ind || !GREEN.has(m)) dust(ind ? '#a89f94' : undefined, PAVED.has(m) ? .5 : .65, .8); else { for (let i = 0; i < 3; i++) p.bit(x + R.r(-.2, .2), y + R.r(-.2, .2), .15, c * v * R.r(.4, 1.1), s * v * R.r(.4, 1.1), R.r(1.4, 3.6), { c: ['#8fb04a', '#6f8f3a', '#c08a3a'][i], e: .8, l: R.r(.7, 1.5), g: 3.2, dr: 1.6, len: .02, lit: 1 }); if (R.ch(.4)) dust('#9c8f6c', .4, .8); }
  }
  /** the four youngest fronts for the grass, as the vertex shader wants them */
  fill(out: Float32Array, ox: number, oy: number, lv: number) { out.fill(0); let n = 0; for (const w of this.waves) { if (w.lv !== lv || n >= 4) continue; const k = clamp(w.r / 4, .35, 1.3) * clamp((SWAY - w.t) / (SWAY - FRONT_T)) ** 1.5; out.set([w.x - ox, w.y - oy, front(w.t, w.r) + Math.max(0, w.t - FRONT_T) * 2.5, k], n++ * 4); } return n; }
  /** the light of the blasts: white for an instant, then a ball of fire that climbs, cools and lights its own smoke from inside */
  light(g: any) {
    for (const b of this.a.booms as Boomed[]) {
      const F = this.a.fuels.list[b.f || 0] as Fuel, id = b.f || 0, long = id ? (F.boom.soot < .3 ? 5.5 : 2.4 / Math.max(.6, Math.min(1.4, F.boom.ball))) : 1.7, w = id ? .4 + .6 * F.boom.white : 1, k = Math.exp(-b.t * 9), e = Math.exp(-b.t * long) * clamp((2.6 - b.t) * 2) * flame(g.t, b.x * .13), i = 6.5 * k * w + (id ? 2.6 * Math.min(1.3, .4 + .6 * F.boom.ball) : 3.2) * e; if (i <= .04) continue;
      const up = rise(b, g), c = id ? F.light.map((v) => clamp(v + (.95 - v) * k * .75 + .06 * e)) : [1, .36 + .2 * e + .4 * k, .08 + .1 * e + .62 * k]; g.fx.light({ x: b.x, y: b.y, z: 1.4 + Math.min(2, b.t * 2.2) + up, ...(up ? { lv: b.lv, base: up } : {}), r: 7 + b.r * 4.5, c, i, still: 'b' + b.x + '_' + b.y, size: .5 + b.t, air: id ? 1 : 2 });
    }
  }
  core = new Float32Array(24); coreC = new Float32Array(24);
  /** the fires that shine into the smoke round them: young blasts first, then the largest fires in sight */
  cores(g: any, ox: number, oy: number, most: number): number {
    const A = this.a; let n = 0; const put = (x: number, y: number, z: number, r: number, c: number[], k: number) => { this.core.set([x - ox, y - oy, z, r], n * 4); this.coreC.set([c[0] * k, c[1] * k, c[2] * k, 0], n * 4); n++; };
    for (let i = A.booms.length - 1; i >= 0 && n < most; i--) { const b = A.booms[i] as Boomed; if (b.t < 0 || b.t > 2.4) continue; const F = A.fuels.list[b.f || 0] as Fuel, k = clamp(b.r / 4, .45, 2.2), e = Math.exp(-b.t * (F.boom.soot < .3 ? 4 : 1.15)) * clamp((2.4 - b.t) * 1.5); put(b.x, b.y, (.7 + Math.min(1.3, b.t * .9)) * k * (b.ind ? .6 : 1) + rise(b, g), (2.2 + 2.6 * clamp(b.t * 2.5)) * k + 1.4, F.light, 1.9 * e * Math.min(1.25, .5 + F.boom.ball * .5)); }
    if (n < most) { const c = A.mid.k > 1 ? A.mid : g.cam || g.player, L: { f: any; w: number }[] = []; for (const f of g.fx.fires) { const d = Math.abs(f.x - c.x) + Math.abs(f.y - c.y); if (d < 32 * A.mid.k && f.r > .3) L.push({ f, w: f.r - d * .02 }); } L.sort((a, b) => b.w - a.w); for (let i = 0; i < L.length && n < most; i++) { const f = L[i].f, F = A.fuels.list[A.fuels.of(f)] as Fuel, k = clamp(f.t / 1.2) * clamp((f.T - f.t) * 3 + .3); put(f.x, f.y, .55 * F.tall, 1.9 + f.r * 1.7, F.light, .95 * k * flame(g.t, f.sd || 0)); } }
    return n;
  }
}
