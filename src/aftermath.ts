// What a broken building does next: cut wires spark, burst pipes spray, glass crunches under feet, and people run from a roof that gives way.
// It listens to `broke`, `giving` and `collapse` and says `live` (a wire that somebody could touch) and `spill` (water on the floor). Hurting anybody is left to others.
// Nothing here is saved. A loaded game keeps its holes, and their wires and pipes stay quiet.
import type { Building } from './api';
import { LH } from './api';
import { go, step } from './actors';
import { CH } from './gfx';
import { hear } from './humans';
import { tread } from './stealth';
import { MARKS } from './tex';
import { R, clamp, hash, hyp, turn } from './util';
import { Scar, stageOf, wasOf } from './damage';

interface Piece { x: number; y: number; d: 'n' | 'w' }
/** a piece of wall with something in it. nx, ny point into the room, `in` is the floor on that side */
interface Spot { id: string; p: Piece; lv: number; stage: number; x: number; y: number; z: number; nx: number; ny: number; in: [number, number]; b: number }
interface Wire extends Spot { /** when it dies on its own */ end: number; /** the next pop, how many are left in this burst, and how long the last one glows */ next: number; left: number; glow: number }
interface Pipe extends Spot { t: number; say: number; wet: number; by: any; /** where the water lands */ lx: number; ly: number }
/** somebody who does something else for a moment. run: on their way out, flinch: arms up, then a look */
interface Moved { o: any; lv: number; k: 'run' | 'flinch'; t: number; end: number; tx: number; ty: number; was: any; own: boolean }
interface Bang { x: number; y: number; lv: number; r: number; roof: boolean; /** how many pieces */ n?: number }

/** one in five walls of a house has a wire in it */ const WIRED = 0.2;
/** how many of them have a pipe, by what they are made of */ const PIPED: Record<string, number> = { brick: 0.11, concrete: 0.11, stone: 0.11, plaster: 0.11, wood: 0.04, metal: 0.04 };
/** live wires in the whole world, sparks at once, and metres to the player */ const WIRES = 40, SPARKS = 4, NEAR = 26;
const PIPES = 8, /** seconds a pipe runs */ RUN = 40, /** litres a second at full pressure */ FLOW = 2;
/** when the puddle grows, and how wide it is then */ const POOL = [[1.5, 0.9], [8, 1.3], [18, 1.7], [30, 2.1]];
const ARMS = { hr: [0.26, -0.13, 1.66], hl: [0.26, 0.13, 1.66], crouch: 0.5, lean: 0.24, head: [0, -0.35] };
/** where the end of a wire or a pipe sticks out: at the edge of a hole, or just over the rubble once the wall is gone */ const height = (stage: number, k: number) => (stage >= Scar.Open ? 0.7 + k * 0.3 : 0.9 + k * 0.6);

export class Aftermath {
  /** wires that are live right now */ wires: Wire[] = [];
  /** pipes that are running */ pipes: Pipe[] = [];
  /** how often people were startled, for tests */ shocks = 0;
  /** pieces that had their wire or pipe, so that the next blow on the same hole does not start it again */ private had = new Map<string, Spot>();
  private said: [string, any][] = []; private near: Wire[] = []; private bang: Bang | null = null; private calm = 0; private tick = 0; private jolt = 0; private hum = false;
  private glass: number[][] = []; private glassT = 0; private feet = new WeakMap<object, number>(); private moved: Moved[] = [];
  /** who is on the way back to a seat or to their work */ private seats: { o: any; was: any; end: number }[] = [];

  constructor(private g: any) {
    const on = (e: string, f: (e: any) => void) => g.bus.on(e, (q: any) => { if (this.on) f(q); });
    on('broke', (e) => this.broke(e)); on('giving', (e) => this.giving(e)); on('glass', () => { this.glassT = 0; });
    on('collapse', (e) => this.scare({ x: e.x, y: e.y, lv: e.lv, r: 14 + Math.sqrt(e.n) * 1.5, roof: true }));
    on('step', (e) => { if (this.onGlass(e.x, e.y)) { g.sound.play('step.glass', { x: e.x, y: e.y, vol: e.crouch ? 0.35 : e.run ? 1 : 0.7 }); g.noise(e.x, e.y, (e.crouch ? 1.4 : e.run ? 11 : 4.6) * Math.max(tread('brokenglass'), tread(e.mat)), 'step'); } });
  }
  private get on() { const B = this.g.breaking; return !!B && B.life !== false; }
  reset() { if (this.hum) this.g.sound.loop('burst', 'river', null); this.wires = []; this.pipes = []; this.near = []; this.said = []; this.glass = []; this.moved = []; this.seats = []; this.had.clear(); this.bang = null; this.hum = false; this.calm = this.tick = this.glassT = this.jolt = 0; }

