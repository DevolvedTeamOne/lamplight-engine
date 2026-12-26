// What things are made of: how much they take, what hurts them, and how they sound and fly when they break.
// Walls (wreck.ts) and loose things share this table. No drawing, runs under node. A game can change it or add to it.

/** what strikes: a hand weapon, a bullet, a blast, a vehicle, something thrown, claws, fire, acid, a falling tree, or water that pushes */
export type By = 'melee' | 'gun' | 'blast' | 'car' | 'thrown' | 'claw' | 'fire' | 'acid' | 'tree' | 'water';
/** kinds that work like another one wherever a material does not list them */ const ALIKE: Partial<Record<By, By>> = { tree: 'car', water: 'melee' };
export interface Matter {
  /** the damage one metre of wall takes before there is a way through */ tough: number;
  /** a blow weaker than this leaves no trace */ min: number;
  /** how much each kind of blow counts; 0 does nothing, and what is not listed counts in full */ weak: Partial<Record<By, number>>;
  /** kilograms in a litre, for things that fall and fly */ weight: number;
  /** a kind of fx.burst() */ burst: string;
  /** colours of the pieces */ col: string[];
  /** size of the larger pieces in metres, and how long they are for their width */ chunk: number; long: number;
  /** names of the sounds of a blow and of the end */ hit: string; snap: string;
}

export const MATTER: Record<string, Matter> = {
  glass: { tough: 4, min: 0, weak: { acid: 0 }, weight: 2.5, burst: 'glass', col: ['#cfe6ee', '#9fc0cc'], chunk: 0.09, long: 1.4, hit: 'wreck.glass.hit', snap: 'glass' },
  // thin inner walls: boards of plaster on a wooden frame
  plaster: { tough: 70, min: 6, weak: { acid: 1, melee: 0.75, gun: 0.25, blast: 1.6, car: 2, claw: 0.35, thrown: 0.5, fire: 1 }, weight: 0.9, burst: 'dust', col: ['#d8d2c4', '#b9b1a2', '#8a6238'], chunk: 0.2, long: 1.3, hit: 'wreck.plaster.hit', snap: 'wreck.plaster.break' },
  wood: { tough: 100, min: 8, weak: { acid: 0.8, melee: 0.6, gun: 0.12, blast: 1.5, car: 1.6, claw: 0.3, thrown: 0.3, fire: 1 }, weight: 0.6, burst: 'wood', col: ['#b98a58', '#8a6238', '#5d412c'], chunk: 0.15, long: 4, hit: 'wreck.wood.hit', snap: 'wreck.wood.break' },
  brick: { tough: 120, min: 30, weak: { acid: 0.4, melee: 0, gun: 0, claw: 0, thrown: 0, fire: 0, blast: 1.5, car: 0.9 }, weight: 1.9, burst: 'dust', col: ['#9a5a48', '#7a4438', '#b8a89a'], chunk: 0.2, long: 1.7, hit: 'wreck.brick.hit', snap: 'wreck.brick.break' },
  stone: { tough: 170, min: 35, weak: { acid: 0.4, melee: 0, gun: 0, claw: 0, thrown: 0, fire: 0, blast: 1.5, car: 0.8 }, weight: 2.5, burst: 'dust', col: ['#8b8a96', '#6e6d78', '#a5a4ae'], chunk: 0.28, long: 1.2, hit: 'wreck.stone.hit', snap: 'wreck.stone.break' },
  concrete: { tough: 200, min: 40, weak: { acid: 0.5, melee: 0, gun: 0, claw: 0, thrown: 0, fire: 0, blast: 1.5, car: 0.8 }, weight: 2.4, burst: 'dust', col: ['#a3a2aa', '#807f8a', '#c0bfc4'], chunk: 0.3, long: 1.2, hit: 'wreck.concrete.hit', snap: 'wreck.concrete.break' },
  // sheets and bars
  metal: { tough: 160, min: 14, weak: { acid: 1.6, melee: 0.4, gun: 0.08, claw: 0.12, thrown: 0.1, fire: 0, blast: 1.6, car: 1.3 }, weight: 7.8, burst: 'spark', col: ['#8d98a4', '#69737e', '#4c545e'], chunk: 0.32, long: 2, hit: 'wreck.metal.hit', snap: 'wreck.metal.break' },
  hedge: { tough: 60, min: 8, weak: { acid: 1.2, melee: 0.7, gun: 0.05, claw: 0.3, thrown: 0.1, fire: 2, blast: 1.4, car: 2 }, weight: 0.3, burst: 'leaf', col: ['#3d552b', '#54703a'], chunk: 0.16, long: 1.5, hit: 'wreck.hedge.hit', snap: 'wreck.hedge.break' },
};

/** how much of a blow counts against a material */
export function felt(m: Matter, dmg: number, by: By): number { return dmg < m.min ? 0 : dmg * (m.weak[by] ?? m.weak[ALIKE[by] || by] ?? 1); }
