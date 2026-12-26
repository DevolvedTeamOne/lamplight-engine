// The skill web and the skill cards of this game. Data and card effects only: the rules are in modules/skills/index.ts, the screen in modules/skills/screen.ts.
// Every stat and rule named here must exist in stats.ts. tests/unit.ts checks that, and that each one is read somewhere in the engine.
import type { Game } from '../src/api';

// ---------- the web ----------
/** core: where everybody starts. minor: a small step. notable: a named one worth walking to. key: changes a rule, with a price. bridge: joins two schools. socket: holds a card. */
export type Size = 'core' | 'minor' | 'notable' | 'key' | 'bridge' | 'socket';
export interface NodeDef { id: string; name: string; school: string; size: Size; x: number; y: number; stats?: Record<string, number>; rules?: string[] }
export const NODES: NodeDef[] = [], LINKS: [string, string][] = [];

type Stats = Record<string, number>;
/** One arm of the web. three small steps, two named ones, and the keystone at the end. bridge is the rule shared with the NEXT arm in the list. */
interface Arm { school: string; steps: [Stats, Stats, Stats]; first: [string, Stats]; second: [string, Stats]; key: [string, string]; bridge: [string, string] }
const ARMS: Arm[] = [
  { school: 'fire', steps: [{ igniteCh: 4 }, { burnDmg: 8 }, { fireRes: 10, vsBurn: 5 }], first: ['Wildfire', { burnSpread: 30, burnDur: 20 }], second: ['Flashpoint', { blastKill: 20, igniteCh: 6 }], key: ['Open Flame', 'meleeIgnites'], bridge: ['Hot Load', 'shotgunFire'] },
  { school: 'gun', steps: [{ gun: 5 }, { reload: 8 }, { mag: 1 }], first: ['Steady Hands', { crit: 5, far: 14 }], second: ['Through and Through', { pierce: 1, gun: 8 }], key: ['One Good Shot', 'singleRound'], bridge: ['Clean Exit', 'silentFirst'] },
  { school: 'blade', steps: [{ bleedCh: 4 }, { atkSpeed: 3 }, { crit: 2, bleedDmg: 6 }], first: ['Red Rhythm', { flurry: 20, critDmg: 15 }], second: ['Old Wounds', { reopen: 30, lifesteal: 2 }], key: ['No Clean Cuts', 'stackBleed'], bridge: ['Split Open', 'heavyBleeds'] },
  { school: 'power', steps: [{ melee: 5 }, { hp: 8 }, { stagger: 8, knock: 8 }], first: ['Aftershock', { quake: 30, heavy: 12 }], second: ['Stone Shoulder', { shoveDmg: 14, unstop: 25 }], key: ['Last Stand', 'lowHpPower'], bridge: ['Knock Them Flat', 'blastKnockdown'] },
  { school: 'home', steps: [{ hp: 8 }, { bandage: 6 }, { regen: 0.2, healPow: 6 }], first: ['Second Wind', { secondWind: 35 }], second: ['Fast Hands', { cd: 25, wardDur: 25 }], key: ['Banked Fire', 'fireCooldown'], bridge: ['Shared Meal', 'foodFeedsAllies'] },
  { school: 'wild', steps: [{ calm: 10 }, { speed: 2 }, { beastDmg: 12, scent: 1 }], first: ['Bigger Pack', { packSize: 1, packDur: 30 }], second: ['Herd Sense', { herd: 6, scent: 4 }], key: ['One of Them', 'noPredators'], bridge: ['Bad Blood', 'bleedPoisons'] },
  { school: 'toxin', steps: [{ poisonCh: 4 }, { poisonDmg: 8 }, { weaken: 6 }], first: ['Spillover', { poisonSpread: 30, poisonDur: 20 }], second: ['Volatile', { gas: 40, leech: 2 }], key: ['Slow Death', 'endlessPoison'], bridge: ['Numb', 'chillPoison'] },
  { school: 'frost', steps: [{ chillCh: 5 }, { chillPow: 10 }, { vsChill: 8 }], first: ['Shatterpoint', { shatter: 25, brittle: 15 }], second: ['Deep Freeze', { freezeCh: 4, freezeDur: 25 }], key: ['Absolute Zero', 'chillFreezes'], bridge: ['Cold Trail', 'dodgeFrost'] },
  { school: 'stealth', steps: [{ noise: 6 }, { crouchSpeed: 8 }, { sneak: 12 }], first: ['Vanishing Act', { vanish: 3, unseen: 10 }], second: ['Night Shift', { night: 10, nightEye: 20, decoyDur: 40 }], key: ['Gone Already', 'quickForget'], bridge: ['Muffled', 'quietBlasts'] },
];

