// The shape of a game's things: what can be worn, found, made and traded. The content is in game/goods.ts. Read this first.
import type { Frame, Look, Parts } from '../../src/api';

/** How rare something is, from plain to splendid. The order in the content is the order on screen. */
export interface Rarity {
  /** what the card calls it */ name: string;
  /** how often it comes up, against the others. 0: only given on purpose */ w: number;
  /** how strongly luck helps it: 1 adds its own weight once more for every 25 luck */ luck: number;
  /** how many extras */ extras: number;
  /** chance that it also has a power, 0 to 1 */ power?: number;
  /** has a drawback, and stronger extras for it */ curse?: boolean;
  /** a find like this is an event: it lies on the ground under a pillar of light, and its card is turned over. 1 to 3, how loud that is */ show?: number;
  /** what three of these become when they are combined. '!' is a one of a kind piece the player does not have yet */ next?: string;
  /** what the rarity alone is worth, in money */ value: number;
}
/** When a power looks up: a hit, a kill, being hurt, dodging, shoving, every few steps, a swing that hits nothing yet, a shot, a full magazine, a search, or simply time going by. */
export type When = 'hit' | 'kill' | 'hurt' | 'dodge' | 'shove' | 'step' | 'swing' | 'shot' | 'reload' | 'search' | 'time';
/** One thing a power does. n is the number of the power, see Power.n. */
export interface Act {
  /** bolt: lightning that jumps on. burst: hurts and pushes everybody around. fire, cloud: on the ground. status: burn, chill, freeze, poison, bleed or stun. blades: circle around the player. shards: fly at the nearest foes. pull: drags them together. echo: the same blow once more, a moment later. heal, stamina, buff: for the player. slow: time. drop: opens a table. lure: a noise somewhere else. call: a function in Content.acts */
  do: 'bolt' | 'burst' | 'fire' | 'cloud' | 'status' | 'blades' | 'shards' | 'pull' | 'echo' | 'heal' | 'stamina' | 'buff' | 'slow' | 'drop' | 'lure' | 'call';
  /** where: at the one that was hit or killed, or at the player. Left out: at them, if there is somebody */ at?: 'them' | 'me';
  /** n times this. 1 when left out */ k?: number;
  /** n is a percentage of the damage that set it off */ share?: boolean;
  /** metres. For pull: n when left out */ r?: number; secs?: number; /** how many bolts, blades or shards */ n?: number;
  status?: 'burn' | 'chill' | 'freeze' | 'poison' | 'bleed' | 'stun'; /** for clouds */ kind?: 'rot' | 'frost' | 'smoke';
  /** for a buff. A value of 'n' is the number of the power */ stats?: Record<string, number | 'n'>; /** the buff adds up this many times */ stack?: number;
  table?: string; /** a name in Content.acts */ call?: string;
}
/** An extra that changes how a thing plays: when this happens, that happens. */
export interface Power {
  name: string;
  /** whole sentences for the card. {n} is its number */ line: string;
  /** the number, picked between the two */ n: [number, number];
  when: When; /** and only if all of these are true: see CONDITIONS in rules.ts, or a name from Content.when */ if?: string | string[];
  /** in percent, 100 when left out */ chance?: number; /** only every so many times */ every?: number; /** seconds until it can happen again. For 'time' the seconds between */ rest?: number;
  do: Act[]; /** numbers it gives on top, all the time */ stats?: Record<string, number>;
  w: number; /** slots it can be on, and melee or gun for weapons. Left out: anything */ fits?: string[];
  /** proper names for pieces that have it: "Last Ember" */ names?: string[]; /** a school from theme.ts, for its colour and icon */ school: string;
}
/** Pieces that belong together. A one of a kind piece says which set it is from. */
export interface GearSet { name: string; bonus: { /** worn at the same time */ n: number; stats?: Record<string, number>; /** a power, at its best */ power?: string; line?: string }[] }

/** Something to wear. */
export interface GearDef {
  name: string; slot: string; w: number;
  /** what every one of them gives */ stats: Record<string, number>;
  /** a line for the card */ line?: string;
  /** changes to how the wearer looks */ look?: Partial<Look>;
  /** a name from pix.ICON. Left out: the icon of its slot */ icon?: string;
  /** the picture on its card, built from boxes and balls about a metre wide around 0, 0, 0. Left out: somebody wearing it, or its icon */ art?: (P: Parts, F: Frame) => void;
}
/** An extra on a piece of gear. Each number is picked between the two. */
export interface Trait { name: string; stats: Record<string, [number, number]>; w: number; /** only on these slots */ slots?: string[]; /** its name stands behind the thing: "Cap of the Road" */ behind?: boolean; /** a colour that finds its way into the cloth */ tint?: string }
/** One of a kind: always the same, found once. */
export interface Unique { name: string; base: string; stats: Record<string, number>; line: string; /** what it can do by itself */ power?: string; /** the set it belongs to */ set?: string; /** 'holo' when the content has that rarity, or gold */ rarity?: string; look?: Partial<Look>; art?: GearDef['art'] }
/** A piece somebody owns. Plain data, saved as it is. */
export interface Gear { uid: number; base: string; rarity: string; traits: { id: string; r: number }[]; unique?: string; rerolls?: number; power?: { id: string; r: number }; /** how often it was made better, 0 to 3 */ up?: number; /** nobody has looked at it yet */ fresh?: 1 }

