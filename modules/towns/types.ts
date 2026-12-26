// MapSpec is what you write to get a map, MapDoc is the map as plain JSON, TownMap is what the game works with. All positions are world metres (one tile is one metre): x runs to the lower right, y to the lower left.
import type { Building, Land, Region } from '../../src/api';
import type { Pen } from './pen';
import type { Sheet } from './sheet';
import type { XY } from './geo';

/** Names with weights: { house: 6, shop: 1 } gives six houses for every shop. */
export type Mix = Record<string, number>;
export type Side = 'n' | 'e' | 's' | 'w';
/** A place in a town: metres from its middle, or a word. */
export type At = XY | 'centre' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

// ---------- what you write ----------
export interface MapSpec {
  /** another number gives another map with the same places */ seed?: number;
  /** side of the map in cells of 64 m. Saves depend on it, so settle it early */ cells: number;
  /** the country between the towns: a name from LANDS or one of your own */ land?: string | LandLook; /** many countries and a sea instead of one land, from modules/worldgen */ lie?: LieDoc;
  /** what the open country is called, and its school */ country?: { name: string; region?: Region };
  /** the school of every place that names none */ region: Region;
  towns: TownSpec[];
  /** places outside of towns, each on a piece of ground of its own. A track to the nearest road is laid by itself */ places?: PlaceSpec[];
  /** roads between towns and places. Left out: every town is joined to the network by the shortest way */ roads?: RoadSpec[];
  rivers?: { pts: XY[]; /** width in metres */ w: number }[]; lakes?: { x: number; y: number; rx: number; ry: number }[];
  /** ids of a landmark or place, or a position */ start: string | XY; home: string | XY;
  /** your own, or changed ones, by name. They come before the built-in ones */ styles?: Record<string, Style>; kinds?: Record<string, Kind>; grounds?: Record<string, Ground>;
  /** cars to drive away in: vehicle models, and the share of parked cars that are one */ drive?: { models: string[]; share: number };
  /** the number of the first building, when you have made others by hand */ firstId?: number;
}
export interface TownSpec {
  id: string; name: string; /** a name from STYLES or one of your own */ style: string | Style;
  x: number; y: number; /** metres from the middle to the edge */ r: number; region?: Region;
  /** neighbourhoods. A spot belongs to the nearest one. Left out: the town is one quarter */ quarters?: QuarterSpec[];
  /** a town with a number of its own keeps its layout when the map gets another one */ seed?: number;
  landmarks?: LandmarkSpec[]; /** street names to use first, the main street in front */ streets?: string[];
}
export interface QuarterSpec {
  id: string; name: string; at: At; region?: Region; /** what is built here, instead of the mix of the style */ mix?: Mix;
  /** walls, roofs and ground of another style. The streets stay those of the town */ look?: string | Style; /** foes for every full cell */ foes?: number;
}
/** Either a building on a street (`kind`), or a piece of ground with a street around it (`ground`). */
export interface LandmarkSpec { id: string; name: string; at?: At; /** a building, by its name in KINDS */ kind?: string; /** a ground, by its name in GROUNDS */ ground?: string; /** for a ground: width and depth in metres */ size?: XY; /** the text on the sign, or false for none */ sign?: string | false }
export interface PlaceSpec { id: string; name: string; x: number; y: number; ground: string; size?: XY; region?: Region }
export interface RoadSpec { from: string | XY; to: string | XY; /** points it passes on the way */ via?: XY[]; look?: 'highway' | 'road' | 'track'; name?: string; /** straight pieces instead of a soft line */ straight?: boolean }