// Lay the arms out like spokes. Hand placed nodes work just as well: push to NODES and LINKS.
const STEP = (Math.PI * 2) / ARMS.length;
NODES.push({ id: 'core', name: 'Where you start', school: 'home', size: 'core', x: 0, y: 0 });
ARMS.forEach((arm, n) => {
  const angle = n * STEP - Math.PI / 2, s = arm.school;
  const add = (part: string, name: string, size: Size, out: number, side: number, give: Partial<NodeDef>, from: string[], turn = 0) => {
    const c = Math.cos(angle + turn), v = Math.sin(angle + turn), id = part === 'core' ? part : s + '.' + part;
    NODES.push({ id, name, school: s, size, x: Math.round(c * out - v * side), y: Math.round(v * out + c * side), ...give });
    for (const f of from) LINKS.push([f === 'core' || f.includes('.') ? f : s + '.' + f, id]);
  };
  const [a, b, c] = arm.steps, plain = (stats: Stats): Partial<NodeDef> => ({ stats });
  add('a1', 'Step', 'minor', 62, 0, plain(a), ['core']);
  add('a2', 'Step', 'minor', 104, 0, plain(b), ['a1']);
  add('first', arm.first[0], 'notable', 150, 0, plain(arm.first[1]), ['a2']);
  add('b1', 'Step', 'minor', 188, -30, plain(a), ['first']);
  add('second', arm.second[0], 'notable', 232, -36, plain(arm.second[1]), ['b1']);
  add('c1', 'Step', 'minor', 188, 30, plain(b), ['first']);
  add('socket', 'Card socket', 'socket', 232, 36, {}, ['c1']);
  add('d1', 'Step', 'minor', 224, 0, plain(c), ['first']);
  add('key', arm.key[0], 'key', 274, 0, { rules: [arm.key[1]] }, ['d1']);
  add('bridge', arm.bridge[0], 'bridge', 118, 0, { rules: [arm.bridge[1]] }, ['a2'], STEP / 2);
  LINKS.push([ARMS[(n + 1) % ARMS.length].school + '.a2', s + '.bridge']);
});

// ---------- skill cards ----------
/** A card is played from one of four slots, or pinned into a socket of the web, where it gives `pin` instead. k is its strength: 1 for steel, more for better finishes. */
export interface CardDef { name: string; school: string; icon: string; cd: number; text(k: number): string; pin: Stats; /** false when there was nothing to use it on */ play(g: Game, k: number): boolean | void }
export const RARITY_POWER: Record<string, number> = { steel: 1, bronze: 1.2, silver: 1.45, gold: 1.8, cursed: 2.2 };
/** chance of each finish at no luck, and how much every point of luck (0 to 3) adds */
export const RARITY_ODDS: [string, number, number][] = [['steel', 55, -8], ['bronze', 28, 2], ['silver', 11, 4], ['gold', 3, 3], ['cursed', 3, 1]];
/** what a cursed card costs for as long as you carry it in a slot or a socket */
export const CURSE: Stats = { hp: -12 };