/** One thing a table may give. Exactly one of item, gear, weapon, card, recipe, unique, set and table says what. */
export interface Row {
  item?: string; /** a base, or true for any */ gear?: string | true; /** a base from data.ts, or true for any */ weapon?: string | true; card?: true; /** for gear and weapons: the rarity. A weapon with a power is always a named one */ rarity?: string; power?: true | string; /** a recipe, or true for one the player does not know */ recipe?: string | true; /** a one of a kind piece, or true for any the player has not found */ unique?: string | true; /** the same, of one set, or true for any set. The ones somebody already wears a part of come first */ set?: string | true; /** another table */ table?: string;
  n?: [number, number]; w: number;
  /** better luck makes this row more likely: 1 doubles its weight at 100 luck */ luck?: number;
  /** a condition by name, see Content.when */ if?: string;
}
export interface Table {
  rolls: [number, number]; rows: Row[]; /** always given on top */ always?: Row[];
  /** weight of finding nothing in a roll */ nothing?: number;
  /** after an empty search the weight of nothing shrinks by this share each time, so bad luck ends. 0.25 is a good number */ mercy?: number;
  /** what comes out of here is better: added to the luck of the player */ luck?: number;
}
export interface Recipe {
  id: string; name: string; needs: Record<string, number>;
  makes: { item?: string; n?: number; gear?: string | true; luck?: number };
  /** where: bench, camp, or a name of your own opened with g.goods.craft(). Left out: anywhere */ at?: string;
  /** must be learned first */ secret?: boolean; /** things that must be there and are not used up */ tools?: string[]; /** minutes it takes */ mins?: number; note?: string;
}
export interface Shop {
  id: string; name: string;
  /** a person who trades. Their opinion moves the prices */ who?: string; /** or a place to stand */ at?: { x: number; y: number; /** level, 0 when left out */ lv?: number };
  /** what it sells: item and how many it likes to have */ sells: Record<string, number>;
  /** how many pieces of gear, and from which bases (left out: any) */ gear?: { n: number; luck?: number; bases?: string[] };
  /** what it buys, or true for everything with a value. It always buys what it sells */ buys?: string[] | true;
  /** what is worth more or less here: { food: 1.4 }. This is what makes carrying goods between places pay */ local?: Record<string, number>;
  /** money it has each day */ cash: number; /** hours it is open. Left out: always */ hours?: [number, number]; /** days between deliveries, 1 when left out */ every?: number;
}
/** A box that is there on purpose. */
export interface Chest { id: string; name: string; x: number; y: number; /** level, 0 when left out */ lv?: number; table: string; /** fills up again after this many days */ again?: number; /** an item it takes to open it */ key?: string; /** its metal has the colour of this rarity, and a little light comes out */ rarity?: string }

export interface Content {
  /** the item that is money */ money: string;
  /** what one of each item is worth, in money. May be a fraction */ value: Record<string, number>;
  /** small things change hands in bundles: { rounds: 6 } */ lot?: Record<string, number>;
  slots: Record<string, { name: string; icon: string }>;
  gear: Record<string, GearDef>; traits: Record<string, Trait>; /** drawbacks of cursed pieces */ curses: Record<string, Trait>; uniques?: Record<string, Unique>;
  /** how rare things can be. Left out: steel, bronze, silver, gold and cursed, without powers */ rarities?: Record<string, Rarity>;
  /** extras that change how a thing plays */ powers?: Record<string, Power>; sets?: Record<string, GearSet>;
  /** functions of your own for `do: 'call'` */ acts?: Record<string, (g: any, e: { n: number; x: number; y: number; d?: any; dmg: number }) => void>;
  /** bad luck ends: rarity to [after so many finds without one it gets likelier, after so many it is certain] */ mercy?: Record<string, [number, number]>;
  /** places that are worth a trip: a type of building or a district, what may be found in every container there on top, and how much better the luck is */ places?: Record<string, { table?: string; luck?: number }>;
  /** what making a piece better costs, in money, one number for each step */ upgrade?: number[]; /** what putting a known power on another piece costs */ imprint?: number;
  tables: Record<string, Table>;
  /** extra finds in the containers of the engine: kind of container (LOOT in data.ts) to table */ containers?: Record<string, string>;
  /** what foes leave behind: rank, a trait of theirs (burning, frozen...), fighter or boss, to table */ drops?: Record<string, string>;
  recipes: Recipe[]; shops: Shop[]; chests?: Chest[];
  /** conditions for rows. For powers `m` is the moment: who was hit (m.d), how hard, and with what */ when?: Record<string, (g: any, m?: any) => boolean>;
  /** pieces that fit in the bag, 16 when left out */ room?: number;
}
export interface ShopState { stock: Record<string, number>; gear: Gear[]; cash: number; day: number; /** how much of a thing the player brought lately */ glut: Record<string, number> }
export interface State { v: 1; bag: Gear[]; worn: Record<string, Gear>; known: string[]; dry: Record<string, number>; found: string[]; shops: Record<string, ShopState>; opened: Record<string, number>; next: number; /** powers the player has taken out of a piece, and how good */ powers: Record<string, number>; /** finds that nobody has picked up */ ground: Fallen[]; /** where the random numbers of finds stand */ rnd?: number }
/** Something splendid on the ground. */
export interface Fallen { x: number; y: number; lv: number; gear?: Gear; /** a weapon, as the engine keeps it */ weapon?: any; /** seconds since it fell, for the first moment */ t?: number }
