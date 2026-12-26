// What reacts with what. Everything here is data: a game adds its own with reactions({ stuffs, rules, matter, props, leaks }).
// Stuffs are what can be spilled, laid or let out. Rules say what happens where two things meet. Matter says how solid things take it.

export interface Stuff {
  /** liquid runs until it is a thin film, solid stays where it is, gas fills the air of a room and thins out */ phase: 'liquid' | 'solid' | 'gas';
  /** what rules and bodies ask for:
   *  burns, explodes, floats (on water, and burns there), douses, smothers (puts out anything, burning oil too), conducts, wets, coats (a body in it burns longer), eats, freezes */ tags: string[];
  /** litres that stay on a quarter of a square metre before the rest runs on; for a gas, litres that make the air there thick */ film: number;
  /** how fast the rest runs on, 0 to 1 */ runs: number;
  /** litres a second that go from each quarter of a square metre by themselves: outdoors, and indoors when that differs */ goes: number; goesIn?: number;
  /** seconds until the fire jumps half a metre further, and litres a second that burn away */ burn?: { jump: number; use: number }; /** how its fire looks, by the names in modules/atmosphere/fuels.ts */ feeds?: string;
  /** how slippery it is, 0 to 1 */ slip?: number;
  /** dark, middle and light tone, how much it glows, and how much of the floor shows through (0 to 1) */ look: { col: [string, string, string]; glow?: number; thin?: number };
}

export const STUFFS: Record<string, Stuff> = {
  water: { phase: 'liquid', tags: ['douses', 'conducts', 'wets'], film: 0.5, runs: 0.55, goes: 0.004, goesIn: 0.0015, look: { col: ['#2a4258', '#3d6480', '#a9cfe0'], thin: 0.34 } },
  ice: { phase: 'solid', tags: [], film: 0.4, runs: 0, goes: 0, slip: 0.9, look: { col: ['#7fb0c8', '#a9d3e4', '#eefaff'], thin: 0.1 } },
  fuel: { phase: 'liquid', tags: ['burns', 'floats', 'coats'], film: 0.22, runs: 0.5, goes: 0.0004, goesIn: 0.0001, burn: { jump: 0.16, use: 0.028 }, feeds: 'petrol', look: { col: ['#3a2a3c', '#6a4a5e', '#a07c86'], thin: 0.22 } },
  oil: { phase: 'liquid', tags: ['burns', 'floats', 'coats'], film: 0.45, runs: 0.2, goes: 0, burn: { jump: 0.55, use: 0.024 }, feeds: 'oil', slip: 0.7, look: { col: ['#14121a', '#221e2a', '#5c5470'], thin: 0 } },
  acid: { phase: 'liquid', tags: ['eats', 'conducts'], film: 0.35, runs: 0.35, goes: 0.002, look: { col: ['#4f7a16', '#86b81e', '#e2ff6a'], glow: 0.2, thin: 0.12 } },
  foam: { phase: 'solid', tags: ['smothers', 'wets'], film: 0.5, runs: 0, goes: 0.006, slip: 0.35, look: { col: ['#b9c3cc', '#dfe6ea', '#ffffff'], thin: 0.05 } },
  coolant: { phase: 'liquid', tags: ['freezes', 'douses'], film: 0.4, runs: 0.5, goes: 0.05, look: { col: ['#5f9fc4', '#9fdcf0', '#ffffff'], glow: 0.25, thin: 0.3 } },
  gas: { phase: 'gas', tags: ['burns', 'explodes'], film: 0.6, runs: 1, goes: 0.1, goesIn: 0.0012, burn: { jump: 0.05, use: 3 }, feeds: 'gas', look: { col: ['#8f9a4a', '#b3bd6a', '#d8e08a'] } },
  steam: { phase: 'gas', tags: ['wets'], film: 0.6, runs: 1, goes: 0.12, goesIn: 0.05, look: { col: ['#aeb8c4', '#d3dae2', '#ffffff'] } },
};

