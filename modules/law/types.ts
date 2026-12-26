// What a game writes down about its law. The rules are in rules.ts, the people and screens in index.ts, the guide in README.md.
import type { Game, Look } from '../../src/api';

/** what officers do when they reach you: ask for the fine, take you along, or shoot */
export type Act = 'stop' | 'arrest' | 'shoot';
/** Parts a game can switch off with `without`. */
export type Part = 'witnesses' | 'descriptions' | 'bribes' | 'talking' | 'buying' | 'laws' | 'beats' | 'bounties' | 'bodies' | 'arrest' | 'locker';

export interface CrimeDef { id: string; /** as it stands on the list: "Theft" */ name: string; /** how much it heats the area up, 0 to 100 */ weight: number; /** in the money of `pay` */ fine: number }
/** One step of the answer. The highest tier whose `from` is reached counts. */
export interface Tier { /** heat, 0 to 100 */ from: number; /** how many officers come */ n: number; act: Act; name: string; /** seconds they look for you before they give up */ search: number }
export interface ForceDef {
  id: string; name: string; /** one of them: "a constable" */ one?: string; color: string; looks: Look[]; /** what they carry, from KIT in src/humans.ts. A tier that shoots uses `armed` */ kits: string[]; armed?: string[]; tiers: Tier[];
  /** 0: every one of them takes a bribe. 1: none does */ honest: number;
  /** what the captain costs, and for how many days. Left out: cannot be bought */ price?: number; days?: number;
  /** hours until somebody new takes the place of one who died */ replace?: number;
  /** passed on to the chase module for the look of their cars */ car?: { model: string; cols?: string[] };
  says?: Partial<Record<Line, string[]>>;
}
export type Line = 'stop' | 'arrest' | 'shoot' | 'lost' | 'found' | 'bribed' | 'honest' | 'desk' | 'body';
export interface Station {
  id: string; force: string; name: string; /** on the ground floor. Officers start and end here */ x: number; y: number; /** how many work here */ staff: number;
  /** a squad that only sets out from this tier on: 0 is the first */ from?: number; looks?: Look[]; kits?: string[]; tough?: number;
  /** where they stand when nothing is going on, from x, y */ posts?: { x: number; y: number; a?: number }[];
  /** rounds that some of them walk, in world metres. One officer each */ beats?: { x: number; y: number }[][];
  /** from x, y: where fines are paid, where you are let go, where your things are kept */ desk?: { x: number; y: number }; out?: { x: number; y: number }; locker?: { x: number; y: number };
}
/** A part of the map with one force, or with none. What you did is remembered for each area. */
export interface Area { id: string; name: string; /** left out: nobody comes here */ force?: string; /** district ids of the map */ districts?: string[]; /** or a circle. Circles go before districts */ at?: { x: number; y: number; r: number } }
/** Something that is only a crime while the law stands. The player and others can pay to pass or repeal it. */
export interface LawDef {
  id: string; name: string; about: string; crime: string; /** from the start */ on?: boolean; /** areas, all if left out */ areas?: string[]; /** to pass or repeal it. Left out: cannot be changed with money */ price?: number;
  /** asked four times a second: is it being broken right now */ when?(g: Game): boolean;
  /** or a bus event that breaks it, with a test */ event?: string; test?(g: Game, e: any): boolean;
  /** seconds of breaking it in plain sight before it counts, with a word of warning. 4 by default for `when` */ grace?: number; warn?: string;
}
/** A group with money. It buys what it likes, unless the player got there first. */
export interface Buyer { id: string; name: string; /** the `side` of its people in the game */ side?: string; /** a day */ income: number; /** laws it wants to stand or to fall */ wants?: Record<string, boolean> }

export interface Content {
  /** the item that is money */ pay: string; crimes: CrimeDef[]; forces: ForceDef[]; stations: Station[]; areas: Area[]; laws?: LawDef[]; buyers?: Buyer[];
  /** by phone it takes seconds. On foot the witness has to run to an officer or a station */ call?: 'phone' | 'foot'; /** seconds on the phone, 6 by default */ secs?: number;
  /** hours until the worst heat has cooled off by itself, 48 by default */ forget?: number;
  /** what an arrest costs. hours pass in a blink, 2 by default. takes: weapons go to the locker when the fine was not paid, always or never */ jail?: { hours?: number; takes?: 'unpaid' | 'always' | 'never' };
  without?: Part[];
}