  // ---------- what is in the walls ----------
  private broke(e: any) {
    const g = this.g, w = g.world, p: Piece = e.piece; if (e.what !== 'edge' || !p || e.stage < Scar.Hole) return;
    if (e.stage >= Scar.Open && (e.by === 'blast' || e.by === 'car')) this.scare({ x: e.x, y: e.y, lv: e.lv, r: e.by === 'blast' ? 12 : 9, roof: false });
    const scar = w.scar(p.x, p.y, p.d); if (stageOf(scar) > Scar.Open || e.building === null || e.stuff === 'glass' || wasOf(scar) !== 1) return;
    const id = p.x + ',' + p.y + p.d + w.tag, old = this.had.get(id); if (old && old.stage < e.stage) { for (const q of [old, ...this.wires, ...this.pipes]) if (q.id === id) { q.stage = e.stage; q.z = height(e.stage, hash(p.x, p.y, 613)); } return; }
    const h = hash(p.x, p.y, (p.d === 'n' ? 611 : 612) + e.lv * 7), wire = h < WIRED; if (wire ? !g.power : h < 1 - (PIPED[e.stuff] || 0)) return;
    const a: [number, number] = [p.x, p.y], b: [number, number] = p.d === 'n' ? [p.x, p.y - 1] : [p.x - 1, p.y], s = w.indoor(...a) ? 1 : w.indoor(...b) ? -1 : 0; if (!s) return;
    const k = hash(p.x, p.y, 613), nx = p.d === 'w' ? s : 0, ny = p.d === 'n' ? s : 0, spot: Spot = { id, p, lv: e.lv, stage: e.stage, x: e.x, y: e.y, z: height(e.stage, k), nx, ny, in: s > 0 ? a : b, b: e.building };
    this.had.set(id, spot); if (wire) this.cut(spot, k); else this.burst(spot, e.who ?? null);
  }
  private cut(s: Spot, k: number) {
    const was = this.wires.findIndex((w) => w.id === s.id); if (was >= 0) this.wires.splice(was, 1); else this.say('live', { id: s.id, x: s.x, y: s.y, lv: s.lv, on: true });
    if (this.wires.length >= WIRES) this.dead(this.wires.shift()!); this.wires.push({ ...s, end: this.g.t + 120 + k * 180, next: this.g.t + 0.2, left: 5, glow: 0 }); this.tick = 0;
  }
  private burst(s: Spot, by: any) {
    const w = this.g.world; let r = 0.4; for (let q = 0.6; q <= 1.3; q += 0.1) { if (!w.solid(s.x + s.nx * q, s.y + s.ny * q) || w.blocked(s.x + s.nx * q, s.y + s.ny * q, 0.1)) break; r = q; }
    this.pipes = this.pipes.filter((q) => q.id !== s.id); if (this.pipes.length >= PIPES) this.pipes.shift(); this.pipes.push({ ...s, t: 0, say: 0, wet: 0, by, lx: s.x + s.nx * r, ly: s.y + s.ny * r }); this.tick = 0;
  }
  /** Events wait for the next frame: a wall may break while the world is on another level. */
  private say(e: string, q: any) { this.said.push([e, q]); }
  private dead(w: Wire) { this.say('live', { id: w.id, x: w.x, y: w.y, lv: w.lv, on: false }); }
  /** is the hole still there: not mended, and the house has not come down on it */
  private there(s: Spot): 'yes' | 'whole' | 'down' { const w = this.g.world, k = stageOf(w.at(s.lv, () => w.scar(s.p.x, s.p.y, s.p.d))), f = w.fallen(...s.in); return !k ? 'whole' : k > Scar.Open || (f >= 0 && f <= s.lv) ? 'down' : 'yes'; }
  /** metres to add to a height on this level, or null where it cannot be seen: below the player, or over their head in the same house */
  private up(s: Spot): number | null { const w = this.g.world, P = this.g.player, n = s.lv - w.level; return !n ? 0 : n < 0 || w.level < 0 || w.building(P.x, P.y)?.id === s.b ? null : n * LH; }