/** What else can be on one side of a rule: something burning or hot, live current, frost in the air, a warm day, and metal under or beside it. */
export const FORCES = ['fire', 'shock', 'cold', 'warm', 'metal'] as const;
/** What a rule does to the place, apart from turning one stuff into another. */
export type Deed = 'ignite' | 'douse' | 'flare' | 'blast' | 'eat';
export interface Rule {
  /** its name in the event 'react' */ id: string;
  /** the two that meet: the name of a stuff, a tag, or one of FORCES. The first one is used up */ a: string; b: string;
  /** only where this is there too, or is not there */ with?: string; not?: string;
  /** litres of a that go in a second. Nothing is used up when left out */ rate?: number;
  /** litres of b that go for each litre of a, when b is a stuff */ takes?: number;
  /** what comes of one litre of a, in litres */ gives?: Record<string, number>;
  does?: Deed;
}
/** Read from the top. After a rule with a deed, no later rule with that same deed counts for the place in that moment. */
export const RULES: Rule[] = [
  { id: 'flare', a: 'water', b: 'fire', with: 'oil', rate: 1.6, gives: { steam: 1.2 }, does: 'flare' },
  { id: 'smother', a: 'smothers', b: 'fire', rate: 0.05, does: 'douse' },
  { id: 'steam', a: 'douses', b: 'fire', not: 'floats', rate: 1.2, gives: { steam: 1.6 }, does: 'douse' },
  { id: 'explode', a: 'explodes', b: 'fire', does: 'blast' },
  { id: 'spark', a: 'explodes', b: 'shock', does: 'blast' },
  { id: 'ignite', a: 'burns', b: 'fire', not: 'smothers', does: 'ignite' },
  { id: 'arc', a: 'burns', b: 'shock', not: 'smothers', does: 'ignite' },
  { id: 'freeze', a: 'water', b: 'freezes', rate: 0.9, takes: 0.25, gives: { ice: 1 } },
  { id: 'frost', a: 'water', b: 'cold', rate: 0.25, gives: { ice: 1 } },
  { id: 'melt', a: 'ice', b: 'fire', rate: 0.3, gives: { water: 1 } },
  { id: 'thaw', a: 'ice', b: 'warm', rate: 0.006, gives: { water: 1 } },
  { id: 'fizz', a: 'acid', b: 'water', rate: 0.08, takes: 0.4, gives: { steam: 0.8 } },
  { id: 'corrode', a: 'acid', b: 'metal', rate: 0.03, gives: { gas: 0.5 }, does: 'eat' },
];

/** How solid things take it, by the names of src/matter.ts and of the loose things. Grass, hedges and trees do not burn here: that is up to modules/nature, which reads the same g.fx.fires. */
export interface Take { /** how gladly it burns, 0 to 1 */ burns?: number; conducts?: boolean; /** how fast it drinks what lies on it, 1 is bare stone */ soaks?: number; /** litres of acid until it is gone; left out, acid does nothing */ acid?: number }
export const MATTER: Record<string, Take> = {
  wood: { burns: 0.5, soaks: 1.5, acid: 1.6 }, plaster: { burns: 0.1, soaks: 2 }, brick: { soaks: 1.3 }, stone: {}, concrete: { soaks: 1.2 }, glass: {}, pottery: {},
  metal: { conducts: true, acid: 0.5 }, plastic: { burns: 0.4, acid: 2 }, card: { burns: 1, soaks: 4 }, cloth: { burns: 0.8, soaks: 4 }, hedge: { soaks: 3 }, plant: { soaks: 5 }, earth: { soaks: 6 },
};
/** What the ground is made of, by the names in game/art.ts. Anything else counts as stone. */
export const FLOORS: Record<string, string> = {
  grass: 'plant', leaflitter: 'plant', crop: 'plant', moss: 'plant', needles: 'plant', dirt: 'earth', mud: 'earth', plow: 'earth', sand: 'earth', gravel: 'earth', planks: 'wood', floor: 'wood', logs: 'wood', carpet: 'cloth', rug: 'cloth',
  concrete: 'concrete', asphalt: 'concrete', asphalt2: 'concrete', metal: 'metal', plate: 'metal', grating: 'metal', steelpanel: 'metal', circuit: 'metal',
};
/** What props are made of, as far as it matters here. The loose things of modules/loose bring their own. */
export const PROPS_OF: Record<string, string> = Object.fromEntries(Object.entries({
  metal: 'barrel fridge stove dumpster locker lockers shelf vending wreck truck genset powerbox utility toolbox machine serverrack pump tank hydrant barrier medcab newsrack stool gurney acunit terminal silo antenna flagpole streetlamp floodlight',
  wood: 'crate milcrate table desk chair bench wardrobe dresser bookshelf counter bar barricade spool stash booth', card: 'pallet hay', cloth: 'sofa armchair bed dbed tent',
}).flatMap(([m, l]) => l.split(' ').map((k) => [k, m])));

/** What runs out of a prop when it breaks: at once, or so much a second for a while. */
export interface Leak { what: string; n: number; secs?: number; /** a bare wire for so many seconds */ live?: number }
export const LEAKS: Record<string, Leak> = {
  hydrant: { what: 'water', n: 3.5, secs: 45 }, sink: { what: 'water', n: 0.8, secs: 40 }, toilet: { what: 'water', n: 0.8, secs: 30 }, bath: { what: 'water', n: 30 }, vending: { what: 'water', n: 6 },
  barrel: { what: 'fuel', n: 12 }, pump: { what: 'fuel', n: 1.6, secs: 14 }, genset: { what: 'fuel', n: 7 }, grill: { what: 'gas', n: 8 }, tank: { what: 'gas', n: 5, secs: 8 },
  powerbox: { what: '', n: 0, live: 45 }, transformer: { what: '', n: 0, live: 45 }, utility: { what: '', n: 0, live: 45 },
};
