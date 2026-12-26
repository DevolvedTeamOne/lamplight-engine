// Which props are loose, what they weigh, what they are made of and how much they take. A game changes it with loose({ kinds }).
import { def, PROPS } from '../../src/props';
import type { Shape } from './sim';

/** What a thing is made of. `from` is the slowest hit in metres a second that does harm, `cut` how much a hit does then */
export interface Stuff { /** kilos in a cubic metre, for the pieces */ weight: number; bounce: number; grip: number; from: number; cut: number; /** what flies off */ burst: string; /** the sound of a knock */ hit: string; /** of falling to pieces */ crash: string; /** a loop, as long as it slides or rolls */ roll?: string; pitch?: number; /** how well it burns: 0 or left out for not at all */ burns?: number; /** how fast acid eats it, 1 when left out */ acid?: number }
export const STUFFS: Record<string, Stuff> = {
  wood: { weight: 420, bounce: 0.18, grip: 0.55, from: 4.4, cut: 1, burst: 'wood', hit: 'loose.wood.hit', crash: 'loose.wood.break', roll: 'loose.wood.roll', burns: 1 },
  metal: { weight: 900, bounce: 0.3, grip: 0.42, from: 9, cut: 0.4, burst: 'spark', hit: 'loose.metal.hit', crash: 'loose.metal.break', roll: 'loose.metal.roll', acid: 1.8 },
  glass: { weight: 700, bounce: 0.25, grip: 0.4, from: 2.6, cut: 6, burst: 'glass', hit: 'loose.glass.hit', crash: 'loose.glass.break', roll: 'loose.glass.roll', acid: 0 },
  pottery: { weight: 900, bounce: 0.15, grip: 0.55, from: 3, cut: 4, burst: 'dust', hit: 'loose.pottery.hit', crash: 'loose.pottery.break', roll: 'loose.pottery.roll', acid: 0.2 },
  stone: { weight: 1500, bounce: 0.1, grip: 0.7, from: 9, cut: 0.5, burst: 'dust', hit: 'loose.stone.hit', crash: 'loose.stone.break', roll: 'loose.stone.roll', acid: 0.4 },
  plastic: { weight: 250, bounce: 0.45, grip: 0.45, from: 7, cut: 0.7, burst: 'dust', hit: 'loose.plastic.hit', crash: 'loose.plastic.break', roll: 'loose.plastic.roll', burns: 0.6, acid: 0.5 },
  card: { weight: 120, bounce: 0.1, grip: 0.6, from: 4, cut: 1.4, burst: 'paper', hit: 'loose.card.hit', crash: 'loose.card.break', roll: 'loose.card.roll', burns: 2.5 },
  cloth: { weight: 160, bounce: 0.05, grip: 0.8, from: 6, cut: 0.7, burst: 'feather', hit: 'loose.cloth.hit', crash: 'loose.cloth.break', roll: 'loose.cloth.roll', burns: 1.6 },
};
export interface Kind {
  /** kilos */ mass: number; /** how much it takes before it falls to pieces */ hp: number; stuff: string; shape?: Shape; name?: string;
  /** hand: something small to throw. arms: held in front with both, slows you down. Left out: too heavy, it can only be shoved */ carry?: 'hand' | 'arms';
  /** it goes up when it breaks: radius and damage */ blast?: [number, number]; /** what is left burning or lying, for the game */ bounce?: number; grip?: number;
  /** what stands on it and falls off when it is struck or tips over: the boxes of its model from this number on, and what they become */ holds?: { from: number; as: 'books' | 'goods' | 'boxes' | 'desk' };
  /** what runs out through a hole: a name the reactions module knows, and how many litres. With `blast` it is this that burns and blows up, and an empty one is only a drum */ leak?: { what: string; n: number };
  /** the use key tips it over. A table on its side is cover */ tip?: boolean;
  /** sounds of its own instead of those of its stuff: an empty drum booms, a locker does not */ hit?: string; crash?: string; roll?: string;
}
const DRUM = { hit: 'loose.drum.hit', roll: 'loose.drum.roll' }, CASK = { roll: 'loose.keg.roll' }, TIN = { hit: 'loose.can.hit', roll: 'loose.can.roll' }, RUBBER = { hit: 'loose.rubber.hit', roll: 'loose.rubber.roll' };
const w = (mass: number, hp: number, carry?: Kind['carry'], o: Partial<Kind> = {}): Kind => ({ mass, hp, stuff: 'wood', carry, ...o }), m = (mass: number, hp: number, carry?: Kind['carry'], o: Partial<Kind> = {}): Kind => ({ mass, hp, stuff: 'metal', carry, ...o });
export const KINDS: Record<string, Kind> = {
  crate: w(24, 45, 'arms'), milcrate: w(38, 90, 'arms'), pallet: w(30, 40, undefined, { stuff: 'card', holds: { from: 1, as: 'boxes' } }), chair: w(6, 22, 'arms'), stool: m(5, 60, 'arms'), table: w(26, 50, undefined, { tip: true }), desk: w(45, 70, undefined, { tip: true, holds: { from: 3, as: 'desk' } }), bench: w(28, 55, undefined, { tip: true }), nightlamp: w(7, 14, 'arms'), dresser: w(45, 60), bookshelf: w(55, 60, undefined, { tip: true, holds: { from: 7, as: 'books' } }), wardrobe: w(65, 75), armchair: w(24, 60, undefined, { stuff: 'cloth' }), sofa: w(48, 90, undefined, { stuff: 'cloth' }),
  barrel: m(32, 55, 'arms', { shape: 'cyl', blast: [3.4, 60], leak: { what: 'fuel', n: 12 }, ...DRUM }), spool: w(40, 80, undefined, { shape: 'cyl', ...CASK }), hay: w(22, 40, undefined, { stuff: 'card' }), newsrack: m(16, 80), mailbox: w(12, 40), barricade: w(20, 45, 'arms'), tv: w(18, 24, 'arms', { stuff: 'plastic' }), radio: w(5, 14, 'arms', { stuff: 'plastic' }), gurney: m(35, 90), locker: m(48, 130), toolbox: m(60, 160), shelf: m(50, 100, undefined, { tip: true, holds: { from: 4, as: 'goods' } }), stash: w(30, 1e9),
  bottle: { mass: 0.6, hp: 1, stuff: 'glass', carry: 'hand', shape: 'cyl', name: 'Bottle' }, can: { mass: 0.5, hp: 40, stuff: 'metal', carry: 'hand', shape: 'cyl', name: 'Can', ...TIN }, brick: { mass: 2.6, hp: 60, stuff: 'stone', carry: 'hand', name: 'Brick' }, vase: { mass: 3, hp: 3, stuff: 'pottery', carry: 'hand', shape: 'cyl', name: 'Vase' }, pot: { mass: 6, hp: 8, stuff: 'pottery', carry: 'arms', shape: 'cyl', name: 'Flower pot' },
  bin: { mass: 9, hp: 60, stuff: 'metal', carry: 'arms', shape: 'cyl', name: 'Bin', ...DRUM }, cone: { mass: 2.5, hp: 60, stuff: 'plastic', carry: 'arms', name: 'Cone' }, ball: { mass: 0.6, hp: 60, stuff: 'plastic', carry: 'hand', shape: 'ball', bounce: 0.72, name: 'Ball', ...RUBBER }, tyre: { mass: 9, hp: 120, stuff: 'plastic', carry: 'arms', shape: 'cyl', bounce: 0.5, name: 'Tyre', ...RUBBER }, box: { mass: 4, hp: 10, stuff: 'card', carry: 'arms', name: 'Cardboard box' }, keg: { mass: 14, hp: 26, stuff: 'wood', carry: 'arms', shape: 'cyl', name: 'Keg', leak: { what: 'water', n: 8 }, ...CASK },
  log: { mass: 26, hp: 60, stuff: 'wood', carry: 'arms', shape: 'cyl', name: 'Log', ...CASK }, redbarrel: m(30, 24, 'arms', { shape: 'cyl', blast: [3.6, 70], leak: { what: 'fuel', n: 10 }, name: 'Fuel drum', ...DRUM }),
};
// things to throw that the engine did not have
const own = (k: string, ...a: [number, number, number, string]) => { if (!PROPS[k]) def(k, a[0], a[1], a[2], a[3], { name: KINDS[k].name }); };
own('bottle', 0.05, 0.05, 0.3, '0 0 0 .1 .1 .17 #4c7a45 glass, 0 0 .17 .045 .045 .11 #5f8f55 glass, 0 0 .27 .055 .055 .03 #d8c9a4 plain');
own('can', 0.05, 0.05, 0.13, '0 0 0 .095 .095 .13 #b0423a metal, 0 0 .04 .1 .1 .05 #e6dcc0 plain');
own('brick', 0.11, 0.06, 0.08, '0 0 0 .23 .12 .08 #a2503c brick');
own('vase', 0.11, 0.11, 0.36, '0 0 0 .14 .14 .06 #3f6f8c plain, 0 0 .06 .22 .22 .16 #4a80a0 plain, 0 0 .22 .13 .13 .08 #3f6f8c plain, 0 0 .3 .18 .18 .05 #5b93b2 plain');
own('pot', 0.18, 0.18, 0.62, '0 0 0 .26 .26 .1 #a35a3c plain, 0 0 .1 .34 .34 .16 #b0653f plain, 0 0 .26 .1 .1 .06 #4a3428 plain, -.06 .04 .28 .2 .2 .26 #4a7a44 leaves, .08 -.05 .3 .18 .2 .32 #568a4c leaves');
own('bin', 0.24, 0.24, 0.72, '0 0 0 .4 .3 .66 #7f8a90 corrugated, 0 0 0 .3 .4 .66 #7f8a90 corrugated, 0 0 .66 .46 .36 .05 #a5aeb4 metal, 0 0 .66 .36 .46 .05 #a5aeb4 metal, 0 0 .71 .14 .05 .04 #565e64 metal');
own('cone', 0.17, 0.17, 0.55, '0 0 0 .34 .34 .04 #c9541f plain, 0 0 .04 .22 .22 .14 #e2652a plain, 0 0 .18 .17 .17 .13 #efe8da plain, 0 0 .31 .12 .12 .13 #e2652a plain, 0 0 .44 .07 .07 .1 #e2652a plain');
own('ball', 0.12, 0.12, 0.24, '0 0 .02 .16 .16 .2 #d8573c plain, 0 0 .04 .22 .13 .16 #e8dfc8 plain, 0 0 .04 .13 .22 .16 #d8573c plain');
own('tyre', 0.32, 0.32, 0.22, '0 0 0 .62 .38 .22 #22252b leather, 0 0 0 .38 .62 .22 #22252b leather, 0 0 0 .53 .53 .22 #22252b leather, 0 0 .01 .24 .24 .215 #6f777e metal');
own('box', 0.27, 0.22, 0.4, '0 0 0 .54 .44 .4 #b48a58 plain, 0 0 .4 .1 .44 .005 #d9c08c plain, 0 .221 .12 .16 .005 .1 #e8dcc0 plain');
own('keg', 0.23, 0.23, 0.6, '0 0 0 .4 .28 .6 #8a5f38 planks, 0 0 0 .28 .4 .6 #8a5f38 planks, 0 0 .1 .42 .3 .05 #4a4f56 metal, 0 0 .1 .3 .42 .05 #4a4f56 metal, 0 0 .45 .42 .3 .05 #4a4f56 metal, 0 0 .45 .3 .42 .05 #4a4f56 metal');
own('redbarrel', 0.28, 0.28, 0.9, '0 0 0 .5 .36 .88 #b8342a corrugated, 0 0 0 .36 .5 .88 #b8342a corrugated, 0 0 .3 .515 .375 .2 #e8c048 hazard, 0 0 .3 .375 .515 .2 #e8c048 hazard, 0 0 .86 .42 .42 .03 #8a2a22 metal');
own('log', 0.16, 0.16, 1.2, '0 0 0 .3 .2 1.2 #6f5139 bark, 0 0 0 .2 .3 1.2 #6f5139 bark, 0 0 -.004 .2 .2 1.208 #c9a068 plain');
def('looseBit', 0, 0, 0, '0 0 0 .1 .1 .1 #888888', { soft: 1 });
