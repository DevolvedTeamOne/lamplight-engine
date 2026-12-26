// A small skill web of five arms, and six cards. Every stat and rule comes from game/stats.ts, where the engine's own are listed.
import type { Game } from '../../src/api';
import { CARDS as DEMO, type CardDef, type NodeDef, type Size } from '../../game/skills';
export { CURSE, RARITY_ODDS, RARITY_POWER } from '../../game/skills';
export type { CardDef, NodeDef, Size } from '../../game/skills';

export const NODES: NodeDef[] = [], LINKS: [string, string][] = [];
type Stats = Record<string, number>;

/** Two small steps, a named one, a socket and a step beside it, and at the end a rule with a price. `bridge` joins it to the next arm. */
interface Arm { school: string; steps: [Stats, Stats, Stats]; name: [string, Stats]; key: [string, string]; bridge: [string, string] }
const ARMS: Arm[] = [
  { school: 'home', steps: [{ hp: 10 }, { regen: 0.3 }, { bandage: 8 }], name: ['Vigil', { secondWind: 40, healPow: 15 }], key: ['Banked Fire', 'fireCooldown'], bridge: ['Sanctified Hands', 'bandageCures'] },
  { school: 'power', steps: [{ melee: 7 }, { stagger: 12, knock: 10 }, { hp: 10 }], name: ['Bell Ringer', { quake: 35, heavy: 15 }], key: ['Last Stand', 'lowHpPower'], bridge: ['Split Open', 'heavyBleeds'] },
  { school: 'blade', steps: [{ bleedCh: 6 }, { atkSpeed: 4 }, { crit: 3, bleedDmg: 8 }], name: ['Red Rhythm', { flurry: 25, lifesteal: 3 }], key: ['No Clean Cuts', 'stackBleed'], bridge: ['Quiet Work', 'silentKills'] },
  { school: 'gun', steps: [{ gun: 8 }, { reload: 12 }, { crit: 3 }], name: ['Pilgrim’s Aim', { pierce: 1, far: 18 }], key: ['Sure Shot', 'autoAim'], bridge: ['Cold Trail', 'dodgeFrost'] },
  { school: 'frost', steps: [{ chillCh: 7 }, { chillPow: 12 }, { vsChill: 10 }], name: ['Shatterpoint', { shatter: 30, freezeCh: 5 }], key: ['Absolute Zero', 'chillFreezes'], bridge: ['Shatter', 'heavyShatters'] },
];
NODES.push({ id: 'core', name: 'Pilgrim', school: 'home', size: 'core', x: 0, y: 0 });
const STEP = (Math.PI * 2) / ARMS.length;
ARMS.forEach((arm, n) => {
  const s = arm.school, turn = n * STEP - Math.PI / 2;
  /** `out` metres along the arm and `side` metres beside it */
  const add = (part: string, name: string, size: Size, out: number, side: number, give: Partial<NodeDef>, from: string, a = turn) => {
    NODES.push({ id: s + '.' + part, name, school: s, size, x: Math.round(Math.cos(a) * out - Math.sin(a) * side), y: Math.round(Math.sin(a) * out + Math.cos(a) * side), ...give });
    LINKS.push([from === 'core' ? from : s + '.' + from, s + '.' + part]);
  };
  add('a', 'Step', 'minor', 48, 0, { stats: arm.steps[0] }, 'core'); add('b', 'Step', 'minor', 88, 0, { stats: arm.steps[1] }, 'a');
  add('named', arm.name[0], 'notable', 134, 0, { stats: arm.name[1] }, 'b'); add('c', 'Step', 'minor', 170, 26, { stats: arm.steps[2] }, 'named'); add('key', arm.key[0], 'key', 212, 26, { rules: [arm.key[1]] }, 'c');
  add('socket', 'Card socket', 'socket', 174, -28, {}, 'named'); add('bridge', arm.bridge[0], 'bridge', 104, 0, { rules: [arm.bridge[1]] }, 'b', turn + STEP / 2);
  LINKS.push([ARMS[(n + 1) % ARMS.length].school + '.b', s + '.bridge']);
});

/** Three cards of the demo under other names, and three that only exist here. */
export const CARDS: Record<string, CardDef> = {
  coldsnap: { ...DEMO.coldsnap, name: 'Breath of the Cells' }, bladefan: { ...DEMO.bladefan, name: 'Falling Knives' }, fieldkit: { ...DEMO.fieldkit, name: 'Laying on of Hands' },
  toll: { name: 'Toll', school: 'power', icon: 'bell', cd: 18, pin: { stagger: 15, melee: 6 }, text: (k) => `A stroke of the bell: everything within 6 m takes ${Math.round(16 * k)} damage and stands stunned for ${Math.round(20 * k) / 10} s.`,
    play(g: Game, k) { const p = g.player; for (const d of g.near(p.x, p.y, 6)) g.hurt(d, 16 * k, { kind: 'skill', from: p, stagger: 2 * k, knock: 1.5 }); g.fx.burst('mote', p.x, p.y, 1, 50, { sp: 6, up: 1, c: '#f0cf7a' }); g.fx.shake(0.4); g.sound.play('bell.church', { x: p.x, y: p.y, pitch: 1.3 }); } },
  holyfire: { name: 'Candlemas', school: 'fire', icon: 'fire', cd: 20, pin: { burnDmg: 20, igniteCh: 5 }, text: (k) => `A ring of flame around you for ${Math.round(5 * k)} s. It does not burn you.`,
    play(g: Game, k) { const p = g.player; for (let i = 0; i < 10; i++) { const a = i * 0.628, x = p.x + Math.cos(a) * 2.6, y = p.y + Math.sin(a) * 2.6; if (g.world.ray(p.x, p.y, x, y)) g.fx.fire(x, y, 0.8, 5 * k, 1, 'player'); } g.sound.play('fire.burst'); } },
  veil: { name: 'Borrowed Shroud', school: 'stealth', icon: 'stealth', cd: 24, pin: { unseen: 10, sneak: 15 }, text: (k) => `The dead take you for one of their own for ${Math.round(5 * k)} s.`,
    play(g: Game, k) { const p = g.player as any; p.unseen = Math.max(p.unseen || 0, 5 * k); for (const d of g.foes as any[]) if (Math.hypot(d.x - p.x, d.y - p.y) < 16) { d.aware = 0; if (d.st === 'chase') d.st = 'idle'; } g.fx.cloud('smoke', p.x, p.y, 1.6, 2, 1); g.sound.play('fire.out'); } },
};
