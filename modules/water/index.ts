// Water people can use: a swell on every river and lake, swimming, and boats. swim.ts and boat.ts hold the rules, look.ts the pictures, this file joins them to the game.
import type { Game, Module, Person } from '../../src/api';
import * as pix from '../../src/pix';
import { T } from '../../src/tex';
import { R, clamp, damp, hash, hyp, turn, mix3 } from '../../src/util';
import { Sea, openness } from '../../src/waves';
import { BOATS, IDLE, lie, plane, ride, sail, type Helm, type Ride, type Water as Under } from './boat';
import { drawBoat, drawSwimmer } from './look';
import { drowning, enter, swim, swimmer, type Splash } from './swim';
import { Wade, taken as carried } from './wade';
import { Flow, KIND } from './flow';
import type { Boat, BoatDef, Options } from './types';
export type * from './types';

pix.KEYS['water.dive'] = ['B', 'Ctrl']; pix.KEYS['water.out'] = ['A', 'E'];
/** which way in the world a push of the stick goes */ const isoDir = (x: number, y: number) => [(x + y) * Math.SQRT1_2, (y - x) * Math.SQRT1_2];
const FOAM = '#dbe8ec', BLUE = '#7fd4e8', /** boats this near are alive */ NEAR = 70;

export type Water = Module & {
  /** what it was made with. A change of `swim` counts at once */ options: Options;
  sea: Sea; boats: Boat[]; /** kinds by name, the engine's and the game's */ kinds: Record<string, BoatDef>;
  /** metres of water here, 0 on land */ depth(x: number, y: number): number;
  /** metres above still water right now */ wave(x: number, y: number): number;
  /** puts a boat somewhere. The same id again gives the boat that is there already */ add(kind: string, x: number, y: number, o?: Partial<Boat>): Boat; remove(id: string): void;
  board(b: Boat): void; leave(): void; /** the boat the player is in */ readonly aboard: Boat | null;
  /** how the player is in the water: none, wade, swim or dive */ readonly mode: string; /** 0 to 1 */ readonly air: number;
  /** somebody else, or a test, takes the helm; null gives it back */ helm(h: Helm | null): void;
  /** the water that flows: sources, pumps, floods and tides. null without the option `flow` */ flow: Flow | null;
};