  update(dt: number) {
    const g = this.g; if (!this.on) { if (this.wires.length || this.pipes.length || this.moved.length || this.seats.length) { const L = this.wires; for (const m of this.moved) this.back(m); this.reset(); for (const w of L) this.dead(w); this.flush(); } return; }
    if ((this.tick -= dt) <= 0) { this.tick = 0.5; this.check(); }
    for (const w of this.near) this.spark(w);
    if (this.pipes.length) this.water(dt);
    if ((this.glassT -= dt) <= 0) { this.glassT = 0.5; this.sweep(); } if (this.glass.length) this.others();
    if (this.bang && g.t >= this.calm) { const b = this.bang; this.bang = null; this.calm = g.t + 1.1; if (!g.cut) this.startle(b); } else if (this.bang && !this.bang.roof) this.bang = null;
    if (this.moved.length) this.moving(dt); if (this.seats.length) this.seats = this.seats.filter((q) => this.sit(q));
    if (this.said.length) this.flush();
  }
  private flush() { const L = this.said; this.said = []; for (const [e, q] of L) this.g.bus.emit(e, q); }
  /** twice a second: what was mended, buried or has run out, and which wires are close enough to be seen */
  private check() {
    const g = this.g, P = g.player; if (!this.had.size) return; const bad = new Set<string>(); for (const [id, s] of this.had) { const k = this.there(s); if (k === 'yes') continue; bad.add(id); if (k === 'whole') this.had.delete(id); }
    this.wires = this.wires.filter((w) => { if (g.power && g.t < w.end && !bad.has(w.id)) return true; this.dead(w); return false; });
    this.pipes = this.pipes.filter((p) => !bad.has(p.id));
    const far = (w: Wire) => hyp(w.x - P.x, w.y - P.y); this.near = this.wires.filter((w) => far(w) < NEAR && this.up(w) !== null).sort((a, b) => far(a) - far(b)).slice(0, SPARKS);
  }
  private spark(w: Wire) {
    const g = this.g, up = this.up(w); if (up === null) return; const x = w.x + w.nx * 0.25, y = w.y + w.ny * 0.25, z = w.z + up;
    if (g.t >= w.next) {
      const big = R.ch(0.3); g.fx.burst('spark', x, y, z, big ? 22 : 9, { a: Math.atan2(w.ny, w.nx), sp: big ? 3.8 : 2.4, up: big ? 2.6 : 1.6, life: 0.5 }); w.glow = g.t + (big ? 0.09 : 0.05);
      if (big || R.ch(0.4)) g.sound.play('fire.hit', { x: w.x, y: w.y, vol: big ? 0.4 : 0.22, pitch: R.r(1.9, 2.6) });
      if (big && g.t > this.jolt && !up) { this.jolt = g.t + 2.5; g.lamps?.jolt?.(w.x, w.y, 6, g.t, 0.25); }
      if (--w.left > 0) w.next = g.t + R.r(0.04, 0.13); else { w.left = R.i(2, 7); w.next = g.t + R.r(0.7, 4.5); }
    }
    const k = [0, 0.3, 1][g.settings.flash ?? 2] ?? 1; if (g.t < w.glow && k) g.fx.light({ x: x + w.nx * 0.2, y: y + w.ny * 0.2, z, r: 6.5, c: [0.62, 0.8, 1], i: 4 * k, size: 0.1, ...(w === this.near[0] && !up ? {} : { sh: 0 }) });
  }
  private water(dt: number) {
    const g = this.g, w = g.world, P = g.player; let best: Pipe | null = null, bd = 30;
    for (const p of this.pipes) {
      p.t += dt; const k = clamp((RUN - p.t) / 8) * (0.85 + 0.15 * Math.sin(g.t * 9 + p.x)), up = this.up(p), d = hyp(p.x - P.x, p.y - P.y);
      if ((p.say += dt) >= 0.25) { this.say('spill', { what: 'water', x: p.lx, y: p.ly, lv: p.lv, n: +(p.say * FLOW * k).toFixed(3), by: p.by }); p.say = 0; }
      if (p.wet < POOL.length && p.t > POOL[p.wet][0]) { const a = hash(p.p.x, p.p.y, 620 + p.wet) * 6.283, o = p.wet ? 0.45 : 0, x = p.lx + Math.cos(a) * o, y = p.ly + Math.sin(a) * o, size = POOL[p.wet++][1]; w.at(p.lv, () => { if (w.solid(x, y) && !w.blocked(x, y, 0.1)) w.mark('puddle', x, y, size, a); }); }
      if (up === null || d > 30) continue; if (d < bd) { bd = d; best = p; }
      const a = Math.atan2(p.ny, p.nx), n = dt * 120 * k; if (g.fx.ps.length < 900) {
        g.fx.burst('splash', p.x + p.nx * 0.12, p.y + p.ny * 0.12, p.z + up, Math.floor(n + R.f()), { a, sp: 1 + 3.2 * k, up: 1.3 * k, life: 0.6, s: 0.075, c: '#d3e6fb' });
        if (R.ch(dt * 4.5 * k)) g.fx.burst('steam', p.x + p.nx * 0.5, p.y + p.ny * 0.5, p.z + up - 0.2, 2, { a, sp: 0.9, up: 0.2, life: 0.7, s: 0.06, c: '#c8d6e6' });
        if (R.ch(dt * 20 * k)) g.fx.burst('splash', p.lx + R.r(-0.3, 0.3), p.ly + R.r(-0.3, 0.3), 0.06 + up, 3, { sp: 0.9, up: 1.1, life: 0.35, s: 0.05, c: '#d3e6fb' });
      }
    }
    this.pipes = this.pipes.filter((p) => p.t < RUN); if (best && best.t >= RUN) best = null;
    if (best || this.hum) g.sound.loop('burst', 'river', best && { x: best.x, y: best.y, vol: 0.55 * clamp((RUN - best.t) / 8), pitch: 1.5 }); this.hum = !!best;
  }

