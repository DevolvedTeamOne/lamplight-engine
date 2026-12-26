// How the player is doing, in a few numbers that everybody may read and nobody has to: g.pulse. Music can follow it, creatures can react to it, the director paces itself by it.
// It only watches. All values go from 0 to 1, except quiet, which counts seconds. Nothing of it is saved: a loaded game starts calm.
import { clamp, hyp } from './util';
import { Meter } from './tension';
import { BASES } from '../game/data';

/** what a shock of the bus adds to the tension: a number, or a function of the event. 0 is not a scare */
const SHOCKS: Record<string, number | ((e: any, g: any) => number)> = {
  playerHurt: (e, g) => (e.kind === 'hit' || e.kind === 'crash' ? 0.04 : 0.01) + clamp(e.dmg / g.player.hpMax) * 0.6, grabbed: 0.1, predator: 0.12, hordeNear: (e) => 0.08 + clamp((e.n || 10) / 100, 0, 0.1), scream: (e, g) => (e?.x === undefined || hyp(e.x - g.player.x, e.y - g.player.y) < 40 ? 0.05 : 0),
  spotted: 0.06, alarm: 0.1, namedNear: 0.15, exploded: (e, g) => 0.12 * clamp(1.4 - hyp((e?.x ?? 1e4) - g.player.x, (e?.y ?? 1e4) - g.player.y) / 25), 'chase.start': 0.15, companionDied: 0.2, kill: (e) => (e.d?.rank && e.d.rank !== 'common' ? 0.03 : 0.012), fighterDown: 0.025,
};
export interface Sources { [what: string]: number }

/** What threatens the player at this moment, one number for each source. Added up and bent, they are the danger. */
export function threats(g: any): Sources {
  const p = g.player, o: Sources = {}; if (p.down || g.cut || g.flags.safe) return o; let foes = 0, beasts = 0;
  for (const d of g.foes) if (!d.dead && d.st === 'chase') { const q = hyp(d.x - p.x, d.y - p.y); if (q < 34) foes += (d.rank === 'common' ? 1 : d.rank === 'marked' ? 1.6 : d.rank === 'grim' ? 2.6 : 4) * (0.12 + 0.35 * clamp(1.15 - q / 26)); }
  for (const a of g.animals) if (!a.dead && !a.ally && a.mad > 0 && a.tgt === p) { const q = hyp(a.x - p.x, a.y - p.y); if (q < 30) beasts += 0.8 * clamp(1.3 - q / 26); }
  if (foes) o.foes = foes; if (beasts) o.beasts = beasts; if (g.hot) o.fighters = 0.35 * g.hot; if (g.hunted?.some((f: any) => f())) o.hunted = 0.5; if (p.grab) o.grabbed = 0.6; if (p.burn > 0) o.fire = 0.5; if (p.poison > 0) o.poison = 0.15;
  const hit = g.t - p.hurtT; if (hit < 5) o.wounded = 0.4 * (1 - hit / 5); return o;
}
/** How badly off the player is: health, bandages, food, something to fight with. */
export function wants(g: any): Sources {
  const p = g.player, has = (k: string) => g.items[k] || 0, o: Sources = {}, hp = 1 - clamp(p.hp / p.hpMax), w = [p.weps?.[0], p.weps?.[1]].filter(Boolean); if (hp > 0.05) o.health = hp * 0.55; const b = has('bandage'); if (b < 3) o.bandages = [0.2, 0.1, 0.04][b]; const f = has('food'); if (f < 2) o.food = [0.12, 0.05][f];
  if (!w.length) o.weapon = 0.2; const guns = w.filter((q) => BASES[q.base]?.ammo); if (guns.length) { const n = Math.max(...guns.map((q) => (q.ammo || 0) + has(BASES[q.base].ammo!))); if (n < 12) o.ammo = 0.18 * (1 - n / 12); } return o;
}
const sum = (o: Sources) => { let n = 0; for (const k in o) n += o[k]; return n; };

export class Pulse extends Meter {
  /** where danger and need come from, by name, for the developer tools */ from: { danger: Sources; need: Sources } = { danger: {}, need: {} }; private slow = 0; private now = { threat: 0, need: 0, health: 1 };
  constructor(g: any) { super(); for (const e in SHOCKS) g.bus.on(e, (d: any) => { const s = SHOCKS[e]; if (g.player.down || g.cut || !g.started) return; this.shock(typeof s === 'number' ? s : s(d || {}, g)); }); }
  update(g: any, dt: number) { if ((this.slow -= dt) <= 0) { this.slow = 0.25; this.now = { threat: sum((this.from.danger = threats(g))), need: sum((this.from.need = wants(g))), health: clamp(g.player.hp / g.player.hpMax) }; } this.step(dt, this.now); }
}
