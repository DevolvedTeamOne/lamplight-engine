// What people can wear and how their hair is cut, as data: hats, glasses, masks, scarves, bags, gear, beards, haircuts, and the cut of clothes.
// A game adds its own: HATS.miner = piece('...'), CUTS.kimono = { ... }. figure.ts draws them, modules/looks picks them.
//
// A piece is a few shapes in one line each, joined by |
//     o -.02 0 .17 .27 .26 .24 c        ball    at x (forward) y (left) z (up), then its size, then the colour
//     b box, c cylinder, n cone (both stand upright)
// Letters right after the shape:  + again on the other side   ^ hidden under a hat   ~ moves with the body   * left out in a big crowd   ! only in portraits
// Colours: c its own, d darker, l lighter, t the second colour, s skin, h hair, z hair cut so short that the skin shows, w white, k black, m metal, g gold, or #aabbcc.
// After the colour: how much it glows (0 to 1), then the name of a surface from game/art.ts.
import type { Look } from './api';

/** A body and a face of one's own. Look.fig asks for the detailed drawing. Without it a look is drawn the plain way */
export interface Fig {
  /** shoulders, hips and legs, 1 is the middle */ sho?: number; hip?: number; leg?: number;
  /** 0 to 1 each: belly, chest, muscles, a bent back */ gut?: number; bust?: number; mus?: number; stoop?: number;
  /** in years. Above about 50 it shows in the face */ age?: number;
  /** the face, 1 is the middle: how wide it is, the jaw, nose, ears, mouth, how far the eyes stand apart and how open they are */ face?: number; jaw?: number; nose?: number; ears?: number; mouth?: number; gap?: number; lid?: number;
  /** thickness of the eyebrows, 0 to 2 */ brow?: number; /** colour of the eyes, of the lips */ eye?: string; lips?: string;
  /** a haircut from HAIR, finer than Look.hairStyle */ cut?: string; /** a second hair colour, for tips and strands */ tip?: string; /** a beard from BEARDS, in the colour of Look.beard */ shave?: string;
  /** from MARKS: freckles, scar, mole, ... */ marks?: string[];
}
/** Clothes beyond the plain ones. All of it can be left out */
export interface Wear {
  fig?: Fig;
  /** the colour of what is worn below the outermost layer. It shows at the neck, at the hem and where a jacket is open */ under?: string;
  /** what is printed on the top, a name from PRINTS, and its colour */ print?: string; printCol?: string;
  /** trousers by default */ legKind?: string; /** a stripe, a pocket, the cuffs */ legCol?: string; /** socks or tights */ socks?: string;
  shoeKind?: string; sole?: string;
  /** the band of a hat */ hatTrim?: string; /** glasses from SPECS */ specs?: string; specCol?: string; /** from MASKS */ mask?: string; maskCol?: string;
  /** a scarf, a tie, a chain: from NECKS */ neck?: string; neckCol?: string; gloves?: string;
  /** what kind of bag `pack` is, from PACKS */ packKind?: string; /** a cloak */ cape?: string;
  /** smaller things on belt, chest, arms and knees, from GEAR. "radio" or "pouch:#6a4a30" */ gear?: string[];
  /** an umbrella in the left hand */ umbrella?: string; /** the hood of the top is up */ hood?: boolean;
  /** 0 to 1: patches, holes, faded cloth */ worn?: number; /** a colour that shines in the dark, on seams and soles */ glow?: string;
}
/** What sticks to somebody. 0 to 1 each. Kept beside the look, because it washes off */
export interface Soil { mud?: number; blood?: number; wet?: number; soot?: number; snow?: number; /** where the blood is, and which way it runs */ seed?: number; /** the colours, if a game wants others */ mudCol?: string; bloodCol?: string; /** a bandage on the arm */ band?: number }

export interface Prim { k: number; x: number; y: number; z: number; sx: number; sy: number; sz: number; c: string; em: number; tex: string; twin: boolean; hat: boolean; sway: boolean; /** 0 always, 1 not in crowds, 2 portraits only */ fine: number }
const KIND: Record<string, number> = { b: 0, o: 1, c: 2, n: 3 };
export function piece(s: string): Prim[] {
  return s.split('|').map((l) => { const q = l.trim().split(/\s+/), f = q[0], n = q.slice(1, 7).map(Number); if (KIND[f[0]] === undefined || n.length < 6 || n.some(Number.isNaN)) throw new Error('This is not a shape: ' + l);
    return { k: KIND[f[0]], x: n[0], y: n[1], z: n[2], sx: n[3], sy: n[4], sz: n[5], c: q[7] || 'c', em: +(q[8] || 0), tex: q[9] || '', twin: f.includes('+'), hat: f.includes('^'), sway: f.includes('~'), fine: f.includes('!') ? 2 : f.includes('*') ? 1 : 0 }; });
}
const all = <K extends string>(o: Record<K, string>): Record<string, Prim[]> => Object.fromEntries(Object.entries<string>(o).map(([k, v]) => [k, piece(v)]));

