// What every game gets: elements, ails and combos. Data only. A game adds to them or puts its own in their place, by name.
// POWERS at the end is a shelf to take from, and nothing in it is in a game unless the game puts it there.
import type { Ail, Book, Combo, Content, Element, PowerDef } from './core';

export const ELEMENTS: Record<string, Element> = {
  fire: { school: 'fire', hi: '#ffe39a', lo: '#b8321a', sound: 'fire.burst', burst: 'ember', weather: [{ if: 'rain', secs: 0.6 }] },
  frost: { school: 'frost', c: '#8fdcf4', hi: '#f2fdff', lo: '#3a7fae', sound: 'frost.cast', burst: 'frost', weather: [{ if: 'snow', secs: 1.3 }] },
  toxin: { school: 'toxin', c: '#a6d13a', hi: '#ecf79a', lo: '#56701a', sound: 'toxin.burst', burst: 'spore' },
  spark: { school: 'power', c: '#6fc8ff', hi: '#ffffff', lo: '#3f63d8', sound: 'power.spark', burst: 'spark', weather: [{ if: 'rain', reach: 1.3 }] },
  blade: { school: 'blade', hi: '#ffffff', lo: '#6d7a88', sound: 'blade.cast', burst: 'spark' },
  force: { school: 'power', c: '#f0a45a', hi: '#ffe2b0', lo: '#8a4d26', sound: 'power.burst', burst: 'dust' },
  mind: { school: 'stealth', c: '#b48cff', hi: '#f1e2ff', lo: '#5a3fae', sound: 'stealth.cast', burst: 'mote' },
  wild: { school: 'wild', c: '#7fd08a', hi: '#e2ffd0', lo: '#2f7a52', sound: 'power.shard', burst: 'leaf' },
};

/** The first six are the engine's own (afflict() in src/game.ts): it lets them run out and does their damage. `hurt` is what they do in a fight in turns. */
export const AILS: Record<string, Ail> = {
  burn: { name: 'Burning', element: 'fire', icon: 'fire', secs: 4, hurt: 7, engine: true },
  chill: { name: 'Chilled', element: 'frost', icon: 'frost', secs: 4, slow: 0.45, engine: true },
  freeze: { name: 'Frozen', element: 'frost', icon: 'ail.freeze', secs: 2.2, holds: true, engine: true },
  poison: { name: 'Poisoned', element: 'toxin', icon: 'toxin', secs: 6, hurt: 4, engine: true },
  bleed: { name: 'Bleeding', element: 'blade', icon: 'ail.bleed', secs: 5, hurt: 5, engine: true },
  stun: { name: 'Stunned', element: 'force', icon: 'star', secs: 1.2, holds: true, engine: true },
  shock: { name: 'Shocked', element: 'spark', icon: 'bolt', secs: 1.6, most: 6, slow: 0.5 },
  fear: { name: 'Afraid', element: 'mind', icon: 'ail.fear', secs: 4, most: 8, flees: true },
  sleep: { name: 'Asleep', element: 'mind', icon: 'moon', secs: 6, most: 12, holds: true, wakes: 3 },
  echo: { name: 'Echoing', element: 'mind', icon: 'ail.echo', secs: 3, most: 6, echoes: 1 },
  bound: { name: 'Bound', element: 'mind', icon: 'ail.bound', secs: 8, most: 14, binds: 0.4 },
  /** burning and afraid: whoever they brush against burns as well */ panic: { name: 'In panic', element: 'fire', icon: 'ail.fear', secs: 3.5, most: 5, flees: true, spreads: { ail: 'burn', secs: 3, r: 0.9 } },
};

