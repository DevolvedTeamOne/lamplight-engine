import type { Look } from '../../src/api';
/** A colour like #a0b0c0, or the name of a palette of the wardrobe */ export type Dye = string;
/** how often (0 to 1), which kinds, in which colours */ export type Maybe = [chance: number, kinds: string[], dyes?: Dye[]];
/** Whom an outfit is for. Everything left out fits everybody */
export interface For { trade?: string[]; place?: string[]; side?: string[]; style?: string[]; body?: 'f' | 'm'; age?: [number, number]; temp?: Temp[] }
export type Temp = 'hot' | 'mild' | 'cold';
export interface Outfit {
  /** how often it is picked, 1 is normal */ w?: number; for?: For;
  /** cuts from CUTS in src/wear.ts */ top: string[]; dyes: Dye[]; under?: Dye[]; second?: Dye[]; print?: Maybe; cloth?: [number, ('plaid' | 'knit' | 'leather')[]];
  /** from LEGS */ legs: string[]; legDyes: Dye[]; socks?: [number, Dye[]]; /** the second colour of the legs */ side?: Dye[];
  /** from SHOES */ shoes: string[]; shoeDyes: Dye[]; hat?: Maybe; specs?: Maybe; mask?: Maybe; neck?: Maybe; pack?: Maybe; bag?: [number, Dye[]]; gear?: [number, string[]]; gloves?: [number, Dye[]]; cape?: [number, Dye[]]; glow?: [number, Dye[]]; tie?: Maybe;
  /** patches and faded cloth, from and to */ worn?: [number, number]; /** set as it is, last */ fix?: Partial<Look>; /** haircuts and face marks that go with it */ hair?: string[]; dyed?: number; marks?: [number, string[]];
}
export interface Wardrobe {
  palettes: Record<string, string[]>; skins: string[]; /** natural hair, dark to light, and dyed */ hairs: string[]; dyed: string[]; greys: string[]; eyes: string[];
  outfits: Record<string, Outfit>;
  /** colours and signs of groups: everybody with this `side` wears something in its colour */ sides?: Record<string, { dyes: string[]; second?: string[]; gear?: string[]; outfits?: string[] }>;
  /** what people have at hand when it rains or freezes */ rain?: { coats: string[]; dyes: Dye[]; umbrellas: Dye[]; share: number }; cold?: { coats: string[]; dyes: Dye[]; hats: string[]; necks: string[] };
  /** good looks to start from in the creator */ stars?: { name: string; look: Look }[];
}
/** What is known about somebody. The same seed with the same facts gives the same person */
export interface Who { seed: number; age?: number; body?: 'f' | 'm'; trade?: string; place?: string; side?: string; style?: string; temp?: Temp; /** the name of an outfit, instead of a fitting one */ outfit?: string }
/** the weather, as clothes see it */ export interface Sky { rain: number; cold: number; snow?: number }