// ---------- hair. The head is a ball around 0.01 0 0.12, the eyes are at 0.13 +-0.05 0.125 ----------
const CAP = 'o -.025 0 .17 .27 .262 .24 h 0 fur', TIGHT = 'o -.014 0 .152 .262 .243 .236 z';
export const HAIR = all({
  bald: 'o!+ -.03 .1 .13 .12 .05 .1 s',
  buzz: TIGHT, short: `${CAP}|b* .075 0 .238 .09 .19 .05 h`, crop: 'o -.03 0 .178 .26 .255 .22 h 0 fur|b .08 0 .215 .06 .2 .045 h',
  side: `${CAP}|o .045 .045 .24 .17 .2 .1 h 0 fur|b* .075 -.075 .225 .07 .07 .05 h`, slick: 'o -.035 0 .172 .272 .25 .222 h|o -.1 0 .115 .17 .225 .2 h|b!+ -.03 .04 .285 .2 .012 .012 t',
  fringe: `${CAP}|b .098 0 .195 .06 .215 .075 h`, messy: `${CAP}|o^ .05 .06 .27 .12 .12 .1 h|o^ -.02 -.08 .28 .13 .12 .1 t|o^ -.1 .04 .27 .12 .14 .1 h|b .1 -.05 .205 .05 .09 .07 h`,
  spiky: `${CAP}|n+^ .05 .055 .31 .09 .09 .12 t|n+^ -.05 .06 .32 .1 .1 .13 h|n^ 0 0 .33 .1 .1 .13 h|n^ -.12 0 .3 .1 .1 .12 t`,
  curly: `${CAP}|o+ -.06 .11 .2 .165 .165 .165 h 0 fur|o^ -.1 0 .24 .165 .165 .165 h 0 fur|o+^ .04 .07 .26 .15 .15 .15 h 0 fur|o+ -.13 .06 .12 .15 .15 .15 h 0 fur`,
  afro: 'o^ -.035 0 .205 .36 .38 .35 h 0 fur|o+ -.045 .11 .1 .17 .13 .2 h 0 fur|o -.12 0 .1 .13 .2 .2 h 0 fur', puffs: 'o -.018 0 .16 .264 .25 .236 h|o+^ -.05 .14 .27 .18 .17 .18 h 0 fur',
  bob: `${CAP}|b+ -.01 .122 .075 .17 .035 .21 h 0 fur|b -.112 0 .075 .07 .255 .21 h 0 fur|b* .1 .03 .205 .05 .15 .055 h`, pixie: `${CAP}|b .092 .035 .205 .06 .15 .08 h|b+* .035 .118 .11 .05 .02 .09 h`,
  long: `${CAP}|b~ -.115 0 -.01 .08 .25 .36 h 0 fur|b+ -.01 .122 .05 .13 .035 .25 h 0 fur`, wavy: `${CAP}|o+ -.05 .125 .08 .16 .1 .17 h 0 fur|o+~ -.075 .125 -.05 .15 .11 .18 h 0 fur|b~ -.12 0 0 .09 .22 .36 h 0 fur|o* .07 .05 .245 .13 .14 .08 h`,
  pony: `${CAP}|o -.155 0 .17 .09 .09 .09 t|b~ -.19 0 .05 .075 .09 .24 h 0 fur`, highpony: 'o -.025 0 .165 .268 .255 .235 h|o^ -.09 0 .3 .09 .09 .09 t|b~^ -.175 0 .2 .08 .085 .3 h 0 fur',
  bun: `${CAP}|o -.145 0 .22 .13 .14 .13 h 0 fur`, topknot: 'o -.018 0 .158 .264 .248 .236 h|o^ -.04 0 .325 .12 .12 .11 h 0 fur|c^* -.04 0 .28 .09 .09 .03 t', twinbuns: `${CAP}|o+^ -.03 .1 .3 .12 .12 .12 h 0 fur`,
  braid: `${CAP}|o -.145 0 .1 .1 .1 .1 h|o~ -.16 0 .02 .09 .09 .1 h|o~ -.165 0 -.06 .085 .085 .1 h|o~ -.165 0 -.14 .07 .07 .09 h|b~ -.165 0 -.2 .04 .04 .05 t`, pigtails: `${CAP}|o+ -.05 .14 .13 .08 .07 .08 t|b+~ -.06 .165 0 .08 .07 .25 h 0 fur`,
  dreads: `${CAP}|b+~ -.1 .1 -.01 .045 .05 .34 h|b+~ -.13 .035 -.03 .045 .05 .36 t|b+ -.02 .125 .03 .05 .035 .24 h|b+* .03 .12 .06 .04 .03 .18 h`, locs: `${CAP}|o^ -.06 0 .3 .16 .18 .12 h|b+ -.09 .1 .08 .05 .05 .2 h|b -.14 0 .08 .05 .14 .2 t`,
  mohawk: `${TIGHT}|b^ .02 0 .295 .15 .05 .12 t|b^ -.08 0 .28 .14 .05 .15 h|b -.135 0 .17 .05 .05 .16 h`, undercut: `${TIGHT}|o -.005 .01 .235 .25 .2 .14 h 0 fur|b* .09 .05 .215 .06 .11 .06 h`, mullet: `${CAP}|b -.105 0 .015 .1 .2 .22 h 0 fur`,
  thin: 'o -.055 0 .12 .2 .25 .17 h 0 fur', cornrows: `${TIGHT}|b+^* -.02 .035 .272 .2 .022 .025 h|b+^* -.02 .085 .238 .2 .022 .025 h|b~ -.14 0 .02 .06 .14 .16 h`, halfup: `${CAP}|b~ -.11 0 .02 .08 .24 .28 h 0 fur|b+ -.02 .12 .06 .12 .03 .2 h|o^ -.1 0 .27 .11 .12 .1 h`,
});
/** the haircuts that count as each of the eight plain ones, so that a description still fits */
export const CUTS_OF: Record<Look['hairStyle'], string[]> = { short: ['short', 'crop', 'side', 'slick', 'messy', 'buzz', 'undercut', 'spiky', 'pixie', 'fringe', 'mohawk', 'cornrows'], long: ['long', 'wavy', 'bob', 'dreads', 'halfup'], bun: ['bun', 'topknot', 'twinbuns'], bald: ['bald'], curly: ['curly', 'afro', 'puffs', 'locs'], pony: ['pony', 'highpony', 'braid', 'pigtails'], mullet: ['mullet'], thin: ['thin'] };
export const styleOf = (cut: string): Look['hairStyle'] => (Object.entries(CUTS_OF).find(([, l]) => l.includes(cut))?.[0] || 'short') as Look['hairStyle'];
/** beards take the colour c */
export const BEARDS = all({
  stubble: 'b .062 0 .035 .15 .172 .085 z', moustache: 'b .138 0 .068 .025 .1 .024 c', handlebar: 'b .138 0 .068 .025 .11 .022 c|b+ .132 .06 .05 .02 .02 .05 c', goatee: 'b .12 0 .012 .05 .075 .07 c|b* .138 0 .068 .022 .08 .018 c',
  full: 'o .058 0 .008 .185 .195 .115 c 0 fur|b+ .045 .1 .07 .07 .025 .1 c|b .134 0 .068 .022 .09 .018 c', long: 'o .058 0 .008 .19 .2 .13 c 0 fur|b+ .045 .1 .07 .07 .025 .1 c|o~ .095 0 -.06 .1 .15 .2 c 0 fur|b .134 0 .068 .022 .09 .018 c', burns: 'b+ .045 .108 .06 .07 .025 .12 c', braided: 'o .058 0 .008 .185 .195 .115 c 0 fur|b+ .045 .1 .07 .07 .025 .1 c|b~ .11 0 -.07 .05 .05 .13 c|b~ .11 0 -.13 .055 .055 .03 g',
});
export const HATS = all({
  cap: 'o -.01 0 .2 .28 .27 .2 c|b .15 0 .19 .14 .19 .025 d|b* .125 0 .235 .02 .08 .05 t', backcap: 'o -.01 0 .2 .28 .27 .2 c|b -.16 0 .17 .13 .18 .025 d', beanie: 'o -.01 0 .2 .285 .275 .24 c 0 knit|c -.01 0 .165 .285 .275 .05 t 0 knit', bobble: 'o -.01 0 .2 .285 .275 .24 c 0 knit|c -.01 0 .165 .285 .275 .05 t 0 knit|o -.01 0 .335 .09 .09 .09 w 0 fur',
  bucket: 'c 0 0 .245 .27 .26 .12 c|c 0 0 .182 .38 .37 .035 d', fedora: 'c 0 0 .2 .41 .38 .022 c|c 0 0 .27 .26 .25 .14 c|c 0 0 .222 .27 .26 .035 t', brim: 'c 0 0 .21 .4 .38 .02 c|c 0 0 .27 .25 .25 .12 c', straw: 'c 0 0 .2 .52 .5 .02 c 0 knit|c 0 0 .265 .26 .25 .13 c 0 knit|c 0 0 .22 .27 .26 .035 t',
  cowboy: 'c 0 0 .2 .46 .34 .022 c|b+ 0 .175 .225 .36 .025 .05 c|o 0 0 .28 .28 .22 .17 c|c 0 0 .22 .27 .25 .03 t', beret: 'o -.03 .025 .245 .32 .32 .1 c|c 0 0 .19 .265 .255 .04 d', tophat: 'c 0 0 .2 .38 .36 .02 c|c 0 0 .33 .25 .24 .26 c|c 0 0 .23 .26 .25 .04 t',
  turban: 'o -.01 0 .215 .31 .3 .2 c|o .02 0 .245 .3 .28 .1 l|o* .13 0 .235 .04 .05 .05 t', scarf: 'o -.05 0 .14 .3 .29 .35 c|b -.02 0 -.04 .18 .21 .12 c|b* .1 0 .24 .06 .2 .03 l', kerchief: 'o -.02 0 .19 .275 .27 .19 c|b -.14 0 .12 .06 .1 .1 c|b* .1 0 .205 .05 .21 .03 t',
  hood: 'o -.05 0 .14 .32 .31 .36 c|b -.06 0 -.02 .16 .24 .12 c|b* .1 0 .27 .07 .2 .035 d', hardhat: 'o 0 0 .2 .3 .28 .22 c|b .04 0 .18 .34 .3 .025 c|b* 0 0 .3 .22 .04 .02 l', fire: 'o -.02 0 .2 .3 .3 .26 c|b -.05 0 .17 .44 .34 .03 c|b .135 0 .26 .03 .13 .14 #e6dcc4|b -.03 0 .32 .3 .03 .05 d',
  army: 'o -.01 0 .19 .31 .3 .26 c|c 0 0 .165 .325 .315 .025 d', helmet: 'o 0 0 .15 .33 .32 .34 c|b .13 0 .12 .06 .22 .1 #8fa0a8 .05', visor: 'b .15 0 .19 .13 .2 .022 c|c 0 0 .19 .275 .265 .035 c', peaked: 'c -.01 0 .27 .32 .31 .05 c|c 0 0 .21 .27 .26 .08 c|b .14 0 .185 .1 .19 .022 k|b* .14 0 .235 .02 .05 .05 g',
  phones: 'b 0 0 .283 .05 .27 .025 c|b+ 0 .13 .21 .045 .025 .15 c|o+ 0 .135 .12 .1 .05 .11 t', band: 'c -.008 0 .195 .275 .262 .045 c', crown: 'c 0 0 .23 .27 .26 .07 g .1|n+ .09 .06 .29 .05 .05 .07 g .1|n+ -.07 .09 .29 .05 .05 .07 g .1|n .12 0 .295 .05 .05 .08 g .1',
  santa: 'o -.02 0 .215 .27 .26 .2 c|o~ -.1 .04 .28 .18 .14 .13 c|o~ -.18 .07 .2 .09 .09 .09 w 0 fur|c 0 0 .175 .3 .29 .06 w 0 fur', witch: 'c 0 0 .2 .54 .52 .02 c|n 0 0 .36 .26 .25 .32 c|c 0 0 .22 .255 .245 .04 t', ears: 'n+ -.01 .085 .32 .08 .05 .13 c|n+* .012 .085 .315 .05 .03 .08 t|c -.01 0 .235 .25 .25 .02 k',
  kettle: 'c 0 0 .185 .42 .4 .025 c 0 metal|o 0 0 .2 .29 .28 .24 c 0 metal', greathelm: 'c 0 0 .13 .3 .29 .34 c 0 metal|b .145 0 .13 .03 .2 .025 k|b .15 0 .1 .02 .03 .22 g|o 0 0 .3 .28 .27 .06 d', horned: 'o 0 0 .19 .3 .29 .24 c 0 metal|c 0 0 .16 .31 .3 .04 g|n+ 0 .19 .27 .07 .07 .2 w', flowers: 'c 0 0 .215 .275 .265 .025 #4f7a3a|o .12 .04 .225 .05 .05 .05 c|o+ .06 .11 .225 .055 .05 .05 t|o+ -.06 .115 .225 .05 .05 .05 w|o .12 -.05 .225 .055 .05 .05 w',
});
/** these leave the hair on top alone */ export const OPEN = new Set(['band', 'phones', 'visor', 'ears', 'crown', 'flowers']); /** and these cover all of it */ export const SHUT = new Set(['hood', 'scarf', 'helmet', 'greathelm']);
export const SPECS = all({
  round: 'b+ .139 .052 .125 .014 .066 .06 #cfe0e4 .1|b!+ .142 .052 .158 .012 .066 .01 c|b!+ .142 .052 .092 .012 .066 .01 c|b* .14 0 .13 .014 .035 .012 c|b+* .06 .116 .132 .16 .01 .014 c', square: 'b+ .139 .053 .122 .014 .074 .05 #cfe0e4 .1|b+ .142 .053 .15 .014 .08 .014 c|b* .142 0 .135 .014 .03 .014 c|b+* .06 .116 .135 .16 .01 .018 c',
  shades: 'b+ .14 .052 .125 .016 .08 .052 c|b* .14 0 .14 .016 .04 .014 c|b+* .06 .116 .135 .16 .01 .016 c|b!+ .149 .06 .137 .004 .03 .008 #8a94a8', goggles: 'b .13 0 .13 .05 .2 .075 c|b+ .152 .05 .13 .016 .07 .05 t .15|c 0 0 .135 .27 .25 .03 k', up: 'b .125 0 .215 .05 .2 .07 c|b+ .15 .05 .215 .012 .07 .045 t .15|c 0 0 .21 .28 .27 .03 k',
  patch: 'b .138 .05 .12 .02 .075 .07 k|b* .02 0 .17 .245 .24 .014 k', monocle: 'b .142 -.052 .125 .012 .07 .07 #cfe0e4 .15|b!* .13 -.09 .07 .01 .01 .09 g', bar: 'b .142 0 .125 .022 .2 .05 c .75|b+* .06 .116 .125 .16 .012 .03 k', lens: 'c* .14 -.05 .125 .05 .05 .05 k|b .165 -.05 .125 .012 .03 .03 c .9|b* .02 0 .15 .26 .24 .016 k',
});
export const MASKS = all({
  cloth: 'b .095 0 .045 .11 .185 .11 c|b+* .02 .112 .07 .13 .01 .02 c', bandana: 'b .09 0 .05 .125 .2 .115 c|b* .1 0 -.02 .08 .11 .06 c|b!+ .154 .04 .05 .004 .03 .03 t', gas: 'b .095 0 .06 .12 .205 .17 c|o+ .15 .055 .125 .04 .075 .075 t .1|c .17 0 .02 .09 .09 .08 k|c 0 0 .16 .28 .26 .03 k',
  balaclava: 'o .006 0 .118 .272 .25 .29 c|b .06 0 .045 .15 .15 .1 c|b .126 0 .127 .024 .17 .052 s', half: 'b .1 0 .04 .11 .19 .12 c 0 metal|b* .156 0 .04 .012 .1 .02 t .6|b+* .1 .1 .05 .09 .014 .05 t', skull: 'b .095 0 .045 .115 .19 .12 w|b+ .155 .025 .035 .006 .014 .05 k|b .155 0 .035 .006 .014 .05 k|b!+ .155 .055 .035 .006 .012 .04 k',
});
/** necks stand at the collar: x forward, z up from there */
export const NECKS = all({
  scarf: 'c .01 0 .02 .24 .24 .1 c 0 knit|b~ .125 .06 -.12 .04 .085 .24 c 0 knit|b~* .125 .06 -.225 .042 .087 .03 t', shawl: 'c 0 0 -.02 .32 .42 .1 c 0 knit|b .11 0 -.13 .05 .24 .18 c 0 knit|b* .12 0 -.21 .05 .16 .04 t', tie: 'b .125 0 -.17 .02 .06 .26 c|b .125 0 -.03 .035 .055 .045 d', bow: 'b+ .125 .035 -.02 .03 .05 .055 c|b .135 0 -.02 .03 .03 .03 d',
  chain: 'b+ .12 .05 -.06 .014 .016 .08 g .15|b .13 0 -.11 .016 .07 .02 g .15|b* .135 0 -.14 .016 .035 .04 g .2', lanyard: 'b+ .125 .035 -.1 .012 .014 .2 c|b .13 0 -.23 .014 .07 .085 w|b* .138 0 -.22 .006 .045 .03 t', beads: 'b+ .12 .06 -.05 .02 .03 .07 c|b .13 0 -.1 .025 .09 .03 c', fur: 'c 0 0 0 .28 .32 .1 c 0 fur|o+* .09 .07 -.03 .1 .1 .09 c 0 fur', kerchief: 'c .01 0 .015 .2 .2 .06 c|n* .11 0 -.05 .05 .12 .1 c', amulet: 'b+ .12 .04 -.07 .012 .012 .12 k|o .135 0 -.15 .03 .05 .055 c .5', gorget: 'c 0 0 0 .2 .22 .09 c 0 metal',
});
/** bags hang from the back: x is behind it */
export const PACKS = all({
  rucksack: 'b -.09 0 .31 .19 .33 .42 c|b -.1 0 .53 .2 .3 .07 d|b* -.2 0 .23 .07 .22 .2 d|b!* -.24 0 .29 .015 .05 .05 g', school: 'b -.08 0 .33 .15 .27 .32 c|b* -.16 0 .27 .04 .2 .14 t|b* -.08 0 .505 .04 .06 .03 d', hiking: 'b -.11 0 .36 .22 .32 .58 c|b -.12 0 .68 .22 .28 .08 d|c+* -.1 .19 .25 .1 .1 .22 t|b* -.12 0 .04 .13 .42 .12 t', bedroll: 'b -.08 0 .3 .15 .26 .3 c|b -.09 0 .52 .16 .44 .15 t|b+* -.09 .12 .52 .17 .03 .16 k',
  duffel: 'b -.1 0 .17 .2 .52 .2 c|b+* -.1 .16 .17 .21 .03 .21 d|b* -.1 0 .3 .04 .2 .03 t', guitar: 'b -.07 0 .14 .1 .3 .34 c|b -.07 0 .33 .09 .2 .14 c|b -.07 0 .58 .06 .07 .4 c|b* -.125 0 .16 .01 .14 .14 d', tank: 'c+ -.08 .075 .3 .14 .14 .44 c|o+ -.08 .075 .52 .13 .13 .1 d|b* -.08 0 .4 .05 .3 .03 k', basket: 'c -.12 0 .28 .3 .32 .4 c 0 knit|c* -.12 0 .48 .32 .34 .04 d|o* -.12 0 .5 .24 .26 .12 #6f8a3a', quiver: 'c -.07 .06 .32 .11 .11 .42 c|b+* -.07 .02 .58 .02 .02 .1 w|b* -.09 .08 .6 .02 .02 .12 t', shield: 'o -.05 0 .28 .07 .46 .52 c|o -.075 0 .28 .05 .14 .15 m 0 metal|o* -.06 0 .28 .068 .36 .4 t', crate: 'b -.13 0 .3 .22 .36 .4 #9a7448 0 planks|b* -.13 0 .52 .2 .34 .06 c', scroll: 'b -.06 0 .4 .1 .5 .1 #e6d8b0|b+* -.06 .23 .4 .11 .04 .11 c', deck: 'b -.07 0 .3 .12 .26 .36 c|b -.135 0 .36 .02 .18 .05 t .7|b!+ -.135 .06 .22 .015 .03 .08 t .5',
});
/** `at` says where it hangs: belt (y beyond 0.1 moves out with the hips), front of the chest, back, knees, elbows, or the left upper arm */
export interface GearDef { at: 'belt' | 'front' | 'back' | 'knees' | 'elbows' | 'arm' | 'head'; col: string; art: Prim[] }
const gear = (at: GearDef['at'], col: string, s: string): GearDef => ({ at, col, art: piece(s) });
export const GEAR: Record<string, GearDef> = {
  pouch: gear('belt', '#6a4a30', 'b .06 .2 .03 .11 .07 .12 c|b* .06 .2 .075 .12 .08 .035 d'), pouches: gear('belt', '#5a5a44', 'b+ .1 .13 .04 .06 .09 .1 c|b+ -.03 .2 .03 .12 .06 .11 c|b+* .11 .13 .08 .05 .095 .03 d'), holster: gear('belt', '#3a2a22', 'b 0 -.2 -.02 .12 .05 .2 c|b .01 -.205 .09 .05 .035 .08 k'), tools: gear('belt', '#8a5a34', 'b 0 0 .07 .3 .44 .05 c|b .08 .19 0 .1 .07 .14 c|b* .08 .2 .1 .03 .03 .1 #c0302a|b -.02 -.2 -.03 .05 .04 .22 #a47a4c|b* -.02 -.21 -.13 .14 .05 .05 m 0 metal'),
  radio: gear('belt', '#25272c', 'b -.02 .205 .08 .07 .05 .12 c|b* -.04 .205 .19 .015 .015 .12 c|b* .02 .21 .1 .01 .03 .03 #7ee08a .7'), keys: gear('belt', '#c9b27a', 'b* .08 -.17 .02 .03 .05 .06 c .1|b* .08 -.17 -.03 .02 .02 .05 m'), canteen: gear('belt', '#5f6a48', 'o -.06 -.21 0 .14 .08 .16 c|c* -.06 -.21 .09 .04 .04 .03 k'), knife: gear('belt', '#4a3428', 'b .04 .2 -.03 .04 .035 .19 c|b .04 .2 .09 .035 .03 .07 #8a6a44'), sword: gear('belt', '#3a2c28', 'b~ -.1 .2 -.14 .07 .04 .5 c|b -.03 .2 .15 .16 .04 .03 g|b -.02 .2 .2 .035 .035 .1 k'),
  lantern: gear('belt', '#c99a3a', 'c -.02 -.2 -.05 .08 .08 .12 #ffd98a .9|c -.02 -.2 .02 .09 .09 .03 c|c -.02 -.2 -.115 .09 .09 .025 c'), book: gear('belt', '#6a2f3a', 'b -.02 .2 -.02 .15 .05 .17 c|b* -.02 .2 -.02 .13 .055 .14 w'), bottles: gear('belt', '#c04a5a', 'o .09 .14 .02 .05 .05 .09 c .25|o .11 .06 .02 .05 .05 .08 #4a9ac0 .25|o .09 -.13 .02 .05 .05 .09 #6fbf5a .25'), sash: gear('belt', '#a83a3a', 'b 0 0 .08 .29 .44 .09 c|b~ .06 .2 -.1 .07 .04 .26 c'), apron: gear('belt', '#d8cdb0', 'b .13 0 -.1 .02 .34 .34 c'),
  badge: gear('front', '#d8b24a', 'b .01 .1 .42 .02 .06 .06 c .15'), pen: gear('front', '#3f6a9a', 'b* .008 .1 .38 .016 .08 .08 l|b* .016 .08 .43 .016 .014 .05 c'), medals: gear('front', '#d8b24a', 'b .01 .1 .44 .02 .12 .025 #a83a3a|b* .01 .13 .405 .02 .03 .04 c .15|b* .01 .08 .405 .02 .03 .04 c .15'), sling: gear('front', '#6a4a30', 'b .008 .12 .44 .02 .07 .12 c|b .01 .05 .35 .02 .08 .12 c|b .01 -.02 .26 .02 .08 .12 c|b .008 -.09 .17 .02 .08 .12 c|b* .02 .05 .36 .02 .03 .05 g|b* .02 -.03 .26 .02 .03 .05 g'), plate: gear('front', '#4a5058', 'b .02 0 .3 .05 .32 .34 c|b* .05 0 .2 .03 .28 .1 d|b* .05 .08 .38 .02 .1 .05 t'), pin: gear('front', '#e05a7a', 'o* .01 .1 .44 .025 .045 .045 c .2'), flower: gear('front', '#e05a5a', 'o .015 .1 .45 .04 .05 .05 c|o* .01 .1 .42 .03 .03 .04 #4f7a3a'), camera: gear('front', '#25272c', 'b .05 0 .28 .08 .14 .1 c|c .1 0 .28 .06 .06 .06 d|b+* .01 .09 .4 .012 .02 .2 k'), circuit: gear('front', '#3fe0d0', 'b .008 .07 .38 .014 .1 .014 c .8|b .008 .12 .3 .014 .014 .16 c .8|b .008 -.05 .22 .014 .16 .014 c .8'),
  kneepads: gear('knees', '#2c3038', 'b .06 0 0 .07 .14 .15 c'), elbowpads: gear('elbows', '#2c3038', 'b -.02 0 0 .13 .13 .1 c'), armband: gear('arm', '#c0392b', 'b 0 0 0 .15 .15 .08 c'), chevrons: gear('arm', '#d8b24a', 'b 0 .06 .01 .08 .02 .02 c|b 0 .06 -.03 .08 .02 .02 c'), shoulder: gear('arm', '#8b949f', 'o 0 .01 .1 .2 .18 .16 c 0 metal|b* 0 .03 .03 .19 .15 .03 d'), implant: gear('head', '#3fe0d0', 'b -.03 .117 .15 .08 .012 .05 k|b -.02 .124 .15 .04 .008 .014 c .9'), earring: gear('head', '#e3b341', 'b+! .005 .124 .06 .012 .012 .03 c .3'), rose: gear('head', '#d0405a', 'o* .02 .12 .2 .07 .05 .07 c'),
};