/** The first that fits comes first, and what it spends is gone for those after it. None repeats what the demo's skill web sells. */
export const COMBOS: Combo[] = [
  { id: 'shatter', name: 'Shattered', a: 'freeze', b: 'shock', spends: ['freeze', 'shock'], do: [{ do: 'hurt', n: 45 }, { do: 'burst', n: 14, r: 2.2 }] },
  { id: 'conduct', name: 'Conducts', a: 'wet', b: 'shock', spends: ['shock'], do: [{ do: 'arc', n: 16, r: 3, most: 10, if: 'wet', ail: 'stun', secs: 1 }, { do: 'ail', ail: 'stun', secs: 1 }] },
  // least: cold rain alone chills the wet for 1.5 s at a time, and a freeze ends in 1.5 s of chill. Without it they would never thaw
  { id: 'icebound', name: 'Frozen stiff', a: 'wet', b: 'chill', least: 1.8, rest: 5, do: [{ do: 'ail', ail: 'freeze', secs: 2.6 }] },
  { id: 'panic', name: 'Panic', a: 'burn', b: 'fear', spends: ['fear'], do: [{ do: 'ail', ail: 'panic', secs: 3.5 }] },
  { id: 'nightmare', name: 'Nightmare', a: 'sleep', b: 'fear', spends: ['sleep'], rest: 4, do: [{ do: 'ail', ail: 'fear', secs: 3.5, r: 4 }] },
  { id: 'stiff', name: 'Stiff with fear', a: 'chill', b: 'fear', spends: ['fear'], rest: 3, do: [{ do: 'ail', ail: 'freeze', secs: 1.4 }] },
  { id: 'chorus', name: 'Chorus', a: 'bound', b: 'shock', spends: ['shock'], do: [{ do: 'arc', n: 14, r: 9, most: 12, if: 'bound', ail: 'stun', secs: 0.8 }] },
  { id: 'twitch', name: 'Twitching', a: 'poison', b: 'shock', spends: ['shock'], do: [{ do: 'ail', ail: 'stun', secs: 0.7 }, { do: 'hurt', n: 12 }] },
];

/** the defaults, with what a game brings on top */
export function bookOf(c: Content = {}, combos = true): Book {
  const own = new Set((c.combos || []).map((q) => q.id)); return { powers: { ...c.powers }, ails: { ...AILS, ...c.ails }, elements: { ...ELEMENTS, ...c.elements }, combos: combos ? [...(c.combos || []), ...COMBOS.filter((q) => !own.has(q.id))] : [] };
}