// ---------- looks ----------
/** half is half the roadway, walk the pavement on each side, both in metres. The names `lanes` (each way) and `speed` are kept free for traffic. */
export interface RoadLook { half: number; walk: number; mat: string; side: string; /** colour of the dashes in the middle */ dash?: string; /** metres between lamps, and which prop they are */ lamps?: number; lamp?: string; /** a parked car every so many metres of kerb, about */ cars?: number; /** things on the pavement, one roll every 12 m; 'nothing' counts */ stuff?: Mix; /** striped crossings */ zebra?: boolean }
export type Pattern = 'grid' | 'lanes' | 'rings' | 'ribbon' | 'loops' | 'canals';
export interface Style {
  pattern: Pattern; /** metres from street to street, along x and along y. Lanes, rings and loops use the first */ block: XY;
  main: RoadLook; side: RoadLook;
  /** what is built: along main streets, in the middle, and towards the edge */ mix: { main: Mix; centre: Mix; edge: Mix };
  /** walls and roofs every ordinary building wears here. Kinds with `own` keep their own */ walls?: { ext: string[]; cols: string[]; roofs: string[]; roof?: 'gable' | 'flat' };
  /** more or fewer storeys than the kind asks for */ tall?: number;
  /** metres between neighbours, from and to; at least 1 */ gap: XY; /** ground between the buildings, and a second one in patches */ ground: string; patch?: string;
  /** trees and things behind the houses, for every 100 square metres left free */ trees: Mix; treesPer: number; clutter: Mix; clutterPer: number;
  /** depth of the gardens behind homes in metres, and the edge code around them (api.ts Edge) */ garden?: { depth: number; edge: number };
  /** a high wall around the town, open where roads come in */ wall?: boolean;
  /** what streets are called after their name */ words: string[]; /** foes for every full cell */ foes: number;
}
/** Open country. */
export interface LandLook { /** rocks that stand in broken lines along the slopes, only on maps with a lie of the land */ ridges?: Mix; /** what the sea leaves in a line along the shore */ strand?: Mix; /** what grows in tufts farther up a beach */ dunes?: Mix; ground: string; patch: string; /** where patches lie, 0 none to 1 all */ patches: number; trees: Mix; /** trees in a full wood, for every 100 square metres */ treesPer: number; /** share of the land that is wood */ woods: number; /** share of the land that is fields, their ground and what grows there */ fields: number; crop: string; /** ground of the fields that rest this year */ fallow?: string; plant?: 'corn' | 'reed'; things: Mix; /** things for every cell */ thingsPer: number; foes: number; /** what a look of your own is called in MapDoc.lie */ name?: string; /** 0 to 1 for the weather: snow stays at .8 */ cold?: number; misty?: number }
/** The lie of the land: square grids of n x n samples, each in the middle of `step` metres, as runs of bytes in base64 (pack() in lie.ts). modules/worldgen writes it. */
export interface LieDoc { step: number; n: number; /** the countries, by name from LANDS or of your own */ looks: (string | LandLook)[]; /** which of them */ clime: string; /** 128 plus the metres to the shore, more in the sea and in lakes */ sea: string; /** 0 at the shore to 255 */ high: string }
/** One kind of building. */
export interface Kind {
  /** the type the engine knows: it picks doors, windows and floors by it */ type: string;
  /** what people do here: home, shop, food, drink, work, store, care, faith, order, fun. For routines, shops and loot */ use: string;
  /** metres along the street, and into the plot */ w: XY; d: XY; storeys?: XY; storey?: number;
  roof?: 'gable' | 'flat' | 'none'; ext?: string[]; cols?: string[]; roofs?: string[]; inCol?: string[]; /** keeps its own walls in every style */ own?: boolean;
  /** floor surface and tint (GTINT in world.ts) */ floor: string; tint?: number;
  /** gives it a name and a sign: "Holt Bakery". names are used as they are */ words?: string[]; names?: string[]; lit?: boolean; signCols?: [string, string];
  /** metres of front yard */ setback?: number; garden?: boolean; /** a garage door of three metres instead of a front door */ gate?: boolean;
  /** furniture along the back wall, rows of one thing in the room, things beside the front door */ things: string; rows?: string; out?: string;
}
/** A piece of ground that is drawn as a whole: a park, a market, a yard. */
export interface Ground {
  size: XY; /** what others see in the list of sites, such as "camp" or "yard" */ kind: string;
  /** puts up the buildings, once, while the map is planned */ lay?(s: Site, build: (kind: string, dx: number, dy: number, w: number, d: number, facing: Side, o?: { name?: string; sign?: string | false }) => void): void;
  /** everything else. s.x and s.y are the north-west corner */ draw(p: Sheet, s: Site): void;
  foes?: number;
}

// ---------- the map itself: plain JSON ----------
/** Everything on a map, in whole-map metres, each list in the order it is drawn (later entries win). layMap() writes one from a MapSpec, landOf() turns one into the Land the engine asks for, and an editor may change anything in between.
 *  `of` ties an entry to what it belongs to, so that a house can be moved or deleted with its garden: "b12" is building 12, "s.docks" the site docks, "t.hill" the town hill. */