  // ---------- glass underfoot ----------
  /** the broken glass around the player, read twice a second so that a step only looks at a few places */
  private sweep() {
    const g = this.g, w = g.world, P = g.player, n = MARKS.indexOf('brokenglass'); this.glass = [];
    for (let cy = Math.floor((P.y - 16) / CH); cy <= (P.y + 16) / CH; cy++) for (let cx = Math.floor((P.x - 16) / CH); cx <= (P.x + 16) / CH; cx++) { const L = w.marks[cx + ',' + cy + w.tag]; if (L) for (let i = 0; i < L.length; i += 5) if (L[i] === n) { const x = cx * CH + L[i + 1] / 16, y = cy * CH + L[i + 2] / 16; if (hyp(x - P.x, y - P.y) < 18) this.glass.push([x, y, L[i + 3] / 20 + 0.12]); } }
  }
  private onGlass(x: number, y: number) { for (const q of this.glass) if (hyp(q[0] - x, q[1] - y) < q[2]) return true; return false; }
  /** Everybody else, once for each step they take. Foes hear people, guards hear foes, and nobody goes to look for what their own kind does. */
  private others() {
    const g = this.g, P = g.player; for (const k of ['foes', 'people', 'animals'] as const) for (const o of g[k]) {
      if (o.dead || o.z > 0.5 || o.riding || hyp(o.x - P.x, o.y - P.y) > 16) continue; const n = Math.floor((o.ph || 0) / Math.PI), was = this.feet.get(o); if (n === was) continue; this.feet.set(o, n); if (was === undefined || !this.onGlass(o.x, o.y)) continue;
      g.sound.play('step.glass', { x: o.x, y: o.y, vol: o.crouch ? 0.3 : o.run ? 0.8 : 0.55 }); const r = o.crouch ? 2.7 : o.run ? 14 : 7; if (k === 'foes') hear(g, o.x, o.y, r, 'glass'); else if (k === 'people' && !o.fi) g.noise(o.x, o.y, r, 'glass');
    }
  }