// ---------- the shelf ----------
export const POWERS: Record<string, PowerDef> = {
  spark: { name: 'Spark', element: 'spark', icon: 'bolt', shape: 'bolt', target: 'foes', reach: 11, cost: { stam: 12 }, time: { rest: 4 }, do: [{ do: 'hurt', n: 14 }, { do: 'ail', ail: 'shock' }, { do: 'live', at: 'spot', secs: 0.5 }], pin: { comboPow: 12 } },
  cloudburst: { name: 'Cloudburst', element: 'frost', icon: 'toxin', shape: 'ring', target: 'foes', reach: 9, r: 3, cost: { stam: 10 }, time: { wind: 0.3, rest: 8 }, do: [{ do: 'spill', what: 'water', n: 22, r: 2.6 }, { do: 'cure', ail: 'burn' }], pin: { stam: 8 } },
  coldring: { name: 'Cold Ring', element: 'frost', icon: 'ail.freeze', shape: 'ring', target: 'foes', reach: 0, r: 4, cost: { stam: 18 }, time: { wind: 0.35, rest: 10 }, do: [{ do: 'hurt', n: 8 }, { do: 'ail', ail: 'chill', secs: 4 }], pin: { freezeDur: 12 } },
  dread: { name: 'Dread', element: 'mind', icon: 'ail.fear', shape: 'cone', target: 'foes', reach: 7, r: 3.6, cost: { stam: 16 }, time: { wind: 0.25, rest: 12 }, do: [{ do: 'ail', ail: 'fear', secs: 4 }], pin: { ailDur: 12 } },
  lullaby: { name: 'Lullaby', element: 'mind', icon: 'moon', shape: 'ring', target: 'foes', reach: 9, r: 2.6, cost: { stam: 20 }, time: { wind: 0.6, rest: 16 }, do: [{ do: 'ail', ail: 'sleep', secs: 6 }], pin: { sneak: 10 } },
  echo: { name: 'Echo Mark', element: 'mind', icon: 'ail.echo', shape: 'bolt', target: 'foes', reach: 10, r: 1.6, cost: { stam: 14 }, time: { rest: 10 }, do: [{ do: 'hurt', n: 6 }, { do: 'ail', ail: 'echo', secs: 3 }], pin: { skill: 8 } },
  bind: { name: 'Shared Fate', element: 'mind', icon: 'ail.bound', shape: 'ring', target: 'foes', reach: 9, r: 3.2, cost: { stam: 16 }, time: { wind: 0.3, rest: 14 }, do: [{ do: 'ail', ail: 'bound', secs: 8 }], pin: { skill: 8 } },
  flames: { name: 'Wall of Flames', element: 'fire', shape: 'wall', target: 'foes', reach: 6, n: 7, cost: { stam: 22 }, time: { wind: 0.35, rest: 16 }, do: [{ do: 'fire', r: 0.7, secs: 5 }, { do: 'ail', ail: 'burn', secs: 4 }], pin: { burnDmg: 12 } },
  lance: { name: 'Sun Lance', element: 'fire', icon: 'sun', shape: 'ray', target: 'foes', reach: 12, r: 0.4, cost: { stam: 26 }, time: { wind: 0.7, rest: 14 }, do: [{ do: 'hurt', n: 38 }, { do: 'ail', ail: 'burn', secs: 4 }], pin: { burnDur: 12 } },
  venom: { name: 'Leaping Venom', element: 'toxin', shape: 'chain', target: 'foes', reach: 9, r: 3.5, n: 5, cost: { stam: 16 }, time: { rest: 9 }, do: [{ do: 'hurt', n: 9 }, { do: 'ail', ail: 'poison', secs: 6 }], pin: { poisonDmg: 12 } },
  blades: { name: 'Fan of Blades', element: 'blade', shape: 'cone', target: 'foes', reach: 6, r: 3, cost: { stam: 14 }, time: { rest: 7, times: 3, gap: 0.16 }, do: [{ do: 'hurt', n: 9 }, { do: 'ail', ail: 'bleed', secs: 5 }], pin: { bleedDmg: 12 } },
  well: { name: 'Gravity Well', element: 'force', icon: 'pw.well', shape: 'ring', target: 'foes', reach: 9, r: 4, cost: { stam: 24 }, time: { wind: 0.3, rest: 15, times: 4, gap: 0.16 }, do: [{ do: 'pull', n: 5 }], then: [{ power: 'collapse', after: 0.3 }], pin: { stagger: 12 } },
  collapse: { name: 'Collapse', element: 'force', shape: 'ring', target: 'foes', reach: 0, r: 2.4, time: { rest: 0 }, do: [{ do: 'burst', n: 30, r: 2.4 }] },
  star: { name: 'Falling Star', element: 'fire', icon: 'star', shape: 'ring', target: 'foes', reach: 11, r: 2.6, cost: { stam: 34 }, time: { wind: 1, rest: 24 }, do: [{ do: 'blast', n: 46, r: 2.6, what: 'oil' }], then: [{ power: 'embers', after: 0.1 }], pin: { blast: 10 } },
  embers: { name: 'Embers', element: 'fire', shape: 'ring', target: 'foes', reach: 0, r: 2.4, time: { rest: 0 }, do: [{ do: 'fire', r: 1.3, secs: 4 }] },
  mend: { name: 'Second Growth', element: 'wild', shape: 'self', target: 'me', reach: 0, cost: { stam: 20 }, time: { wind: 0.4, rest: 25 }, do: [{ do: 'heal', n: 30 }, { do: 'cure' }, { do: 'buff', stats: { armor: 20 }, secs: 6 }], pin: { hp: 10 } },
};