// ---------- clothes ----------
/** How a top is cut. Lengths in metres */
export interface Cut { /** how far it hangs below the hips */ hem?: number; /** how much wider it gets on the way down */ flare?: number; /** how thick it is, 1 lies close */ fat?: number; /** sleeves: 0 none, 0.5 to above the elbow, 1 to the wrist */ arm?: number; sleeve?: number;
  neck?: 'crew' | 'v' | 'shirt' | 'roll' | 'hood' | 'lapel' | 'high' | 'bare' | 'fur'; front?: 'zip' | 'buttons' | 'open' | 'double' | 'wrap' | 'lace'; /** worn over the trousers, no belt to see */ over?: boolean; pock?: boolean; /** quilted */ rings?: boolean; /** sleeves in the colour of what is worn below */ vest?: boolean; /** a front panel over a shirt: 1 with legs, 2 an apron */ bib?: 1 | 2; belt?: string; tex?: string; /** ends above the hips */ crop?: boolean; /** nothing under it but skin */ light?: boolean }
export const CUTS: Record<string, Cut> = {
  tee: { arm: .5, neck: 'crew', over: true }, jacket: { arm: 1, neck: 'high', front: 'open', fat: 1.08, over: true, pock: true }, coat: { arm: 1, neck: 'lapel', front: 'open', fat: 1.12, hem: .36, flare: 1.08 }, uniform: { arm: 1, neck: 'shirt', front: 'buttons', pock: true, belt: '#1c1a20' }, dress: { arm: .5, neck: 'v', hem: .4, flare: 1.35, light: true }, apron: { arm: .5, neck: 'crew', bib: 2, over: true }, vest: { arm: 1, vest: true, neck: 'v', front: 'open', fat: 1.05, over: true },
  tank: { arm: 0, neck: 'bare', over: true, light: true }, crop: { arm: .5, neck: 'crew', crop: true, light: true }, shirt: { arm: 1, neck: 'shirt', front: 'buttons' }, polo: { arm: .5, neck: 'shirt', over: true }, blouse: { arm: 1, sleeve: 1.2, neck: 'v' }, jersey: { arm: .6, sleeve: 1.2, neck: 'v', over: true, fat: 1.05 }, sweater: { arm: 1, sleeve: 1.1, neck: 'crew', over: true, fat: 1.06, tex: 'knit' }, rollneck: { arm: 1, neck: 'roll', over: true, tex: 'knit' },
  hoodie: { arm: 1, sleeve: 1.1, neck: 'hood', over: true, fat: 1.08, pock: true }, cardigan: { arm: 1, neck: 'v', front: 'open', over: true, fat: 1.04, hem: .08, tex: 'knit' }, puffer: { arm: 1, sleeve: 1.35, neck: 'high', front: 'zip', over: true, fat: 1.24, rings: true }, bomber: { arm: 1, sleeve: 1.18, neck: 'high', front: 'zip', over: true, fat: 1.12 }, parka: { arm: 1, sleeve: 1.2, neck: 'fur', front: 'zip', hem: .24, flare: 1.04, fat: 1.18, pock: true }, raincoat: { arm: 1, sleeve: 1.15, neck: 'hood', front: 'buttons', hem: .32, flare: 1.18, fat: 1.12 }, blazer: { arm: 1, neck: 'lapel', front: 'open', over: true, hem: .05, fat: 1.04 }, suit: { arm: 1, neck: 'lapel', front: 'open', over: true, hem: .06, fat: 1.05 },
  overalls: { arm: 1, neck: 'crew', bib: 1 }, boiler: { arm: 1, sleeve: 1.05, neck: 'shirt', front: 'zip', pock: true, belt: '#2a2a30' }, lab: { arm: 1, neck: 'lapel', front: 'open', hem: .34, flare: 1.04, pock: true }, robe: { arm: 1, sleeve: 1.35, neck: 'v', front: 'wrap', hem: .58, flare: 1.22, belt: '#7a5a34' }, gown: { arm: 0, neck: 'bare', hem: .6, flare: 1.55, light: true }, sundress: { arm: 0, neck: 'bare', hem: .34, flare: 1.4, light: true }, tunic: { arm: 1, neck: 'v', front: 'lace', hem: .16, flare: 1.12, belt: '#5a3c28' }, jerkin: { arm: 1, vest: true, neck: 'v', front: 'lace', hem: .14, flare: 1.08, belt: '#3a2a22', tex: 'leather' }, mail: { arm: .6, neck: 'crew', hem: .16, flare: 1.06, fat: 1.06, belt: '#3a2a22', tex: 'metal' }, armor: { arm: 1, neck: 'high', fat: 1.16, over: true, tex: 'metal' }, poncho: { arm: .5, sleeve: 1.6, neck: 'crew', hem: .1, flare: 1.35, fat: 1.2 }, kimono: { arm: 1, sleeve: 1.6, neck: 'v', front: 'wrap', hem: .5, flare: 1.05, belt: '#b0453a' }, biker: { arm: 1, neck: 'lapel', front: 'zip', over: true, fat: 1.08, tex: 'leather' }, duster: { arm: 1, neck: 'high', front: 'open', hem: .5, flare: 1.16, fat: 1.1 },
};
/** How trousers are cut: how wide, how far down (0.55 is above the knee, 1 to the shoe), and how far a skirt hangs */
export interface LegCut { wide?: number; long?: number; flare?: number; skirt?: number; pock?: boolean; side?: boolean; cuff?: boolean; seam?: boolean; tex?: string }
export const LEGS: Record<string, LegCut> = { trousers: {}, jeans: { seam: true }, cuffed: { cuff: true }, cargo: { wide: 1.12, pock: true }, wide: { wide: 1.2, flare: 1.35 }, bell: { flare: 1.5 }, leggings: { wide: .86 }, track: { side: true, wide: 1.05 }, shorts: { long: .55, wide: 1.12 }, capri: { long: .75 }, hotpants: { long: .28 }, skirt: { skirt: .3, flare: 1.3 }, pencil: { skirt: .36, flare: 1.02 }, long: { skirt: .62, flare: 1.4 }, kilt: { skirt: .34, flare: 1.22, tex: 'plaid' }, breeches: { long: .72, wide: 1.2 } };
export const SHOES: Record<string, { /** how high the shaft is */ shaft?: number; sole?: boolean; toe?: string; open?: boolean; heel?: boolean; big?: number }> = { shoe: {}, sneaker: { sole: true, big: 1.04 }, hightop: { sole: true, shaft: .1, big: 1.04 }, boot: { shaft: .14, big: 1.05 }, wellie: { shaft: .26, big: 1.06 }, tall: { shaft: .3 }, heel: { heel: true, big: .86 }, flat: { big: .88 }, sandal: { open: true }, bare: { open: true }, glow: { sole: true, shaft: .12, big: 1.1 } };
export const PRINTS = ['stripes', 'band', 'half', 'logo', 'number', 'dots', 'sash', 'camo', 'raglan', 'flowers', 'star', 'heart', 'cross', 'neon'];
export const MARKS = ['freckles', 'scar', 'cheekscar', 'mole', 'blush', 'paint', 'stripes', 'tattoo', 'plaster', 'birthmark', 'vitiligo', 'liner'];
