// Animals and foes that seem to think. The animals are in wild.ts, the foes in horde.ts, what needs no running game in rules.ts. The README says what a game writes.
import { bash, go, step } from '../../src/actors';
import type { Game, Module } from '../../src/api';
import { Rng, hyp } from '../../src/util';
import { WT } from '../../src/world';
import { cages } from './cages';
import { hordes } from './horde';
import { Near } from './rules';
import type { Content, Host } from './types';
import { wild } from './wild';
export { checkWild } from './rules';
export type { Bait, Cage, Content, Cunning, Host, Nature } from './types';

/** What each mood is called over somebody's head, see `signs` */
const SAY: Record<string, string> = { rest: 'resting', graze: 'at ease', walk: 'on the move', drink: 'drinking', alert: 'listening', bolt: 'running', stalk: 'stalking', hunt: 'after it', circle: 'circling', feed: 'feeding', warn: 'warning' }, HUE: Record<string, string> = { alert: '#ffd27a', bolt: '#8fd0ff', stalk: '#ff9a5c', hunt: '#ff6a5a', circle: '#ff7fb0', warn: '#ff9a5c', feed: '#c9a27a' };

/** what a horde does, as sound, splinters and shaking */
function show(g: any, e: string, d: any) {
  const { x, y, n } = d, near = d.x !== undefined && hyp(x - g.player.x, y - g.player.y) < 9;
  if (e === 'foeRuns') g.sound.play('foe.notice', { x: d.d.x, y: d.d.y, pitch: 1.3 }); else if (e === 'foeCalls') g.sound.play('foe.notice', { x: d.d.x, y: d.d.y, vol: 1.2, pitch: 0.8 }); else if (e === 'hordeOver') { g.sound.play('vault', { x, y }); g.fx.burst('dust', x, y, 0.2, 5); }
  else if (e === 'doorStrains') { g.sound.play('door.bash', { x, y, vol: Math.min(1.3, 0.4 + n * 0.07) }); g.fx.burst(d.metal ? 'spark' : 'wood', x, y, 1.1, 2 + (n >> 2)); if (near) g.fx.shake(Math.min(0.35, 0.05 + n * 0.018)); }
  else if (e === 'doorBursts') { g.fx.burst('wood', x, y, 1, 26, { sp: 4 }); g.fx.burst('dust', x, y, 0.3, 12); g.sound.play('wood.break', { x, y }); if (near) g.fx.shake(0.4); } g.bus.emit(e, d);
}
/** this engine as a Host */
function hostOf(g: any, random: Rng): Host {
  return {
    get t() { return g.t; }, get player() { return g.player; }, get foes() { return g.foes; }, get animals() { return g.animals; }, get doorHp() { return g.doorHp; }, get flow() { return g.flow; }, get world() { return g.world; }, size: WT, random,
    edgeBetween: (x, y, tx, ty) => g.edgeBetween(x, y, tx, ty), go: (d, x, y, v, dt, k) => go(g, d, x, y, v, dt, k), step: (d, dt) => step(g, d, dt), bash: (d, to) => bash(g, d, to), tell: (e, d) => show(g, e, d),
  };
}

/** seed: any number, for a game that wants the same dice every time. They are used for nothing else, so the rest of a game rolls as before */
export function creatures(content: Content, seed = Math.random()) {
  const near = new Near<any>(), beasts = new Near<any>(), dice = new Rng(seed), animals = wild(content, near, dice), horde = hordes(content, near, beasts), pens = cages(content, animals, dice); let g: any, gridT = 0;
  const mod = {
    id: 'creatures', /** what it was made with. A change counts at once */ content, /** true: a word over every head says what goes on in it. For a game's maker, and for playgrounds */ signs: false, wild: animals, horde, /** cages, pens and bait: cages.add({...}), cages.open(id), cages.bait(x, y) */ cages: pens,
    init(G: Game) { const again = g === G; g = G; gridT = 0; animals.init(G); horde.init(hostOf(G, dice)); pens.init(G); G.minds = { animal: (a, dt, bite) => pens.animal(a, dt) ?? animals.animal(a, dt, bite), foe: (d, dt, v, to) => pens.foe(d, dt) ?? horde.foe(d, dt, v, to), stray: animals.stray }; if (again) return; G.bus.on('noise', (e) => { animals.hear(e); horde.hear(e); pens.hear(e); }); /* small birds that fly up are a warning */ G.bus.on('birds', (e) => animals.hear({ x: e.x, y: e.y, r: 7 })); },
    update(_g: Game, dt: number) { if ((gridT -= dt) <= 0) { gridT = 0.15; near.fill(g.foes); beasts.fill(g.animals); } animals.update(dt); horde.update(dt); pens.update(dt); },
    interact: () => pens.acts(), draw: () => pens.draw(),
    save: () => ({ ...animals.save(), cages: pens.save() }), load(d: any) { animals.load(d); pens.load(d?.cages); },
    hud(c: CanvasRenderingContext2D) {
      if (!mod.signs) return; c.save(); c.font = '7px monospace'; c.textAlign = 'center';
      for (const o of [...g.animals, ...g.foes]) if (!o.dead && o.vis > 0.4 && o.mood && !(o.affix && o.mood === 'hunt' && !o.prey)) { const s = g.ui.scr(o.x, o.y, o.affix ? 2 : (o.z || 0) + 0.5 + o.r * 2.4), w = c.measureText(SAY[o.mood]).width + 4; c.fillStyle = '#0009'; c.fillRect(s[0] - w / 2, s[1] - 7, w, 9); c.fillStyle = HUE[o.mood] || '#cfd6c4'; c.fillText(SAY[o.mood], s[0], s[1]); }
      c.restore();
    },
  };
  return mod satisfies Module;
}
