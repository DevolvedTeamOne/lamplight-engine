// What things do by themselves: a power listens for a moment (a hit, a kill, a dodge), and then does what its content says. No names or numbers of a game in here.
import type { Game } from '../../src/api';
import { foeP } from '../../src/humans';
import { REGION } from '../../src/pix';
import { R, TAU, angDiff, clamp, col, hash, ident, hyp } from '../../src/util';
import type { Act, Content, Power, When } from './types';

/** a power at work. key tells apart two things with the same power */
export interface Live { id: string; key: string; n: number; P: Power }
/** what just happened: to whom, where, and how hard */
interface Moment { d?: any; x: number; y: number; dmg: number; crit?: boolean; heavy?: boolean; sneak?: boolean; kind?: string }
const dead = (d: any) => d.dead || d.hp <= 0;

/** list says which powers are at work right now, table opens a loot table at a place. */
export function runPowers(C: Content, list: () => Live[], table: (id: string, x: number, y: number) => void) {
  let g!: any, deep = 0, state: Record<string, { ready: number; count: number; last?: any; frame?: number }> = {}, run = 0;
  // everything in the air
  let bolts: { pts: number[][]; t: number; c: string }[] = [], rings: { x: number; y: number; r: number; t: number; c: string }[] = [], shards: { x: number; y: number; z: number; a: number; d: any; dmg: number; t: number; c: string }[] = [], blades: { key: string; n: number; dmg: number; t: number; r: number; c: string; hit: WeakMap<object, number> }[] = [], echoes: { d: any; dmg: number; t: number; c: string }[] = [], pulls: { x: number; y: number; r: number; t: number; c: string }[] = [];
  const reset = () => { state = {}; bolts = []; rings = []; shards = []; blades = []; echoes = []; pulls = []; deep = 0; };

  /** everybody within r who is against the player, the nearest first */
  const foes = (x: number, y: number, r: number): any[] => [...g.near(x, y, r), ...g.people.filter((q: any) => !q.dead && !q.riding && foeP(g, q) && hyp(q.x - x, q.y - y) < r)].filter((d) => !dead(d)).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y));
  /** Damage by a power. What it hits does not set off other powers, only what it kills does, and not without end. A share of a blow has the skills of the player in it already. */
  function strike(d: any, dmg: number, share: boolean | undefined, o: any = {}) { if (dead(d)) return; if (share && g.mul) dmg /= Math.max(0.2, g.mul(d, 'skill', false, false)); deep++; try { g.hurt(d, dmg, { kind: 'skill', from: g.player, crit: false, sneak: false, ...o }); } finally { deep--; } }
  const afflict = (d: any, k: string, secs: number) => { if (!dead(d) && d.status) g.afflict(d, k, secs); };

  const TESTS: Record<string, (m: Moment) => boolean> = {
    crit: (m) => !!m.crit, heavy: (m) => !!m.heavy, light: (m) => !m.heavy, sneak: (m) => !!m.sneak, melee: (m) => m.kind === 'melee', gun: (m) => m.kind === 'gun', burning: (m) => !!m.d?.status?.burn, cold: (m) => !!(m.d?.status?.chill || m.d?.status?.freeze), poisoned: (m) => !!m.d?.status?.poison, bleeding: (m) => !!m.d?.status?.bleed, sick: (m) => !!(m.d?.status?.poison || m.d?.status?.bleed),
    night: () => g.night > 0.5, day: () => g.night <= 0.5, wounded: () => g.player.hp < g.player.hpMax * 0.5, whole: () => g.player.hp > g.player.hpMax * 0.95, alone: (m) => foes(m.x, m.y, 5).filter((d) => d !== m.d).length === 0, crowded: () => foes(g.player.x, g.player.y, 5).length >= 3, strong: (m) => !!(m.d?.rank && m.d.rank !== 'common') || !!m.d?.boss, running: () => g.player.run > 0.5, still: () => g.player.still > 0.5,
  };
  const test = (k: string, m: Moment) => (TESTS[k] ? TESTS[k](m) : !!C.when?.[k]?.(g, m));

  function fire(when: When, m: Moment) {
    if (deep && (when !== 'kill' || deep > 3)) return;
    for (const { id, key, n, P } of list()) {
      if (P.when !== when) continue; const s = (state[key] ||= { ready: 0, count: 0 }); if (g.t < s.ready || (s.frame === run && s.last === m.d && when === 'hit')) continue; // a load of shot is one hit
      if (P.if && ![P.if].flat().every((k) => test(k, m))) continue; if (when === 'hit') { s.frame = run; s.last = m.d; } if (P.every && ++s.count < P.every) continue; s.count = 0; if (P.chance !== undefined && !R.ch(P.chance / 100)) continue;
      s.ready = g.t + (P.rest || 0); for (const a of P.do) act(a, n, P, key, m); g.bus.emit('power', { id, x: m.x, y: m.y });
    }
  }

  function act(a: Act, n: number, P: Power, key: string, m: Moment) {
    const p = g.player, v = (a.share ? (m.dmg * n) / 100 : n) * (a.k ?? 1), c = REGION[P.school]?.c || '#ffffff', them = (a.at ? a.at === 'them' : !!m.d) && !!m.d, x = them ? m.x : p.x, y = them ? m.y : p.y, r = a.r ?? 2.5, secs = a.secs ?? 3, snd = (k: string, vol = 0.7) => g.sound.play(k, { x, y, vol });
    switch (a.do) {
      case 'bolt': { // from the one who was hit, or from the player, to the nearest, and on from there
        let from = { x, y, z: 1.1 }; const done = new Set<any>([m.d]), pts = [[x, y, 1.1]]; for (let i = 0; i < (a.n ?? 3); i++) { const d = foes(from.x, from.y, r + 1.5).find((q) => !done.has(q) && g.world.ray(from.x, from.y, q.x, q.y)); if (!d) break; done.add(d); pts.push([d.x, d.y, 1.1]); from = { x: d.x, y: d.y, z: 1.1 }; strike(d, v, a.share, { stagger: 0.6, status: a.status && { [a.status]: secs } }); g.fx.burst('spark', d.x, d.y, 1.1, 5, { c }); }
        if (pts.length > 1) { bolts.push({ pts: jagged(pts), t: 0, c }); snd('power.spark'); } break; }
      case 'burst': rings.push({ x, y, r, t: 0, c }); g.fx.shake(0.25); snd('power.burst'); for (const d of foes(x, y, r)) if (d !== m.d || !them) strike(d, v, a.share, { from: { x, y }, knock: 4, stagger: 1, status: a.status && { [a.status]: secs } }); break;
      case 'fire': g.fx.fire(x, y, a.r ?? 1.1, secs).dps = v; break;
      case 'cloud': g.fx.cloud(a.kind || 'rot', x, y, r, secs); break;
      case 'status': if (them && !a.r) afflict(m.d, a.status!, secs); else for (const d of foes(x, y, r)) afflict(d, a.status!, secs); break;
      case 'blades': { const o = blades.find((b) => b.key === key); if (o) { o.t = Math.max(o.t, secs); o.n = Math.min((a.n ?? 2) * 2, o.n + 1); } else blades.push({ key, n: a.n ?? 2, dmg: v, t: secs, r: a.r ?? 1.5, c, hit: new WeakMap() }); snd('blade.cast', 0.5); break; }
      case 'shards': { const L = foes(x, y, a.r ?? 9).filter((d) => g.world.ray(x, y, d.x, d.y)); if (!L.length) break; for (let i = 0; i < (a.n ?? 3); i++) shards.push({ x, y, z: 1.2, a: (i / (a.n ?? 3)) * TAU + R.f(), d: L[i % L.length], dmg: v, t: -i * 0.05, c }); snd('power.shard', 0.6); break; }
      case 'pull': pulls.push({ x, y, r: a.r ?? v, t: 0.35, c }); snd('power.pull'); break;
      case 'echo': if (m.d) echoes.push({ d: m.d, dmg: v, t: a.secs ?? 0.28, c }); break;
      case 'heal': g.heal(v); g.fx.burst('mote', p.x, p.y, 1, 6, { c, up: 1.2 }); break;
      case 'stamina': p.stam = Math.min(p.stamMax, p.stam + v); break;
      case 'buff': { const id = 'power.' + key, was = g.buffs?.[id], k = Math.min(a.stack || 1, was ? (was.k || 1) + 1 : 1), S: Record<string, number> = {}; for (const s in a.stats) S[s] = (a.stats[s] === 'n' ? n : (a.stats[s] as number)) * k; g.buff(id, S, secs); if (g.buffs?.[id]) g.buffs[id].k = k; g.fx.burst('mote', p.x, p.y, 0.9, 3, { c, up: 1 }); break; }
      case 'slow': g.fx.slow(0.35, secs); break;
      case 'lure': { const q = g.world.slide(p.x + Math.cos(p.a) * (a.r ?? 9), p.y + Math.sin(p.a) * (a.r ?? 9), 0.2); g.noise(q.x, q.y, v, 'world'); rings.push({ x: q.x, y: q.y, r: 1.2, t: 0, c }); break; }
      case 'drop': table(a.table!, x, y); break;
      case 'call': C.acts![a.call!](g, { n: v, x, y, d: m.d, dmg: m.dmg }); break;
    }
  }
  /** a crooked line through some points */
  const jagged = (pts: number[][]) => { const out = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(2, Math.round(hyp(b[0] - a[0], b[1] - a[1]) * 2)); for (let k = 1; k <= n; k++) { const q = k / n, w = k === n ? 0 : 0.16; out.push([a[0] + (b[0] - a[0]) * q + R.r(-w, w), a[1] + (b[1] - a[1]) * q + R.r(-w, w), a[2] + (b[2] - a[2]) * q + R.r(-w, w)]); } } return out; };

  return {
    fire, reset, /** for tests and a display: what is in the air */ get air() { return { bolts: bolts.length, rings: rings.length, shards: shards.length, blades: blades.reduce((s, b) => s + b.n, 0), echoes: echoes.length }; },
    init(G: Game) {
      g = G; reset(); const at = (d: any) => ({ d, x: d.x, y: d.y }), p = () => ({ x: g.player.x, y: g.player.y, dmg: 0 }), on = (e: string, f: (e: any) => void) => g.bus.on(e, f);
      on('hit', (e) => { if (e.kind === 'melee' || e.kind === 'gun') fire('hit', { ...at(e.d), dmg: e.dmg, crit: e.crit, heavy: e.heavy, sneak: e.sneak, kind: e.kind }); }); on('kill', (e) => { if (!['person', 'animal', 'car'].includes(e.kind)) fire('kill', { ...at(e.d), dmg: e.d.hpMax, crit: e.crit, heavy: e.heavy, sneak: e.sneak, kind: e.kind }); }); on('fighterDown', (e) => { if (e.by === 'player') fire('kill', { ...at(e.o), dmg: e.o.hpMax, sneak: e.quiet, kind: 'melee' }); });
      on('playerHurt', (e) => { if (e.kind === 'hit' && e.from && e.from !== g.player) fire('hurt', { ...at(e.from), dmg: e.dmg }); }); on('shove', (e) => fire('shove', { ...at(e.d), dmg: 0 })); on('swing', (e) => fire('swing', { ...p(), heavy: e.heavy })); on('step', () => fire('step', p())); on('dodge', () => fire('dodge', p())); on('reload', () => fire('reload', p())); on('shot', () => fire('shot', p())); on('loot', () => fire('search', p()));
    },
    update(dt: number) {
      run++; if (g.player.down) { blades = []; shards = []; return; } fire('time', { x: g.player.x, y: g.player.y, dmg: 0 }); const p = g.player;
      for (const b of bolts) b.t += dt; bolts = bolts.filter((b) => b.t < 0.18); for (const r of rings) r.t += dt * 3.2; rings = rings.filter((r) => r.t < 1);
      for (const e of echoes) if ((e.t -= dt) <= 0 && !dead(e.d)) { g.fx.burst('spark', e.d.x, e.d.y, 1.1, 8, { c: e.c }); rings.push({ x: e.d.x, y: e.d.y, r: 0.7, t: 0, c: e.c }); strike(e.d, e.dmg, true, { stagger: 0.4 }); } echoes = echoes.filter((e) => e.t > 0);
      for (const q of pulls) { q.t -= dt; for (const d of foes(q.x, q.y, q.r)) { const l = hyp(q.x - d.x, q.y - d.y); if (l > 0.7) { d.vx += ((q.x - d.x) / l) * 42 * dt; d.vy += ((q.y - d.y) / l) * 42 * dt; } } } pulls = pulls.filter((q) => q.t > 0);
      for (const s of shards) { s.t += dt; if (s.t < 0) continue; if (dead(s.d)) { s.d = foes(s.x, s.y, 7)[0]; if (!s.d) { s.t = 9; continue; } } const want = Math.atan2(s.d.y - s.y, s.d.x - s.x), sp = 5 + s.t * 16; s.a += clamp(angDiff(s.a, want), -1, 1) * Math.min(1, dt * (5 + s.t * 22)); s.x += Math.cos(s.a) * sp * dt; s.y += Math.sin(s.a) * sp * dt; if (hyp(s.d.x - s.x, s.d.y - s.y) < 0.45 + sp * dt * 0.5) { g.fx.burst('spark', s.x, s.y, 1.1, 5, { c: s.c }); g.sound.play('blade.bleed', { x: s.x, y: s.y, vol: 0.3 }); const d = s.d; s.t = 9; strike(d, s.dmg, false, { stagger: 0.3 }); } } shards = shards.filter((s) => s.t < 2.5);
      for (const b of blades) { b.t -= dt; for (let i = 0; i < b.n; i++) { const a = g.t * 4.4 + (i / b.n) * TAU, x = p.x + Math.cos(a) * b.r, y = p.y + Math.sin(a) * b.r; for (const d of foes(x, y, 0.55)) if (!(g.t - (b.hit.get(d) ?? -9) < 0.5)) { b.hit.set(d, g.t); g.fx.burst('spark', x, y, 1, 4, { c: b.c }); strike(d, b.dmg, false, { stagger: 0.25 }); } } } blades = blades.filter((b) => b.t > 0);
    },
    draw() {
      const P = g.fx.parts, F = ident(), p = g.player, box = (x: number, y: number, z: number, a: number, l: number, w: number, h: number, c: string, em: number) => P.add(0, [Math.cos(a) * l, Math.sin(a) * l, 0, -Math.sin(a) * w, Math.cos(a) * w, 0, 0, 0, h, x, y, z], c, em, 0), lamp = (x: number, y: number, c: string, i: number, r = 5) => g.fx.light({ x, y, z: 1.1, r, c: col(c), i, sh: 0 });
      if (!bolts.length && !rings.length && !shards.length && !blades.length && !pulls.length) return; P.reset(); P.shadow = 0;
      for (const b of bolts) { const k = 1 - b.t / 0.18; for (let i = 1; i < b.pts.length; i++) { P.limb(F, b.pts[i - 1], b.pts[i], 0.05 * k + 0.02, 0.05 * k + 0.02, hash(i, (g.t * 30) | 0) > 0.4 ? '#ffffff' : b.c, 0, 1, 0); if (i % 5 === 1) lamp(b.pts[i][0], b.pts[i][1], b.c, 1.6 * k); } }
      for (const r of rings) { const n = Math.round(14 + r.r * 9), k = 1 - r.t, l = (r.r * r.t * TAU) / n; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; box(r.x + Math.cos(a) * r.r * r.t, r.y + Math.sin(a) * r.r * r.t, 0.08 + 0.3 * k * hash(i, 3), a + TAU / 4, l * 0.8, 0.07, 0.05 + 0.25 * k * k, r.c, 0.9 * k); } lamp(r.x, r.y, r.c, 1.8 * k, 3 + r.r); }
      for (const s of shards) if (s.t >= 0) { box(s.x, s.y, s.z, s.a, 0.34, 0.07, 0.07, '#ffffff', 1); box(s.x - Math.cos(s.a) * 0.3, s.y - Math.sin(s.a) * 0.3, s.z, s.a, 0.4, 0.05, 0.05, s.c, 0.9); lamp(s.x, s.y, s.c, 0.5, 2.5); }
      for (const b of blades) { const k = Math.min(1, b.t * 2); for (let i = 0; i < b.n; i++) { const a = g.t * 4.4 + (i / b.n) * TAU; for (let j = 0; j < 4; j++) { const q = a - j * 0.17; box(p.x + Math.cos(q) * b.r, p.y + Math.sin(q) * b.r, 1 + Math.sin(g.t * 3 + i) * 0.06, q + TAU / 4, 0.3 - j * 0.05, 0.1 - j * 0.02, 0.03, j ? b.c : '#ffffff', (1 - j * 0.2) * k); } } lamp(p.x, p.y, b.c, 0.5 * k, 3); }
      for (const q of pulls) for (let i = 0; i < 16; i++) { const k = q.t / 0.35, a = i * 2.4 + g.t * 9, l = q.r * k * (0.4 + 0.6 * hash(i, 1)); box(q.x + Math.cos(a) * l, q.y + Math.sin(a) * l, 0.5 + hash(i, 2), a, 0.35, 0.04, 0.04, q.c, 0.9); }
      P.reset();
    },
  };
}