const n = (v: number) => String(Math.round(v)), sec = (v: number) => String(Math.round(v * 10) / 10);
const skill = (g: Game, d: any, dmg: number, o: any = {}) => g.hurt(d, dmg, { kind: 'skill', from: { x: g.player.x, y: g.player.y }, ...o });
/** where a thrown thing lands: toward the aim, stopped by walls */
const toss = (g: Game, max: number) => {
  const p = g.player, q = g.aim(), c = Math.cos(q.a), s = Math.sin(q.a); let d = Math.min(max, Math.max(2, Math.hypot(q.x - p.x, q.y - p.y)));
  while (d > 1 && !g.world.ray(p.x, p.y, p.x + c * d, p.y + s * d)) d -= 0.5;
  return { x: p.x + c * d, y: p.y + s * d };
};
export const CARDS: Record<string, CardDef> = {
  firewall: { name: 'Firewall', school: 'fire', icon: 'fire', cd: 20, pin: { burnDmg: 15, igniteCh: 4 }, text: (k) => `Lay a line of fire 7 m wide, 3 m ahead, for ${n(6 * k)} s.`,
    play(g, k) {
      const p = g.player, a = g.aim().a, x = p.x + Math.cos(a) * 3, y = p.y + Math.sin(a) * 3;
      for (let i = -3; i <= 3; i++) { const X = x - Math.sin(a) * i, Y = y + Math.cos(a) * i; if (g.world.ray(p.x, p.y, X, Y)) { g.fx.fire(X, Y, 0.9, 6 * k, 1, 'player'); g.fx.burst('ember', X, Y, 0.3, 6, { up: 3 }); } }
      g.sound.play('fire.burst'); g.noise(x, y, 10, 'skill');
    } },
  coldsnap: { name: 'Cold Snap', school: 'frost', icon: 'frost', cd: 22, pin: { chillCh: 8, freezeDur: 15 }, text: (k) => `Freeze everything within 4 m for ${sec(2 * k)} s.`,
    play(g, k) { const p = g.player; for (const d of g.near(p.x, p.y, 4)) skill(g, d, 6 * k, { status: { freeze: 2 * k } }); g.fx.burst('frost', p.x, p.y, 0.6, 50, { sp: 5, up: 1 }); g.fx.decal('frost', p.x, p.y, 4); g.sound.play('frost.cast'); } },
  gascan: { name: 'Gas Canister', school: 'toxin', icon: 'toxin', cd: 16, pin: { poisonDmg: 15, poisonCh: 4 }, text: (k) => `Throw a canister up to 9 m. Its cloud poisons a 3 m circle for ${n(7 * k)} s.`,
    play(g, k) { const q = toss(g, 9); g.fx.cloud('rot', q.x, q.y, 3, 7 * k, 1); g.fx.burst('spore', q.x, q.y, 0.5, 30, { sp: 2, up: 1 }); g.sound.play('toxin.burst', q); } },
  shockwave: { name: 'Shockwave', school: 'power', icon: 'power', cd: 13, pin: { stagger: 15, melee: 6 }, text: (k) => `Everything within 3.5 m takes ${n(38 * k)} damage and is thrown back.`,
    play(g, k) { const p = g.player; for (const d of g.near(p.x, p.y, 3.5)) skill(g, d, 38 * k, { knock: 3, stagger: 1.4 }); g.fx.decal('crack', p.x, p.y, 3.2); g.fx.burst('dust', p.x, p.y, 0.1, 40, { sp: 5 }); g.fx.shake(0.6); g.sound.play('quake'); g.noise(p.x, p.y, 16, 'skill'); } },
  bladefan: { name: 'Blade Fan', school: 'blade', icon: 'blade', cd: 11, pin: { bleedCh: 8, crit: 3 }, text: (k) => `Blades spread 7 m ahead: ${n(20 * k)} damage and 6 s of bleeding.`,
    play(g, k) {
      const p = g.player, a = g.aim().a; for (const d of g.cone(p.x, p.y, a, 0.5, 7)) if (g.world.ray(p.x, p.y, d.x, d.y)) skill(g, d, 20 * k, { status: { bleed: 6 } });
      for (let i = -3; i <= 3; i++) g.fx.burst('spark', p.x, p.y, 1.1, 5, { a: a + i * 0.15, sp: 14, up: 0, c: '#dde2e6' }); g.sound.play('swing.light');
    } },
  overclock: { name: 'Overclock', school: 'gun', icon: 'gun', cd: 26, pin: { gun: 7, reload: 8 }, text: (k) => `For ${n(7 * k)} s guns hit 25% harder, reload 40% faster and never lose their aim.`,
    play(g, k) { g.buff('card.overclock', { gun: 25, reload: 40, autoAim: 1 }, 7 * k); g.fx.burst('mote', g.player.x, g.player.y, 1, 18, { up: 2, c: '#e3c24b' }); g.sound.play('reload'); } },
  smoke: { name: 'Smoke Screen', school: 'stealth', icon: 'stealth', cd: 20, pin: { unseen: 8, sneak: 10 }, text: (k) => `Smoke fills 3.5 m around you for ${n(6 * k)} s and something rattles 10 m ahead of you.`,
    play(g, k) {
      const p = g.player, q = toss(g, 10), secs = 6 * k * (1 + g.stat('decoyDur') / 100); g.fx.cloud('smoke', p.x, p.y, 3.5, secs, 1); (p as any).unseen = Math.max((p as any).unseen, 2 * k);
      for (const d of g.foes) if (Math.hypot(d.x - p.x, d.y - p.y) < 14) d.aware = 0; g.noise(q.x, q.y, 14, 'lure'); g.sound.play('glass', q);
    } },
  fieldkit: { name: 'Field Kit', school: 'home', icon: 'home', cd: 30, pin: { hp: 12, healPow: 10 }, text: (k) => `Heal ${n(30 * k)} and take 25% less damage for ${n(6 * k)} s.`,
    play(g, k) { g.heal(30 * k); g.buff('card.fieldkit', { armor: 25 }, 6 * k * (1 + g.stat('wardDur') / 100)); g.fx.burst('mote', g.player.x, g.player.y, 1, 24, { up: 1.5, c: '#e59aa4' }); g.sound.play('bandage'); } },
  callpack: { name: 'Call the Pack', school: 'wild', icon: 'wild', cd: 40, pin: { beastDmg: 20, calm: 10 }, text: (k) => `Two dogs fight beside you for ${n(16 * k)} s.`,
    play(g, k) { const p = g.player, count = 2 + g.stat('packSize'), life = 16 * k * (1 + g.stat('packDur') / 100); for (let i = 0; i < count; i++) { const a = p.a + Math.PI + (i - (count - 1) / 2) * 0.8, q = g.world.slide(p.x + Math.cos(a) * 1.4, p.y + Math.sin(a) * 1.4, 0.3); g.spawnAnimal('dog', q.x, q.y, { ally: true, life }); g.fx.burst('mote', q.x, q.y, 0.6, 12); } g.sound.play('dog.bark'); } },
};
