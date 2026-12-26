// Every word a game can use to say how a kind of animal looks. Everything can be left out: what is missing is worked out from BEASTS in src/rig.ts.
import type { Soil } from '../../src/wear';

export type Skin = 'fur' | 'feather' | 'scale' | 'hide';
/** How the second colour lies on the first. `belly` is the plain one: pale below */
export type Pattern = 'none' | 'belly' | 'spots' | 'stripes' | 'patches' | 'dapple' | 'flecks' | 'wool';
export type Feet = 'hoof' | 'paw' | 'claw' | 'bird';
/** One way a kind can come, picked by the seed */
export interface Morph {
  /** how common it is beside the others (1) */ w?: number; /** the coat, '#rrggbb' */ base: string; /** the second colour: belly, spots, stripes, patches */ second?: string; pattern?: Pattern;
  /** lower legs, tail, tip of the tail, muzzle, mask round the eyes, mane or ruff, back, chest, ears. Left out they follow the coat */
  legs?: string; nose?: string; tail?: string; tip?: string; face?: string; mask?: string; mane?: string; saddle?: string; bib?: string; ears?: string; /** what a crow shines in */ sheen?: string;
}
export interface CoatKind {
  skin?: Skin; feet?: Feet; morphs: Morph[]; /** how far the colours of one animal stray from the morph, 0 to 1 (.35) */ vary?: number;
  /** how likely each marking is, 0 to 1 */ marks?: Partial<Record<Mark, number>>;
  /** the thickness of the ruff on neck and chest, 0 to 1 */ ruff?: number; /** how bushy the tail is (1) */ brush?: number; /** a body tucked in behind the ribs, 0 to 1 */ tuck?: number; /** how deep the trunk is (1) */ deep?: number; /** floppy ears, how likely */ flop?: number; /** a beard, for goats */ beard?: number; /** rings on the tail */ rings?: number;
  /** the coat of a young one */ young?: Partial<Morph>; /** the winter coat, and how far the colours go there, 0 to 1 */ winter?: { to: string; k: number };
  /** antlers fall in late winter and grow back by summer */ sheds?: boolean; /** lies down to rest where others sit */ lies?: boolean; /** the white flag of a deer that runs */ flag?: boolean;
}
export type Mark = 'blaze' | 'star' | 'socks' | 'notch' | 'tip' | 'bib';
export type Age = 'young' | 'grown' | 'old';
/** What a game or a story can fix about one animal: animal.coat. Plain JSON, so a pet can keep it */
export interface CoatNote { seed?: number; age?: Age; scars?: number; /** which morph, by number */ morph?: number }

/** How one animal looks: worked out once, the same for the same seed */
export interface Coat {
  kind: string; seed: number; age: Age; /** beside BEASTS: the whole body, the legs, the head */ size: number; legs: number; head: number; girth: number;
  skin: number; pattern: number; feet: Feet;
  base: number[]; second: number[]; leg: number[]; tail: number[]; tip: number[]; face: number[]; mask: number[] | null; mane: number[]; saddle: number[] | null; bib: number[] | null; ear: number[]; inner: number[]; horn: number[]; /** the soft muzzle of cattle and horses */ nose: number[]; sheen: number[] | null;
  marks: Record<Mark, boolean>; /** which legs wear socks, one bit each */ sock: number; /** each a place along the body, a height, a side and a length */ scars: [number, number, number, number][];
  /** points on each antler, 0 for none; how long horns are beside BEASTS */ points: number; antler: number; /** 0 to 1: grey on the muzzle */ grey: number; flop: boolean; ruff: number; brush: number; tuck: number; deep: number; beard: number; rings: number; lies: boolean; flag: boolean; winter: number;
}
export interface Options {
  /** false: everything looks and moves as without this module */ on?: boolean; /** mud, rain, snow and wounds on the coat */ dirt?: boolean; /** winter coats and antlers that come and go */ seasons?: boolean; /** young and old ones */ ages?: boolean; /** feet that stand still, and all that moves by itself. false: the plain swing */ gaits?: boolean; /** the most detail there is: 2 strands and ragged edges up close, 1 without, 0 the least */ detail?: 0 | 1 | 2;
  /** where the year stands: 0 midwinter, .25 spring, .5 midsummer, .75 autumn. Left out it asks modules/nature, then the climate */ season?: number | ((g: any) => number | null); /** more kinds, or others in place of those in COATS */ coats?: Record<string, CoatKind>;
}
export type { Soil };