  // ---------- people ----------
  /** About a second before a roof comes down. Whoever notices runs for the nearest place it will not hit. */
  private giving(e: { b: Building; lv: number; tiles: [number, number, number][] }) {
    const g = this.g, w = g.world; if (g.cut) return; const over = new Map<string, number>(e.tiles.map((t) => [t[0] + ',' + t[1], t[2]])), under = (x: number, y: number, l: number) => { const f = over.get(Math.floor(x) + ',' + Math.floor(y)); return f !== undefined && f <= l; };
    let cry = 0; g.floors.each((l: number) => { for (const k of ['people', 'foes', 'animals'] as const) for (const o of [...g[k]]) {
      if (o.dead || o.riding || o.ally || o.st === 'chase' || !under(o.x, o.y, l) || this.out(o)) continue; if (R.ch(o.m === 'sleep' ? 0.7 : k === 'foes' ? 0.45 : 0.18)) continue; const to = this.exit(o.x, o.y, (x, y) => under(x, y, l)); if (!to) continue;
      this.run(o, k, l, to[0], to[1], 1.6 + hyp(to[0] - o.x, to[1] - o.y) / 4, false); if (k === 'people' && l === w.level && cry++ < 2) g.sound.play('man.run', { x: o.x, y: o.y, pitch: o.pitch });
    } });
    const x = e.b.x + e.b.w / 2, y = e.b.y + e.b.h / 2; if (e.lv === w.level) g.folk?.fright?.(x, y, hyp(e.b.w, e.b.h) / 2 + 3, 1);
  }
  /** the nearest place in a straight line where nothing falls */
  private exit(x: number, y: number, bad: (x: number, y: number) => boolean): [number, number] | null {
    const w = this.g.world; let best: [number, number] | null = null, bd = 9; for (let i = 0; i < 16; i++) { const c = Math.cos(i * 0.3927), s = Math.sin(i * 0.3927); for (let d = 0.6; d < bd; d += 0.4) { const X = x + c * d, Y = y + s * d; if (bad(X, Y)) continue; if (w.solid(X, Y) && w.clearWalk(x, y, X, Y)) { const f = d + 0.9; bd = d; best = w.solid(x + c * f, y + s * f) && w.clearWalk(x, y, x + c * f, y + s * f) ? [x + c * f, y + s * f] : [X, Y]; } break; } } return best;
  }
  /** people who are not free to run: in a fight for their life, or in the hands of a scene or a module */
  private out(o: any) { return o.m === 'run' || o.m === 'down' || o.yield || o.resident || o.mode === 'flee' || o.lawMode !== undefined || this.moved.some((m) => m.o === o && m.k === 'run'); }
  private run(o: any, k: 'people' | 'foes' | 'animals', lv: number, tx: number, ty: number, secs: number, home: boolean) {
    const g = this.g, i = this.moved.findIndex((m) => m.o === o); if (i >= 0) this.back(this.moved.splice(i, 1)[0]);
    if (k === 'animals') { o.flee = Math.max(o.flee || 0, secs); o.fx = o.x * 2 - tx; o.fy = o.y * 2 - ty; if (lv === g.world.level) return; }
    if (k === 'people' && o.fi && lv === g.world.level) { if (o.mode === 'sit' || o.m === 'sleep') { o.mode = 'stand'; o.pose = undefined; } o.m = 'run'; o.tgt = null; o.fx = o.x * 2 - tx; o.fy = o.y * 2 - ty; o.mT = g.t + secs; return; }
    // somebody without a place of their own in the list of moves is walked by this file: foes, companions, and everybody on another level
    const own = k !== 'people' || o.fi || o.mode === 'follow' || o.mode === 'wait' || lv !== g.world.level, was = { mode: o.mode, tx: o.tx, ty: o.ty, tl: o.tl, a: o.a, pose: o.pose, x: o.x, y: o.y, home, st: o.st }; if (!own) { o.mode = 'flee'; o.tx = tx; o.ty = ty; o.tl = undefined; o.pose = undefined; o.path = null; }
    this.moved.push({ o, lv, k: 'run', t: 0, end: secs, tx, ty, was, own });
  }
  /** Something loud broke. Many pieces at once are one fright in their middle, and a roof counts for more than a wall. */
  private scare(b: Bang) { const c = this.bang; if (!c || (b.roof && !c.roof)) { this.bang = { ...b, n: 1 }; return; } if (c.roof && !b.roof) return; c.x += (b.x - c.x) / ++c.n!; c.y += (b.y - c.y) / c.n!; c.r = Math.min(28, Math.max(c.r, b.r + hyp(b.x - c.x, b.y - c.y))); }
  private startle(b: Bang) {
    const g = this.g, w = g.world; let cry = 0; this.shocks++; if (b.lv === w.level) g.folk?.fright?.(b.x, b.y, b.r, 1);
    g.floors.each((l: number) => {
      const r = b.r * 0.6 ** Math.abs(l - b.lv); if (r < 4) return;
      for (const a of g.animals) if (!a.dead && !a.ally && !(a.mad > 0) && hyp(a.x - b.x, a.y - b.y) < r) { a.flee = R.r(2, 4.5); a.fx = b.x; a.fy = b.y; }
      for (const o of g.people) {
        const d = hyp(o.x - b.x, o.y - b.y); if (d > r || o.dead || o.riding || this.out(o)) continue; const near = d / r + R.r(-0.15, 0.15), a = Math.atan2(o.y - b.y, o.x - b.x), stay = o.mode === 'follow' || o.mode === 'wait' || o.side === 'player' || o.m === 'fight' || o.m === 'bell';
        if (near < (b.roof ? 0.5 : 0.35) && !stay) { let t: [number, number] | null = null; for (const q of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) for (const f of [9, 5, 3]) if (!t && w.solid(o.x + Math.cos(a + q) * f, o.y + Math.sin(a + q) * f) && w.clearWalk(o.x, o.y, o.x + Math.cos(a + q) * f, o.y + Math.sin(a + q) * f)) t = [o.x + Math.cos(a + q) * f, o.y + Math.sin(a + q) * f]; if (t) { this.run(o, 'people', l, t[0], t[1], R.r(4, 7), true); if (l === w.level && cry++ < 2) g.sound.play('man.run', { x: o.x, y: o.y, pitch: o.pitch }); continue; } }
        if (o.mode === 'sit' || o.mode === 'work' || o.m === 'sleep') continue; if (o.fi) { if (o.m === 'fight' && near > 0.5) continue; o.stag = Math.max(o.stag || 0, 0.45); o.pose = ARMS; continue; }
        const i = this.moved.findIndex((m) => m.o === o); if (i >= 0) this.back(this.moved.splice(i, 1)[0]); this.moved.push({ o, lv: l, k: 'flinch', t: 0, end: o.mode === 'stand' ? R.r(2.2, 4) : 0.5, tx: b.x, ty: b.y, was: { pose: o.pose, noLook: o.noLook }, own: false }); o.pose = ARMS; if (o.mode === 'stand') o.noLook = true;
        if (l === w.level && cry++ < 2) g.sound.play('man.what', { x: o.x, y: o.y, pitch: o.pitch });
      }
    });
  }
  private moving(dt: number) {
    const g = this.g; this.moved = this.moved.filter((m) => {
      const o = m.o; m.t += dt; if (o.dead || o.gone) return false; let on = m.t < m.end;
      if (m.k === 'flinch') { if (m.t > 0.45 && o.pose === ARMS) o.pose = m.was.pose; if (o.mode === 'stand' && m.t > 0.3) o.a = turn(o.a, Math.atan2(m.ty - o.y, m.tx - o.x), dt * 6); }
      else if (!m.own) on &&= o.mode === 'flee' && o.tx === m.tx;
      else g.floors.on(m.lv, () => { if (!g.people.includes(o) && !g.foes.includes(o) && !g.animals.includes(o)) { on = false; return; } if (hyp(m.tx - o.x, m.ty - o.y) < 0.35) { o.amp = 0; return; } if (o.stag > 0) return; o.wx = o.wy = 0; go(g, o, m.tx, m.ty, 4, dt, 14); step(g, o, dt, 14); o.run = 1; });
      if (!on) this.back(m); return on;
    });
  }
  /** back on the chair, or at work, once they have arrived. False when there is nothing left to wait for */
  private sit(q: { o: any; was: any; end: number }) { const { o, was } = q; if (o.dead || this.g.t > q.end || o.tx !== was.x) return false; if (o.mode === 'walk') return true; if (o.mode === 'stand' && hyp(o.x - was.x, o.y - was.y) < 0.8) { o.x = was.x; o.y = was.y; o.a = was.a; o.mode = was.mode; o.pose = was.pose; } return false; }
  /** it is over: they go back to what they were doing, where that still makes sense */
  private back(m: Moved) {
    const o = m.o, s = m.was; if (o.dead) return; if (m.k === 'flinch') { if (o.pose === ARMS) o.pose = s.pose; if (o.noLook === true) o.noLook = s.noLook; return; }
    if (m.own || o.mode !== 'flee' || o.tx !== m.tx) return; o.path = null; if (s.mode === 'walk') { o.mode = 'walk'; o.tx = s.tx; o.ty = s.ty; o.tl = s.tl; } else { o.mode = 'stand'; o.tx = o.ty = undefined; if (s.home) { o.mode = 'walk'; o.tx = s.x; o.ty = s.y; o.ta = s.a; if (s.mode !== 'stand') this.seats.push({ o, was: s, end: this.g.t + 30 }); } }
  }
}