export interface MapDoc {
  v: 1; seed: number; /** side of the map in cells of 64 m */ cells: number;
  /** open country, drawn from the seed wherever nothing else lies */ land: string | LandLook; country: { name: string; region: Region };
  start: XY; home: XY; towns: { id: string; name: string; x: number; y: number; r: number }[];
  /** which name, school and number of foes a spot has: the nearest one within its r */ quarters: QuarterDoc[];
  water: WaterDoc[]; streets: Street[]; patches: PatchDoc[]; buildings: BuildingDoc[]; walls: WallDoc[]; props: PropDoc[]; trees: TreeDoc[]; paint: PaintDoc[]; spots: SpotDoc[]; sites: Site[];
  /** flights of stairs besides those that a building has of its own */ stairs?: StairDoc[];
  /** the sea, and which country is where. Left out: all of it is `land` */ lie?: LieDoc;
  /** what modules/worldgen made this map from, so that it can be made again and keep what was changed by hand */ gen?: { recipe: any; sum: string };
}
export interface QuarterDoc { id: string; name: string; town?: string; x: number; y: number; r: number; region: Region; foes: number }
/** A river or canal along pts, or a lake when rx is set (around the first point). w is the full width; straight has clean edges. */
export interface WaterDoc { pts: XY[]; w: number; rx?: number; ry?: number; straight?: boolean }
export interface Street { id: number; name: string; /** main and side are town streets, the rest is country */ cls: 'main' | 'side' | 'highway' | 'road' | 'track'; look: RoadLook; pts: XY[]; town?: string; /** the round end of a dead end: a circle around the first point */ disc?: boolean }
/** Ground: a box, or any shape as rows of [x, y, length]. Without mat it only keeps wild trees away. With `floor` it is laid inside buildings too, after their own floor. */
export interface PatchDoc { mat?: string; x: number; y: number; w: number; h: number; rows?: [number, number, number][]; /** the level: 1 upstairs, -1 the cellar; missing is the ground */ lv?: number; floor?: boolean; /** with floor: the tiles are a room of this tint, an index into GTINT in world.ts */ tint?: number; of?: string }
export interface BuildingDoc {
  /** unique on the whole map, a whole number below 8 million */ id: number; /** a name from KINDS: furniture, use and engine type come from there */ kind: string;
  x: number; y: number; w: number; h: number; /** the side with the front door, and how far along it from the north or west corner */ facing: Side; door: number;
  storeys: number; /** height of all storeys together */ H: number; roof: 'gable' | 'flat' | 'none'; ext: string; extCol: string; roofCol: string; inCol: string;
  name: string; sign?: { text: string; col: string; back: string; lit: boolean }; town?: string; quarter: string; street?: number; site?: string;
  /** no furniture from the kind: furniture() in land.ts gives it as props instead. 'all': no stairs or rooms either, everything inside is in the lists */ bare?: boolean | 'all'; /** a floor surface instead of the kind's */ floor?: string; /** for planners that make rooms, like `rooms()` in modules/editor: levels below the ground, and a number for another plan */ cellars?: number; plan?: number;
}
/** A run of one edge code (api.ts Edge) along the north side ('n', going east) or the west side ('w', going south) of len tiles. */
export interface WallDoc { x: number; y: number; side: 'n' | 'w'; len: number; code: number; lv?: number; of?: string }
export interface PropDoc { k: string; x: number; y: number; rot: number; s?: number; tint?: string; tag?: string; lv?: number; of?: string }
/** A flight of four tiles from level lv up to the next. x, y is its north-west tile, `up` the way you walk to get up. */
export interface StairDoc { x: number; y: number; lv: number; up: Side; of?: string }
export interface TreeDoc { k: string; x: number; y: number; s: number; of?: string }
export interface PaintDoc { x: number; y: number; w: number; h: number; c: string; of?: string }
export interface SpotDoc { tag: string; x: number; y: number; data?: any; lv?: number; of?: string }
/** A landmark or place. x, y is the north-west corner; `at` is a point to walk to. */
export interface Site { id: string; name: string; kind: string; x: number; y: number; w: number; h: number; at: { x: number; y: number }; /** the side people come in by */ gate: Side; town?: string; quarter: string; seed: number; ground?: string; building?: number }

// ---------- what the game gets ----------
/** What code may add to a map that JSON cannot hold. */
export interface LandHooks {
  kinds?: Record<string, Kind>;
  /** Furnishes a building instead of the plain default. It is called for every cell the building touches, and the pen clips, so draw all of it each time. */ inside?: (p: Pen, b: Placed) => void;
  /** Last hand on every cell, for whatever the format cannot do */ finish?: (p: Pen) => void;
}
/** A building with the things a game asks about. b is what the engine sees. */
export interface Placed extends BuildingDoc { use: string; b: Building; /** a step outside the front door, and a step inside */ out: { x: number; y: number }; hall: { x: number; y: number } }
export interface Node { id: number; x: number; y: number; links: number[] }
export interface Link { id: number; a: number; b: number; street: number; len: number; pts: XY[] }
export interface TownMap {
  doc: MapDoc; /** hand this to boot() */ land: Land; buildings: Placed[]; streets: Street[]; sites: Site[];
  /** the road network: crossings and ends, and the stretches between them */ nodes: Node[]; links: Link[];
  /** a way along the roads, crossing by crossing, or null */ route(x: number, y: number, tx: number, ty: number): { x: number; y: number }[] | null;
  /** the line a vehicle follows along a link, starting at node `from`: one lane each way, on the right unless left is set. It ends short of the crossing, room for the turn */ lane(link: number, from: number, left?: boolean): XY[];
  /** buildings whose middle is within r metres, nearest first */ near(x: number, y: number, r: number, use?: string): Placed[];
  /** the nearest street */ streetAt(x: number, y: number, max?: number): Street | null;
  building(id: number): Placed | null; site(id: string): Site | null;
}
