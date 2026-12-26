// The shape of factions, the places they hold, and a save. The content is in game/factions.ts. Read this first.
import type { Look } from '../../src/api';

/**
 * How they treat a stranger near their place.
 * open: come in. toll: pay to pass. guard: two warnings, then they shoot. raid: they shoot, and they start most of the fights.
 */
export type Temper = 'open' | 'toll' | 'guard' | 'raid';
export interface FactionDef {
  id: string; name: string; color: string; about: string; temper: Temper;
  leader: { name: string; look: Look; kit?: string }; /** takes over when the leader dies. Left out: the faction may fall apart */ heir?: string;
  /** what the others wear and carry */ looks: Look[]; kits: string[];
  /** kinds of place they prefer */ likes?: string[]; /** the site they start at. Left out: the best free one */ seat?: string;
  /** hour of the game at which they appear, 0 when left out */ from?: number; /** 5 to 100 */ strength?: number; /** price of passing, in the item Content.pay */ toll?: number;
  /** true: does not come by itself, only when there are too few others. Each comes once */ reserve?: boolean;
  /** what they say. Every list may be left out */ says?: Partial<Record<Say, string[]>>;
}
export type Say = 'hail' | 'warn' | 'last' | 'toll' | 'paid' | 'friend' | 'raid';
/** A place that can be held. */
export interface Site {
  id: string; name: string; x: number; y: number; kind: string;
  /** what it brings its holder every day. The player gets it too */ gives?: Record<string, number>;
  /** where people stand, relative to x and y. Left out: a ring around the middle */ posts?: { x: number; y: number; a?: number; job?: 'sit' | 'work' | 'patrol'; route?: { x: number; y: number }[] }[];
  /** level, 0 when left out */ lv?: number; alarm?: { x: number; y: number }; power?: { x: number; y: number }; /** how far it reaches, 16 when left out */ r?: number;
}
export interface Content {
  factions: FactionDef[]; sites: Site[];
  /** the item that tolls and gifts are paid in */ pay: string;
  /** at least this many factions, as long as there are reserves, 2 when left out */ least?: number;
  /** metres within which factions are neighbours, 400 when left out */ reach?: number;
  /** metres from the player within which nothing changes by itself, 120 when left out. People are put out at 85, so keep it above that */ near?: number;
  /** hours after which a new game begins to move, 0 when left out */ quiet?: number;
}

export interface Held {
  by: string; /** hour since */ since: number; /** people who belong here */ men: number;
  /** numbers of the ones who are gone: dead, choked out, fled */ gone: number[];
  /** changes with every new holder, so that the dead of one do not count for the next */ ep: number;
}
export interface Faction {
  /** waiting: not here yet. broken: gone for good */ st: 'waiting' | 'alive' | 'broken'; str: number;
  /** what they think of the player, -100 to 100 */ like: number; leader: 'alive' | 'dead' | 'heir'; seat?: string; /** until this hour they shoot at the player on sight */ mad: number; /** until this hour the toll is paid */ pass: number; met?: boolean;
}
/** People on their way to take a place. */
export interface Raid { by: string; at: string; /** hour they arrive */ h: number; n: number; /** the player is there to see it */ live?: boolean }
/** Something a faction asked the player to do: empty a place of somebody else. */
export interface Job { by: string; at: string; from: string; until: number }
export interface News { h: number; text: string; x?: number; y?: number; by?: string }
export interface State {
  v: 1; /** last hour that was worked out */ hour: number; ep: number; factions: Record<string, Faction>; held: Record<string, Held>;
  /** pairs that fight each other, to the hour it began */ feuds: Record<string, number>; raids: Raid[]; news: News[]; /** places nobody wants until that hour */ rest: Record<string, number>; job?: Job;
}