export function water(opt: Options = {}): Water {
  const kinds: Record<string, BoatDef> = { ...BOATS, ...opt.boats }, sea = new Sea(), s = swimmer(), rides = new Map<string, Ride>();
  let G!: Game, boats: Boat[] = [], taken: Record<string, 1> = {}, cur: Boat | null = null, resume: string | null = null, crew: Person[] = [], other: Helm | null = null, since = 0, push = 0, wake = 0, spray = 0, scan = 0, noise = 0, bumped = 0, told = false, look = { x: 0, y: 0 };
  const live = (b: Boat) => { let q = rides.get(b.id); if (!q) rides.set(b.id, (q = ride())); return q; }, W = () => G.world as any, wet = (x: number, y: number) => G.world.material(x, y) === T.water;
  /** may the player go into the water here and now? */ const able = () => (typeof opt.swim === 'function' ? opt.swim(G) : opt.swim !== false);
  const bed = (d: number, x: number, y: number) => Math.max(0.05, opt.depth ? opt.depth(d, x, y) : Math.min(4, 0.3 + d * 0.42)); let flow: Flow | null = null;
  const depth = (x: number, y: number) => { const w = wet(x, y); if (flow) { const d = flow.at(x, y).depth; if (!w) return d; if (d) return Math.max(0.05, d); } return w ? bed(G.world.shore(x, y), x, y) : 0; };
  /** enough water for a hull: open water, or a flooded street */ const floats = (x: number, y: number) => wet(x, y) || (!!flow && flow.at(x, y).depth > 0.45);
  /** the swell alone; a flood in the streets only ripples */ const swell = (x: number, y: number, d = 1) => (G.world.level ? 0 : sea.height(x, y, wet(x, y) ? openness(G.world.shore(x, y)) : 0.12 * Math.min(1, d)));
  const wave = (x: number, y: number) => (flow ? flow.surface(x, y) + swell(x, y, flow.surface(x, y)) : swell(x, y)), gift = () => opt.gift?.(G) || { swim: 1, breath: 1 };
  const drops = (x: number, y: number, n: number, sp = 1.6, up = 1.8, a?: number) => G.fx.burst('glass', x, y, 0.08, n, { c: FOAM, sp, up, a, life: 0.6 }), slosh = (x: number, y: number, vol: number, pitch = 1) => G.sound.play('step.water', { x, y, vol, pitch });

  /** pushes a swimmer out of walls and hulls */
  const round = (X: number, Y: number, r: number) => { const q = W().slide(X, Y, r, { fly: true }); let { x, y, hit } = q; if (!G.world.level && s.down < 0.7) for (const b of boats) if (hyp(b.x - x, b.y - y) < 9) for (const o of spots(b, kinds[b.kind])) { const dx = x - o.x, dy = y - o.y, l = hyp(dx, dy) || 0.01; if (l < o.r + r) { x = o.x + (dx / l) * (o.r + r); y = o.y + (dy / l) * (o.r + r); hit = true; } } return { x, y, hit }; };

  // ---------- in the water ----------
  function dipIn(x: number, y: number, vx: number, vy: number) {
    const p = G.player as any, d = depth(x, y); enter(s, x, y, vx, vy, d); p.x = x; p.y = y; p.crouch = false; p.burn = 0; p.anim = { k: 'none', t: 0, d: 1 };
    p.vehicle = { uid: 'water', kind: 'swim', closed: false, name: '', speed: 0, top: 4, afloat: true, hands: true, seat: { x, y, z: 0, a: p.a } };
    for (const f of G.foes as any[]) f.hold = false; const v = hyp(vx, vy); drops(x, y, 5 + v * 3, 1 + v * 0.3); slosh(x, y, 0.4 + v * 0.1, 0.9); sea.ring(x, y, 0.5 + v * 0.06); G.bus.emit('swim', { in: true });
  }
  function landed() { const p = G.player as any; p.vehicle = null; p.vx = s.vx; p.vy = s.vy; p.unseen = Math.min(p.unseen, 0.1); s.mode = 'none'; drops(s.x, s.y, 5, 0.8, 0.8); G.bus.emit('swim', { in: false }); }
  function swimming(dt: number) {
    const p = G.player as any, i = G.input as any, [mx, my] = isoDir(i.lx, i.ly), fast = i.a('sprint') && p.stam > 2 && hyp(i.lx, i.ly) > 0.3, busy = p.down || !!G.cut || (G.ui.screen && !G.ui.screen.live);
    if (flow) { const w = flow.at(s.x, s.y), k = (s.mode === 'wade' ? carried(w.depth, hyp(w.vx, w.vy)) : 1) * (opt.flow!.push ?? 1); if (k && (w.vx || w.vy)) { const q = round(s.x + w.vx * k * dt, s.y + w.vy * k * dt, 0.3); s.x = q.x; s.y = q.y; } }
    const evs = swim(s, busy ? { x: 0, y: 0, down: false, fast: false } : { x: mx, y: my, down: i.a('crouch'), fast }, { depth, slide: round }, gift(), dt), v = hyp(s.vx, s.vy);
    p.stam = clamp(p.stam + (fast && v > 1 ? -9 : 14) * dt, 0, p.stamMax); p.x = s.x; p.y = s.y; p.vx = s.vx; p.vy = s.vy; if (v > 0.25 && !busy) p.a = turn(p.a, Math.atan2(s.vy, s.vx), dt * 5); const V = p.vehicle; V.speed = v; V.seat = { x: s.x, y: s.y, z: 0, a: p.a };
    for (const e of evs) splash(e, v); if (flow && s.mode !== 'none' && s.deep < 0.9 && !wet(s.x, s.y)) s.mode = 'none'; if (s.mode === 'dive') { p.unseen = Math.max(p.unseen, 0.3); if (R.ch(dt * 3)) sea.ring(s.x + R.r(-0.2, 0.2), s.y + R.r(-0.2, 0.2), 0.16, 0.5); }
    const hurt = drowning(s); if (hurt && !p.down) G.hurtPlayer((hurt * dt) / 0.15, null, 'drown'); // whoever rides or swims takes 15 percent of a blow; there is no hiding from this one
    if (s.mode === 'none') { const q = G.world.slide(s.x, s.y, p.r); p.x = q.x; p.y = q.y; landed(); }
  }
  function splash(e: Splash, v: number) {
    const x = s.x, y = s.y; if (e === 'stroke' && s.mode !== 'dive') { sea.ring(x, y, 0.2 + v * 0.07); if (v > 1.4 || s.mode === 'wade') { drops(x, y, 2 + v, 0.8, 0.9); slosh(x, y, 0.14 + v * 0.07, s.mode === 'wade' ? 1.1 : 0.85); G.noise(x, y, v > 2.2 ? 8 : 3, 'step'); } }
    else if (e === 'under') { sea.ring(x, y, 0.8); drops(x, y, 8, 1.1, 1.4); slosh(x, y, 0.5, 0.7); } else if (e === 'up' || e === 'gasp') { sea.ring(x, y, 0.7); drops(x, y, 9, 1.2, 1.2); slosh(x, y, 0.45, 1.15); if (e === 'gasp') G.fx.rumble(0.2, 0.5, 200); } else if (e === 'drown') G.fx.rumble(0.7, 0.7, 400);
  }

  // ---------- boats ----------
  const spots = (b: Boat, d: BoatDef, x = b.x, y = b.y, a = b.a) => { const n = Math.max(2, Math.ceil(d.L / d.W)), r = d.W * 0.46, c = Math.cos(a), k = Math.sin(a); return Array.from({ length: n }, (_, i) => { const o = (i / (n - 1) - 0.5) * (d.L - r * 2); return { x: x + c * o, y: y + k * o, r }; }); };
  /** pushes a hull off the banks, out of walls and away from other boats */
  function keep(b: Boat, d: BoatDef, X: number, Y: number, a: number) {
    let x = X, y = Y; for (let it = 0; it < 3; it++) { let moved = false; const off = (dx: number, dy: number) => { x += dx; y += dy; moved = true; };
      for (const q of spots(b, d, x, y, a)) { const w = W().slide(q.x, q.y, q.r, { fly: true }); if (w.hit) { off(w.x - q.x, w.y - q.y); break; }
        let best = 0, bx = 0, by = 0; for (let j = Math.floor(q.y - q.r); j <= q.y + q.r; j++) for (let i = Math.floor(q.x - q.r); i <= q.x + q.r; i++) { if (floats(i + 0.5, j + 0.5)) continue; const cx = clamp(q.x, i, i + 1), cy = clamp(q.y, j, j + 1), dx = q.x - cx, dy = q.y - cy, l = hyp(dx, dy); if (q.r - l > best) { best = q.r - l; if (l > 0.01) { bx = dx / l; by = dy / l; } else { const c = Math.cos(b.a), n = Math.sin(b.a), t = (q.x - x) * c + (q.y - y) * n > 0 ? -1 : 1; bx = c * t; by = n * t; } } } if (best > 0.001) { off(bx * best, by * best); break; }
        for (const o of boats) { if (o === b || hyp(o.x - x, o.y - y) > 12) continue; for (const e of spots(o, kinds[o.kind])) { const dx = q.x - e.x, dy = q.y - e.y, l = hyp(dx, dy) || 0.01, over = q.r + e.r - l; if (over > 0.001) { off((dx / l) * over, (dy / l) * over); break; } } } }
      if (!moved) break; }
    const hit = hyp(x - X, y - Y); return { x, y, hit, nx: hit ? (x - X) / hit : 0, ny: hit ? (y - Y) / hit : 0 };
  }
  const under = (b: Boat): Under => ({ wave, keep: (x, y, a) => keep(b, kinds[b.kind], x, y, a) });
  function add(kind: string, x: number, y: number, o: Partial<Boat> = {}): Boat { if (!kinds[kind]) throw new Error('water: no boat called ' + kind); const id = o.id ?? `${kind}:${Math.round(x)},${Math.round(y)}`, old = boats.find((b) => b.id === id); if (old) return old; const b: Boat = { col: Math.floor(hash(Math.round(x), Math.round(y), 77) * 9), a: 0, ...o, id, kind, x, y }; boats.push(b); return b; }
  function board(b: Boat) {
    const p = G.player as any, d = kinds[b.kind], fresh = !b.used; if (cur) leave(); if (p.vehicle && s.mode === 'none') return; if (s.mode !== 'none') { s.mode = 'none'; drops(p.x, p.y, 8); } cur = b; b.used = true; delete b.moored; since = 0; look = { x: 0, y: 0 }; p.crouch = false;
    p.vehicle = { uid: 'boat:' + b.id, kind: 'boat', closed: false, name: b.name || d.name, speed: 0, top: d.top, afloat: true, seat: { x: b.x, y: b.y, z: 0, a: b.a } };
    crew = G.people.filter((q: any) => q.mode === 'follow' && !q.dead && !q.riding && hyp(q.x - b.x, q.y - b.y) < 10).slice(0, d.seats); for (const q of crew as any[]) q.riding = 'boat:' + b.id; live(b).vz -= 0.5; G.sound.play('step.wood', b); slosh(b.x, b.y, 0.3); if (d.noise) G.sound.play('car.start', { x: b.x, y: b.y, vol: 0.6, pitch: 1.2 }); G.bus.emit('boatIn', { boat: b, fresh });
  }
  /** a free place on land beside the boat */
  function bank(b: Boat): { x: number; y: number } | null { const d = kinds[b.kind]; let best: { x: number; y: number } | null = null, bd = 1e9; for (let r = d.W / 2; r < d.L / 2 + 1.9; r += 0.45) for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r, far = Math.min(...spots(b, d).map((q) => hyp(q.x - x, q.y - y) - q.r)); if (far > 1.8 || far >= bd || wet(x, y) || depth(x, y) > 0.6 || G.world.blocked(x, y, 0.3)) continue; bd = far; best = { x, y }; } return best; }
  function leave(over = false) {
    const b = cur, p = G.player as any; if (!b) return; const d = kinds[b.kind], q = live(b), at = over ? null : bank(b), c = Math.cos(b.a), n = Math.sin(b.a), vx = q.u * c - q.w * n, vy = q.u * n + q.w * c; cur = null; other = null; p.vehicle = null; delete G.flags.camHint; G.sound.loop('boat.eng', 'engine.moto', null); let X = at?.x, Y = at?.y;
    if (!at) for (const [l, w] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) { const o = l ? d.L / 2 + 0.6 : d.W / 2 + 0.6, x = b.x + c * l * o - n * w * o, y = b.y + n * l * o + c * w * o; if (depth(x, y) > 0 && !W().slide(x, y, 0.3, { fly: true }).hit) { X = x; Y = y; break; } }
    for (const f of crew as any[]) { f.riding = null; f.x = (at || b).x + R.r(-0.5, 0.5); f.y = (at || b).y + R.r(-0.5, 0.5); const o = G.world.slide(f.x, f.y, 0.28); f.x = o.x; f.y = o.y; } crew = []; p.x = X ?? b.x; p.y = Y ?? b.y; since = 0;
    if (at) { b.moored = true; p.vx = p.vy = 0; G.sound.play('step.wood', b); } else if (able()) dipIn(p.x, p.y, vx * 0.5, vy * 0.5); G.bus.emit('boatOut', { boat: b, ashore: !!at });
  }
  function helmsman(): Helm { const i = G.input as any, dn = (k: string) => (i.down(k) ? 1 : 0), x = Math.abs(i.lx) > 0.08 ? (i.pad ? Math.sign(i.lx) * Math.abs(i.lx) ** 1.35 : Math.sign(i.lx)) : 0; return { throttle: Math.max(i.press('rt'), dn('rt'), dn('KeyW'), dn('ArrowUp')), brake: Math.max(i.press('lt'), dn('lt'), dn('KeyS'), dn('ArrowDown')), steer: clamp(x + dn('ArrowRight') - dn('ArrowLeft'), -1, 1), hand: !!(i.down('rb') || i.down('Space')) }; }
  function boating(b: Boat, dt: number) {
    const p = G.player as any, d = kinds[b.kind], q = live(b), i = G.input as any, V = p.vehicle, still = p.down || !!G.cut || (G.ui.screen && !G.ui.screen.live), evs = sail(b, q, d, other || (still || since < 0.25 ? IDLE : helmsman()), under(b), dt), v = hyp(q.u, q.w), c = Math.cos(b.a), n = Math.sin(b.a), P = plane(q, d);
    p.x = b.x; p.y = b.y; p.a = b.a; p.vx = q.u * c - q.w * n; p.vy = q.u * n + q.w * c; p.stam = Math.min(p.stamMax, p.stam + 14 * dt); V.speed = v; V.seat = { x: b.x, y: b.y, z: q.z, a: b.a }; for (const f of crew as any[]) { f.x = b.x; f.y = b.y; f.a = b.a; }
    for (const e of evs) if (e.t === 'bump') { if (G.t - bumped > 0.3) { bumped = G.t; G.fx.shake(0.1 + e.k * 0.5); G.fx.rumble(0.3 + e.k * 0.6, 0.4, 140); G.sound.play('wood.break', { x: b.x, y: b.y, vol: 0.2 + e.k * 0.6, pitch: 0.8 }); G.noise(b.x, b.y, 6 + e.k * 16, 'crash'); drops(b.x + c * d.L * 0.45, b.y + n * d.L * 0.45, 6 + e.k * 14); G.bus.emit('boatBump', { boat: b, k: e.k }); } }
      else if (e.t === 'slam') { slosh(b.x, b.y, 0.3 + e.k * 0.6, 0.6); G.fx.shake(0.08 + e.k * 0.25); G.fx.rumble(0.3 * e.k + 0.1, 0.2, 90); for (const w of [-1, 1]) drops(b.x + c * d.L * 0.3 - n * w * d.W * 0.5, b.y + n * d.L * 0.3 + c * w * d.W * 0.5, 6 + e.k * 14, 2.4, 1.8, b.a + w * 1.3); } else { slosh(b.x, b.y, 0.22 + e.k * 0.14, 0.9); for (const w of [-1, 1]) sea.ring(b.x - c * 0.3 - n * w * (d.W / 2 + 1.2), b.y - n * 0.3 + c * w * (d.W / 2 + 1.2), 0.35, 0.8); }
    // what it leaves behind: spray from the bow, rings and white water at the stern
    spray += v * dt; if (spray > 0.55 && v > 2.4) { spray = 0; const k = clamp(v / 12); for (const w of [-1, 1]) drops(b.x + c * d.L * (0.34 - P * 0.28) - n * w * d.W * 0.5, b.y + n * d.L * (0.34 - P * 0.28) + c * w * d.W * 0.5, 1 + k * 4, 1.2 + k * 2.4, 0.7 + k * 1.3, b.a + w * (1.9 - k * 0.3)); if (q.gas > 0.2 && d.noise) drops(b.x - c * d.L * 0.56, b.y - n * d.L * 0.56, 2 + k * 4, 1 + k * 1.6, 0.8 + k * 1.2, b.a + Math.PI); }
    wake += v * dt; if (wake > 1.15) { wake = 0; sea.ring(b.x - c * d.L * 0.5, b.y - n * d.L * 0.5, 0.28 + clamp(v / 14) * 0.5, 0.9 + v * 0.07); }
    if (d.noise) { G.sound.loop('boat.eng', 'engine.moto', { x: b.x, y: b.y, vol: 0.3 + q.gas * 0.4, pitch: (d.style === 'cabin' ? 0.38 : 0.55) + (0.3 * v) / d.top + q.gas * 0.3 + (q.air > 0.1 ? 0.25 : 0) }); noise -= dt; if (noise <= 0) { noise = 0.4; G.noise(b.x, b.y, d.noise * (0.25 + q.gas * 0.75), 'car'); } }
    look.x = damp(look.x, p.vx * 0.55, 2, dt); look.y = damp(look.y, p.vy * 0.55, 2, dt); G.flags.camHint = { ax: b.x + look.x, ay: b.y + look.y, zoom: v / d.top > 0.55 && d.top > 9 ? 0.75 : 0.88 };
    if (!still && since > 0.3 && (i.hit('a') || i.hit('KeyE'))) { if (v < 3) leave(); else G.ui.toast('Slow down to get out'); }
  }

  // ---------- water that flows ----------
  /** something falls in or ploughs through */
  function plunge(x: number, y: number, mass: number, speed: number) {
    const k = clamp(0.06 + Math.log10(1 + mass * speed) * 0.2), n = flow ? flow.kindAt(x, y) : KIND.lake; slosh(x, y, k * 0.6, 1.3 - k * 0.6); G.bus.emit('splash', { x, y, z: flow ? flow.surface(x, y) : 0, k, kind: Object.keys(KIND)[n - 1] });
    if (!(G.bus as any).m?.splash?.length) { sea.ring(x, y, k, 0.8 + k); drops(x, y, 1 + k * 12, 0.7 + k * 2.2, 0.8 + k * 2.4); } // nobody else draws it
  }
  const feet = new Wade(), host = { at: (x: number, y: number, lv?: number) => flow!.at(x, y, lv), splash: plunge, k: opt.flow?.push ?? 1 };
  if (opt.flow) { flow = new Flow({ get G() { return G; }, deep: bed, kind: (x, y) => (G as any).waterLook?.(x, y) || null, wave: swell, burst(x, y, _lv, code) { const glass = code === 2; G.sound.play(glass ? 'glass' : 'wood.break', { x, y }); G.fx.burst(glass ? 'glass' : 'wood', x, y, 0.8, 16, { sp: 3.5 }); G.noise(x, y, 14, 'crash'); G.bus.emit('floodBreak', { x, y, code }); } }, opt.flow); (flow as any).splash = plunge; }
  /** what a current does to a boat */
  function drift(b: Boat, dt: number) { if (!flow || b.moored) return; const w = flow.at(b.x, b.y); if (Math.abs(w.vx) + Math.abs(w.vy) < 0.02) return; const q = keep(b, kinds[b.kind], b.x + w.vx * dt, b.y + w.vy * dt, b.a); b.x = q.x; b.y = q.y; }

  const M: Water = {
    get flow() { return flow; }, id: 'water', options: opt, sea, get boats() { return boats; }, kinds, depth, wave, add, board, leave: () => leave(), get aboard() { return cur; }, get mode() { return s.mode; }, get air() { return s.air; }, helm: (h) => { other = h; },
    remove(id) { if (cur?.id === id) leave(); boats = boats.filter((b) => b.id !== id); rides.delete(id); },
    init(g) {
      if (opt.look) g.waterLook = opt.look; if (opt.depth) g.waterDepth = depth;
      G = g; (g as any).sea = sea; (g as any).waters = flow; if (resume) { const b = boats.find((q) => q.id === resume); resume = null; if (b) { g.player.vehicle = null; board(b); } }
      g.bus.on('getOut', () => { if (G !== g) return; if (cur) leave(); if (s.mode !== 'none') { s.mode = 'none'; g.player.vehicle = null; } });
    },
    update(g, dt) {
      const p = g.player as any, w = g.weather, V = p.vehicle; since += dt; const want = opt.swell ? opt.swell(g) : clamp(0.1 + (w.wind || 0) * 0.45 + (w.rain || 0) * 0.3, 0.1, 0.9); sea.amp = damp(sea.amp, want, 0.25, dt); sea.foam = clamp((sea.amp - 0.24) * 1.7); sea.step(dt); if (flow) { flow.update(dt); feet.update(g, host, dt); }
      if (g.world.level === 0 && (scan -= dt) <= 0) { scan = 0.5; for (const q of W().spots as any[]) { if (!q.tag?.startsWith('boat.')) continue; const kind = q.tag.slice(5), key = `${kind}:${Math.round(q.x)},${Math.round(q.y)}`; if (taken[key] || !kinds[kind]) continue; taken[key] = 1; add(kind, q.x, q.y, { id: key, a: q.data?.a ?? 0, name: q.data?.name, ...(q.data?.col !== undefined && { col: q.data.col }) }); } }
      if (cur && (!V || V.uid !== 'boat:' + cur.id)) { for (const f of crew as any[]) f.riding = null; crew = []; cur = null; other = null; delete g.flags.camHint; g.sound.loop('boat.eng', 'engine.moto', null); } if (s.mode !== 'none' && V?.uid !== 'water') s.mode = 'none'; // somebody else moved the player: a scene, a doctor, a new day
      for (const b of boats) if (b !== cur && Math.abs(b.x - p.x) < NEAR && Math.abs(b.y - p.y) < NEAR && !g.world.level) { const q = live(b), d = kinds[b.kind]; if (flow && !floats(b.x, b.y)) { q.u = q.w = q.yaw = 0; q.z = damp(q.z, 0, 4, dt); q.roll = damp(q.roll, 0.12, 2, dt); q.pitch = damp(q.pitch, 0, 2, dt); continue; } if (b.used) drift(b, dt); if (Math.hypot(q.u, q.w) > 0.12) { q.u *= Math.exp(-0.5 * dt); q.w *= Math.exp(-dt); sail(b, q, d, IDLE, under(b), dt); } else { q.u = q.w = q.yaw = 0; lie(b, q, d, wave, dt); } }
      if (cur) { drift(cur, dt); boating(cur, dt); } else if (s.mode !== 'none') swimming(dt); else if (!p.vehicle && !p.down && !p.ghost && able() && !p.up) {
        // walking on into the water is all it takes
        const i = g.input as any, [mx, my] = isoDir(i.lx, i.ly), l = hyp(i.lx, i.ly); if (wet(p.x, p.y) || (flow && p.anim.k !== 'vault' && flow.at(p.x, p.y).depth > 1.08)) dipIn(p.x, p.y, p.vx, p.vy);
        else if (l > 0.3 && p.anim.k !== 'vault') { const n = hyp(mx, my) || 1, x = p.x + (mx / n) * (p.r + 0.25), y = p.y + (my / n) * (p.r + 0.25), q = W().slide(x, y, 0.28, { fly: true }); push = wet(x, y) && !q.hit && !g.cut ? push + dt : 0; if (push > 0.12) { push = 0; dipIn(x, y, p.vx || (mx / n) * 2, p.vy || (my / n) * 2); } } else push = 0;
      }
    },
    draw(g) {
      if (flow && !((g as any).gfx?.water?.level > 1)) sheen(g);
      if (g.world.level < 0) { if (s.mode !== 'none') paint(g); return; } const p = g.player, P = g.fx.parts, lift = P.lift; P.lift = -g.world.level * 3; const guise = (l: any) => (g.flags.guise && g.flags.guiseLook ? { ...l, ...g.flags.guiseLook } : l);
      for (const b of boats) { if (Math.abs(b.x - p.x) > 48 || Math.abs(b.y - p.y) > 48) continue; const d = kinds[b.kind], q = live(b), me = b === cur, on = me && g.night > 0.25; drawBoat(P, b, d, q, me ? [guise(p.look), ...crew.map((f: any) => f.look)] : [], on); if (on && d.style !== 'oars') { const c = Math.cos(b.a), n = Math.sin(b.a), o = d.L * 0.55; g.fx.light({ x: b.x + c * o, y: b.y + n * o, z: 1.1, r: 18, c: [1, 0.9, 0.68], i: 2.2, dir: b.a, cone: 0.5 } as any); } }
      if (s.mode !== 'none') paint(g); P.lift = lift;
    },
    hud(c, WW, H, g) {
      if (g.ui.screen || g.cut || (g.player as any).down) return; const x = WW >> 1, y = H - 74; if (s.mode !== 'none' && s.air < 0.995) { const low = s.air < 0.3; pix.text(c, s.air ? 'Air' : 'You need air', x, y - 12, { align: 'center', c: low ? pix.BAD : BLUE, shadow: '#0c0e14' }); pix.bar(c, x - 30, y, 60, 4, s.air, low ? pix.BAD : BLUE); }
      else if (s.mode === 'swim' && !told && s.deep > 1.6) { pix.prompt(c, 'water.dive', x - 34, y, g.input as any, 'Hold to dive'); } if (s.mode === 'dive') told = true;
      if (cur && live(cur).u < 3 && since > 0.6) pix.prompt(c, 'water.out', x - 34, y, g.input as any, bank(cur) ? 'Go ashore' : !able() ? 'Nowhere to land' : 'Jump in');
    },
    interact(g) { if (g.world.level || cur || since < 0.3 || (g.player.vehicle && s.mode === 'none')) return []; const p = g.player, out: any[] = []; for (const b of boats) { if (hyp(b.x - p.x, b.y - p.y) > 8) continue; const d = kinds[b.kind]; let q = spots(b, d)[0], m = 1e9; for (const o of spots(b, d)) { const f = hyp(o.x - p.x, o.y - p.y) - o.r; if (f < m) { m = f; q = o; } } if (m < 1.9) out.push({ x: q.x, y: q.y, r: 3.6, label: s.mode === 'none' ? 'Get in' : 'Climb in', vehicle: true, go: () => board(b) }); } return out; },
    save: () => ({ boats: boats.filter((b) => b.used || !taken[b.id]), taken: Object.keys(taken).filter((k) => boats.some((b) => b.id === k && b.used) || !boats.some((b) => b.id === k)), cur: cur?.id || null, told, ...(flow && { flow: flow.save() }) }),
    load(d) { flow?.load(d?.flow); if (cur && G) G.sound.loop('boat.eng', 'engine.moto', null); boats = (d?.boats || []).filter((b: Boat) => kinds[b.kind]); taken = Object.fromEntries((d?.taken || []).map((k: string) => [k, 1])); told = !!d?.told; resume = d?.cur || null; cur = null; crew = []; other = null; rides.clear(); s.mode = 'none'; },
  };
  const hues = Array.from({ length: 12 }, (_, i) => '#' + mix3([79, 109, 124], [112, 104, 82], i / 11).map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''));
  /** A plain picture of water on land, for a renderer that has none of its own: a thin slab on every wet tile near the player. */
  function sheen(g: Game) {
    const f = flow!, P = g.fx.parts, p = g.player, X = Math.floor(p.x) - f.x0, Y = Math.floor(p.y) - f.y0, L = g.world.level * 3; P.reset(); P.shadow = 0; for (let j = Math.max(0, Y - 26); j < Math.min(f.n, Y + 27); j++) for (let i = Math.max(0, X - 26); i < Math.min(f.n, X + 27); i++) {
      if (Math.abs(i - X + j - Y) > 40 || Math.abs(i - X - j + Y) > 34) continue; const o = (j * f.n + i) * 4, d = f.field[o + 1]; if (d < 0.02 || f.tint[o + 1] < 5) continue; const k = f.tint[o + 3] / 255; P.dissolve = clamp(0.62 - d * 0.7, 0.12, 0.6); P.add(0, [1, 0, 0, 0, 1, 0, 0, 0, 0.012, f.x0 + i + 0.5, f.y0 + j + 0.5, f.field[o] + L], k > 0.45 ? '#b9c8c8' : hues[Math.round(f.tint[o] / 255 * 11)], 0, T.water); } P.reset();
  }
  function paint(g: Game) { const p = g.player as any; g.fx.parts.reset(); g.fx.parts.flash = clamp(1 - (g.t - p.hurtT) * 5) * 0.8; drawSwimmer(g.fx.parts, s, p.a, g.flags.guise && g.flags.guiseLook ? { ...p.look, ...g.flags.guiseLook } : p.look, wave(s.x, s.y), g.t, !!p.down); g.fx.parts.reset(); }
  return M;
}