/** What somebody can tell about you. Colours are #rrggbb. */
export interface Desc { top?: string; kind?: string; hat?: string; hatCol?: string; hair?: string; /** they would know the face again */ face?: boolean; armed?: boolean; car?: { uid?: string | number; kind?: string; name?: string } }
/** How the player looks to somebody right now. */
export interface Seen extends Desc { /** the face is hidden */ masked?: boolean; /** close enough to see the face */ near?: boolean; /** dressed as one of them */ guise?: boolean; /** inside something that hides the driver's clothes */ closed?: boolean }

export interface Wanted { heat: number; fine: number; list: { id: string; n: number }[]; desc: Desc | null; /** the hour of the last report */ at: number }
export type Phase = 'go' | 'chase' | 'search';
/** An answer that is under way. x, y is where they last knew you to be. */
export interface Hunt { area: string; force: string; phase: Phase; x: number; y: number; lv: number; vx: number; vy: number; /** seconds since somebody saw you */ gone: number; /** seconds left to search */ left: number; /** nobody knows who did it, they only look around */ cold?: boolean; /** seconds until they may stop you again after you ran */ ran: number; /** they reached the place at least once */ there?: boolean; tried?: boolean }
/** Somebody is telling the law about you. crimes is empty for a body or a face they know from a poster */
export interface Call { pid: string; crimes: { id: number; crime: string; against?: string }[]; area: string; x: number; y: number; lv: number; desc: Desc; /** seconds, and how many it takes */ t: number; need: number; cop: boolean; cold?: boolean; said?: boolean }
export interface Out { until: number; gen: number }
export interface State {
  hour: number; wanted: Record<string, Wanted>; hunt: Hunt | null; calls: Call[]; /** officers who are dead or knocked out, by post */ out: Record<string, Out>; gen: Record<string, number>;
  bought: Record<string, { by: string; until: number }>; laws: Record<string, boolean>; bounty: Record<string, { n: number; by: string }>; purse: Record<string, number>; news: { h: number; text: string }[];
  locker: { station: string; due: number; weps: any[] } | null; rides: (string | number)[]; /** officers who are not at their post */ away: { k: string; job: string; x: number; y: number; lv: number }[]; met: Record<string, 1>;
}

// ---------- what the game supplies ----------
export interface Unit { id: string; force: string; tier: number; seats: number; /** the station or beat it leaves from */ x: number; y: number; car?: ForceDef['car'] }
export interface Goal {
  /** wait: stand still with the doors free while the officers are out */ mode: 'go' | 'chase' | 'search' | 'home' | 'wait'; /** where the player was last seen, which is not always where the player is */ x: number; y: number; /** the way the player went then, metres a second */ vx: number; vy: number;
  /** one unit in a chase leads, the others can cut off or block */ lead: boolean; /** this unit sees and knows the player now, so it may read the real position. Lapses 0.6 s after the last steer */ contact: boolean;
}
/** Chase driving, from another module. Without it officers walk everywhere. */
export interface Drive {
  /** false: it cannot go by car, the officers walk */ send(g: Game, unit: Unit, goal: Goal): boolean;
  /** four times a second */ steer(g: Game, id: string, goal: Goal): void;
  /** null when it is wrecked or gone. boxed: seconds the player's car has been held in */ at(g: Game, id: string): { x: number; y: number; a?: number; speed?: number; stopped: boolean; boxed?: number } | null;
  /** how clearly that car could see the player now, 0 to 1, whoever it is */ sees?(g: Game, id: string): number;
  /** it is back home, take it off the road */ recall(g: Game, id: string): void;
}
export interface Options {
  /** who answers at a place: a force id, null for nobody. Left out: the areas decide */ force?(g: Game, x: number, y: number): string | null | undefined;
  /** who can see a spot: pids. Left out: everybody near with a clear view who faces it */ witnesses?(g: Game, x: number, y: number): string[];
  /** would this person call the law on the player */ tells?(g: Game, pid: string): boolean; /** 0 to 1: how likely a witness calls at all, 1 if left out */ calls?(g: Game, pid: string): number; /** does this person know the player's face already */ knows?(g: Game, pid: string): boolean;
  /** 0 to 1: how well the player talks. Lowers fines, and is the chance to talk your way out */ charm?(g: Game): number;
  /** does this look hide the face */ masked?(look: Look): boolean;
  /** the crime of taking from this container, or null */ owned?(g: Game, spot: any): string | null; /** does somebody miss this vehicle. Asked the first time you get in */ theirs?(g: Game, v: any): boolean;
  /** -100 to 100: what a buyer thinks of the player */ feels?(g: Game, id: string): number; /** is this buyer still around */ alive?(g: Game, id: string): boolean;
  drive?: Drive;
}
