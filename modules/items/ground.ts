// The moment something splendid falls: it lies on the ground under a pillar of light until somebody picks it up. Saved, so it can wait.
import type { Game } from '../../src/api';
import * as pix from '../../src/pix';
import { R, clamp, col, hash, ident, mul, rx, yawFrame, hyp } from '../../src/util';
import type { Goods } from './rules';
import type { Fallen, Gear } from './types';

/** the colour of the light over a rarity */
const colour = (r: string, t: number, i = 0) => (r === 'cursed' ? '#e0303c' : r === 'holo' ? ['#7fd8d0', '#c49af0', '#f0d080', '#f08ab0'][Math.floor(t * 1.4 + i * 0.7) & 3] : (pix.RAR[r] || pix.RAR.steel)[r === 'gold' ? 0 : 2]);
const FALL = 0.5;

export function ground(goods: Goods, take: (f: Fallen) => void) {
  let g!: any; const S = () => goods.S.ground, loud = (r: string) => goods.rar[r]?.show || 0, rarity = (f: Fallen) => (f.gear || f.weapon).rarity as string, seen = (x: number, y: number) => hyp(x - g.player.x, y - g.player.y) < 26;
  /** a pillar of thin glowing pieces. It opens when the thing has landed */
  function beam(x: number, y: number, r: string, open: number) {
    const P = g.fx.parts, F = ident(), n = loud(r), high = (g.world.indoor(x, y) ? 1.6 : [0, 1.7, 3.2, 5.2][n]) * open, wide = 0.05 + n * 0.025; if (!n || high < 0.05) return; P.reset(); P.shadow = 0; P.indoor = g.world.indoor(x, y) ? 1 : 0;
    for (let i = 0; i < 7; i++) { const k = i / 7, c = colour(r, g.t, i); P.dissolve = 0.15 + k * 0.7; P.box(F, x, y, 0.35 + (k + 1 / 14) * high, wide * (1 - k * 0.5), wide * (1 - k * 0.5), high / 7, i < 3 ? '#ffffff' : c, 1); P.dissolve = 0.55 + k * 0.4; P.box(F, x, y, 0.35 + (k + 1 / 14) * high, wide * 3.2 * (1 - k * 0.4), wide * 3.2 * (1 - k * 0.4), high / 7, c, 0.9); }
    P.dissolve = 0; const N = 10 + n * 4; for (let i = 0; i < N; i++) { const a = (i / N) * 6.283 + g.t * 0.7, q = (0.42 + n * 0.08) * open; P.box(yawFrame(x + Math.cos(a) * q, y + Math.sin(a) * q, 0.03, a + 1.57), 0, 0, 0, 0.09, 0.04, 0.02, colour(r, g.t, i), 0.8); } P.reset();
    const pulse = 1 + 0.18 * Math.sin(g.t * 3); g.fx.light({ x, y, z: 1.1, r: 2.6 + n * 1.3, c: col(colour(r, g.t)), i: (0.5 + n * 0.45) * open * pulse, sh: 0 }); if (n > 1) g.fx.light({ x, y, z: 0.4, r: 1.6, c: col('#fff4d8'), i: 0.6 * open, sh: 0 });
  }
  return {
    init(G: Game) { g = G; },
    /** true when this rarity makes an entrance */ grand: (r: string) => loud(r) > 0,
    drop(x: number, y: number, what: { gear?: Gear; weapon?: any }) { const q = g.world.slide(x + R.r(-0.7, 0.7), y + R.r(-0.7, 0.7), 0.25); S().push({ x: q.x, y: q.y, lv: g.world.level, t: 0, ...what }); g.sound.play('loot.fall', { x: q.x, y: q.y }); if (S().length > 40) S().shift(); },
    update(dt: number) {
      for (const f of S()) { const was = f.t ?? 9; f.t = Math.min(99, was + dt); if (f.lv !== g.world.level || !seen(f.x, f.y)) continue; const r = rarity(f), n = loud(r), c = colour(r, g.t);
        if (was < FALL && f.t >= FALL) { g.fx.burst('spark', f.x, f.y, 0.2, 8 + n * 8, { c, sp: 2.5 + n }); g.fx.burst('mote', f.x, f.y, 0.4, 6 + n * 8, { c, up: 1.6 }); g.sound.play('rarity.' + r, { x: f.x, y: f.y }); if (n > 1) { g.fx.shake(0.12 * n); g.fx.rumble(0.3, 0.6, 180); g.fx.slow(0.45, 0.25 * n); } g.bus.emit('splendid', { rarity: r, x: f.x, y: f.y }); }
        if (f.t > FALL && R.ch(dt * (3 + n * 4))) g.fx.burst('mote', f.x + R.r(-0.3, 0.3), f.y + R.r(-0.3, 0.3), 0.3, 1, { c, up: 1.2 + n * 0.4 }); }
    },
    draw() {
      const P = g.fx.parts; for (const f of S()) { if (f.lv !== g.world.level || !seen(f.x, f.y)) continue; const r = rarity(f), [m, d] = pix.RAR[r] || pix.RAR.steel, t = f.t ?? 9, k = clamp(t / FALL), z = 0.55 + (1 - k * k) * 1.3 + (t > FALL ? Math.sin(g.t * 2 + f.x) * 0.05 : 0), F = mul(yawFrame(f.x, f.y, z, t < FALL ? t * 14 : g.t * 1.1 + hash(f.x, f.y) * 6), rx(-0.18));
        beam(f.x, f.y, r, clamp((t - FALL) * 3)); P.reset(); P.indoor = g.world.indoor(f.x, f.y) ? 1 : 0; P.box(F, 0, 0, 0, 0.36, 0.03, 0.48, m, 0.35); for (const s of [-1, 1]) { P.box(F, 0, s * 0.017, 0, 0.3, 0.01, 0.42, d, 0.15); P.box(F, 0, s * 0.024, 0, 0.13, 0.01, 0.13, colour(r, g.t, 1), 0.8); } P.reset(); }
      for (const o of g.drops) if (o.k === 'weapon' && loud(o.w.rarity) && seen(o.x, o.y)) beam(o.x, o.y, o.w.rarity, clamp((o.t - 0.2) * 3));
    },
    interact() { return S().filter((f) => f.lv === g.world.level && (f.t ?? 9) > FALL && hyp(f.x - g.player.x, f.y - g.player.y) < 1.7).map((f) => ({ x: f.x, y: f.y, r: 1.7, pr: 0.3, h: 0.9, label: 'Take', weapon: f.weapon, go: () => { S().splice(S().indexOf(f), 1); take(f); } })); },
  };
}
