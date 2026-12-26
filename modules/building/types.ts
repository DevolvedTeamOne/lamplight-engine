// What can be built, as data. A game writes a list of materials and pieces, or takes the standard ones from stock.ts and changes them.

/** how much of what, by the names in ITEM of game/data.ts */
export type Costs = Record<string, number>;

/** What walls, floors and roofs are made of. */
export interface Material {
  id: string; /** what the player reads */ name: string;
  /** a name from src/matter.ts: what hurts it, how it sounds and flies */ matter: string;
  /** the damage one metre takes before there is a way through */ tough: number;
  /** surfaces from SURFACES in game/art.ts and the colour over them */ wall: string; col: string; floor: string; /** a colour of GTINT in src/world.ts, by number, for floors under a roof */ tint: number;
  /** what is paid with, and how much of it one metre of wall takes */ item: string; cost: number;
}

export type Tab = 'walls' | 'floors' | 'home' | 'power' | 'garden' | 'defence' | 'tools';
/** How a piece is put down: on the line between two tiles, on tiles, as a thing that stands free, or on something that is already there */
export type How = 'edge' | 'floor' | 'roof' | 'gable' | 'stairs' | 'room' | 'thing' | 'boards' | 'plates' | 'wire' | 'mend' | 'remove';
/** What a thing does once it stands. See does.ts */
export type Does = 'bed' | 'store' | 'lamp' | 'flood' | 'generator' | 'solar' | 'battery' | 'switch' | 'barrel' | 'planter' | 'spikes' | 'alarm' | 'shock' | 'sentry' | 'post' | 'fire';

export interface Piece {
  id: string; name: string; /** one short sentence for the player */ info: string; tab: Tab; how: How;
  /** the edge code of walls, doors and fences */ code?: number;
  /** ids of the materials it can be made of, all of them when left out. An empty list: it is what it is, and only `needs` is paid */ of?: string[];
  /** how many metres of wall it costs, 1 when left out */ size?: number; /** what it costs besides, or instead */ needs?: Costs;
  /** things: a name from PROPS, what it does, and the damage it takes */ prop?: string; does?: Does; hp?: number;
  /** electricity: what it gives or takes, and what it can store */ gives?: number; takes?: number; keeps?: number;
}

/** One metre of wall, window, door or fence. `was` is what stood there before, so that taking it down leaves the map as it was. */
export interface Edge { p: string; m: string; code: number; was: number; /** planks nailed across, and what they cover */ boards?: number; under?: number; plates?: number; /** it was broken open: it can be put up again for half the price */ down?: number }
/** One tile of floor. On an upper level it is the roof of the one below. n counts up: the oldest tile of a house names it */
export interface Tile { m: string; n: number }
export interface Flight { x: number; y: number; lv: number; up: 'n' | 'e' | 's' | 'w'; m: string }
/** a pitched roof over a rectangle of tiles */
export interface Gable { x: number; y: number; w: number; h: number; lv: number; m: string; n: number }
/** Anything that stands free. */
export interface Thing { id: number; p: string; x: number; y: number; lv: number; rot: number; hp: number; /** switched on */ on?: boolean; /** hours of fuel, or charge */ fuel?: number; charge?: number; /** litres */ water?: number; /** a planter: how far the plants are, 0 to 1, or nothing when it is empty */ grown?: number; rounds?: number; /** who stands guard here */ who?: string }

export interface Saved { v: 1; n: number; edges: Record<string, Edge>; tiles: Record<string, Tile>; flights: Flight[]; gables: Gable[]; things: Thing[]; wires: [number, number][]; at?: number }

/** what an attack on the base looks like */
export interface Raid { /** how many foes */ n: number; /** they come from here, or from all sides */ from?: number; /** metres from the player */ far?: number }

export interface Options {
  materials?: Material[]; pieces?: Piece[];
  /** may this be built here, on this level? Yes, no, or a sentence that says why not. Asked for every tile and every metre */ can?(p: Piece, x: number, y: number, lv: number, g: any): boolean | string;
  /** building costs nothing */ free?: boolean;
  /** metres the player can reach, 11 when left out */ reach?: number;
  /** how much comes back for an undamaged piece that is taken down, 1 when left out: nobody loses anything by trying */ refund?: number;
  /** pieces that have to be found or learnt first */ knows?(p: Piece, g: any): boolean;
  /** scrap from furniture of the map that is taken apart in build mode, or null to leave it alone */ salvage?: ((prop: any, g: any) => Costs | null) | null;
  /** asked when it gets dark: attacks on the base in this night, or null. No attacks when left out */ night?(size: number, g: any): Raid | null;
}
