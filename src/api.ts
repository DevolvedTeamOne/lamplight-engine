// The contract between the engine and its modules. Types only: no code here.
import type { Parts } from './parts';
import type { Frame } from './util';
import type { Light } from './gfx';
import type { Waters } from './flood';
import type { Soil, Wear } from './wear';

/** The id of a school: a damage type, a skill branch and the flavour of a district. They are listed in SCHOOLS in game/theme.ts. */
export type Region = string;
export type Status = 'burn' | 'chill' | 'freeze' | 'poison' | 'bleed' | 'stun';

// ---------- the map ----------
export const CELL = 64;                      // tiles (= metres) per cell side
/** Edge codes for wn (north side of a tile, between y-1 and y) and ww (west side, between x-1 and x). */
export const enum Edge { None = 0, Wall = 1, Window = 2, WindowBroken = 3, Door = 4, DoorOpen = 5, Fence = 6, Chain = 7, Boarded = 8, Rail = 9, Hedge = 10, Garage = 11, Arch = 12, HighWall = 13, Gate = 14 }
/** height of one storey in metres */ export const LH = 3;
/** x, y are WORLD tiles. H is the height of the whole building: LH per storey for one with rooms upstairs. A building that crosses a cell border is listed in each cell with the same id. */
export interface Building { id: number; type: string; name: string; x: number; y: number; w: number; h: number; H: number; roof: 'gable' | 'flat' | 'none'; ext: string; extCol: string; roofCol: string; inCol: string; region: Region; district: string; sign?: { text: string; col: string; back: string; lit: boolean }; tags?: string[]; /** 0 new to 1 forgotten; left out, the engine picks one from the id */ age?: number }
/** x,y are tile-space metres inside the cell (0..64, may be fractional); rot is quarter turns; +y is the prop's front at rot 0. */
export interface Prop { k: string; x: number; y: number; rot: number; s?: number; seed?: number; tint?: string; b?: number; tag?: string; /** only while game.stage is in this range */ st?: [number, number] }
/** g is a loot pull 0..1; anything with tag is findable through world.find(tag). */
export interface Spot { x: number; y: number; tag: string; data?: any; st?: [number, number] }
/** One more level of a cell: 1 is the floor above the ground, 2 the one above that, -1 a cellar. Same arrays as the ground, but `mat` is 255 where there is no floor. floors.ts has newFloor(). */
export interface Floor { mat: Uint8Array; fl: Uint8Array; bid: Uint16Array; wn: Uint8Array; ww: Uint8Array; props: Prop[]; decals?: { x: number; y: number; w: number; h: number; c: string }[]; spots?: Spot[]; /** how many foes live on this level of the cell */ foes?: number }
/** Stairs from level lv up to lv + 1. x, y is the north west tile in the cell, len tiles long (4) and w wide (1); up is the way you walk to go up. Both levels need a floor at their end. */
export interface Stair { x: number; y: number; lv: number; up: 'n' | 'e' | 's' | 'w'; len?: number; w?: number }
export interface Cell {
  ci: number; cj: number; district: string; kind: string;
  mat: Uint8Array;      // CELL*CELL ground material, index into TEX (tex.ts)
  fl: Uint8Array;       // bit0 = indoors, bits 1..5 = floor tint index (GTINT in world.ts)
  bid: Uint16Array;     // 1 + index into this cell's `buildings`, 0 = none (Building.id is the global number, any integer below 16 million)
  wn: Uint8Array; ww: Uint8Array; // Edge codes
  buildings: Building[]; props: Prop[]; trees: { x: number; y: number; /** see src/flora/README.md */ k: 'oak' | 'maple' | 'birch' | 'poplar' | 'willow' | 'cherry' | 'apple' | 'pine' | 'fir' | 'scots' | 'palm' | 'dead' | 'sapling' | 'bush' | 'berry' | 'fern' | 'reed' | 'corn' | 'flower' | 'shroom' | 'grass' | 'wheat' | 'tomato' | 'cabbage' | 'pumpkin'; s: number }[];
  decals: { x: number; y: number; w: number; h: number; c: string }[]; // flat paint: road lines, crosswalks
  /** more levels, by number, and the stairs between them */ floors?: Record<number, Floor>; stairs?: Stair[];
  spots: Spot[]; foes: number; // how many foes live in this cell (0..80). How many of them are out depends on game.stage: STAGE_FOES in game/data.ts
}
export interface District { id: string; name: string; region: Region; ci: number; cj: number; r: number; landmark: string }
export interface Land { N: number; districts: District[]; genCell(ci: number, cj: number): Cell; districtAt(x: number, y: number): District | null;
  /** what the country is like here, for the weather and the animals: how cold, how much ash in the air, how misty, its climate and its height. Left out, it is the same everywhere */ land?(x: number, y: number): { cold?: number; ash?: number; misty?: number; clime?: string; high?: number };
  landmarks: { tag: string; name: string; x: number; y: number; district: string }[]; start: { x: number; y: number }; home: { x: number; y: number };
  /** paint the map, any size, for the map screen */ paintMap(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, h: number): void }

// ---------- actors ----------
/** How somebody looks. The plain fields are enough. With `fig` (see wear.ts) a person gets a body and a face of their own, and all the clothes in wear.ts. topKind is one of CUTS, hat one of HATS there. */
export interface Look extends Wear { skin: string; hair: string; hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'curly' | 'pony' | 'mullet' | 'thin'; beard?: string; top: string; top2?: string; topKind: 'tee' | 'jacket' | 'coat' | 'uniform' | 'dress' | 'apron' | 'vest' | (string & {}); legs: string; shoes: string; hat?: 'cap' | 'helmet' | 'fire' | 'beanie' | 'hardhat' | 'brim' | 'army' | (string & {}); hatCol?: string; glasses?: boolean; build?: number; height?: number; stripe?: string;
  /** a rucksack, a satchel with letters in it, a striped or plaid cloth, bare forearms, a watch, cuffed jeans, a work harness, a hanging stole, a white collar, a headband, ragged trousers */
  pack?: string; bag?: string; cloth?: 'plaid' | 'knit' | 'leather'; rolled?: boolean; watch?: boolean; cuffs?: boolean; harness?: string; stole?: string; collar?: boolean; band?: string; ragged?: boolean; belly?: string; side?: string }
export interface Actor { id: number; x: number; y: number; z: number; /** the level they are on, kept by the engine; 0 when missing */ lv?: number; a: number; r: number; hp: number; hpMax: number; dead?: boolean; vx: number; vy: number; /** dirt, blood and water on them. Only shows on looks with `fig` */ soil?: Soil }
export interface Player extends Actor { look: Look; stam: number; stamMax: number; crouch: boolean; inside: number; /** What the player rides. fly: true while it is in the air: roofs stay closed, nothing is hidden by walls, no room is entered; vx, vy: where it really goes, for one that does not go where it points. The camera follows g.flags.camHint = { ax, ay: metres it looks ahead; ht: pixels a metre, 6 to 44, whole ones are shown; z: metres it is lifted; fast: go to ht at once, a pixel at a time, instead of after half a second } */ vehicle: any | null; weapon: any; xp: number; level: number; points: number; flash: boolean; anim: any }
export interface Foe extends Actor { rank: 'common' | 'marked' | 'grim' | 'named'; affix: string[]; look: Look; status: Partial<Record<Status, { t: number; p: number }>>; name?: string; tag?: string; region: Region; aware: number }
export interface Person extends Actor { pid: string; look: Look; mode: 'stand' | 'walk' | 'follow' | 'wait' | 'flee' | 'sit' | 'work'; tx?: number; ty?: number; weapon?: any; hostile?: boolean; immortal?: boolean; say?: { text: string; t: number } }
export interface HitOpts { crit?: boolean; knock?: number; from?: { x: number; y: number }; status?: Partial<Record<Status, number>>; kind?: 'melee' | 'gun' | 'skill' | 'fire' | 'car' | 'animal' | 'person'; heavy?: boolean; stagger?: number; quiet?: boolean; sneak?: boolean } // status numbers are SECONDS; strength comes from the player's stats

// ---------- what a module can ask of the engine ----------
export interface World {
  land: Land; version: number;
  /** the level the player is on: 0 the ground, 1 upstairs, -1 the cellar. Every question below is about this level, unless asked inside at() */ level: number; at<R>(level: number, f: () => R): R;
  blocked(x: number, y: number, r?: number): boolean;
  /** pushes a circle out of walls and props; returns the corrected position and whether it touched something */
  slide(x: number, y: number, r: number, opt?: { car?: boolean; fly?: boolean }): { x: number; y: number; hit: boolean };
  ray(x: number, y: number, tx: number, ty: number): boolean; // true when nothing blocks sight
  material(x: number, y: number): number; /** metres from a place in the water to the nearest bank, up to 15; 0 on land */ shore(x: number, y: number): number; indoor(x: number, y: number): boolean; building(x: number, y: number): Building | null; buildingById(id: number): Building | null;
  edge(x: number, y: number, d: 'n' | 'w'): number; setEdge(x: number, y: number, d: 'n' | 'w', code: number): void; // saved
  find(tag: string, x?: number, y?: number): Spot | null; findProp(k: string, x: number, y: number, r: number): Prop | null; // world coordinates
  path(x: number, y: number, tx: number, ty: number): { x: number; y: number }[] | null; // short walks, up to about 60 m
  /** what becomes of prints and marks, set by modules/ground. Null: they lie where they are made, as ever */ prints: Prints | null;
  /** how worn a face is, 0 to 127, asked while a chunk is built, in world metres: see src/patina. Left out, everything is new and dry */ wearOf?: (b: Building | null, x: number, y: number, z0: number, z1: number) => number;
}
export interface Fx {
  parts: Parts; lights: Light[];             // refilled every frame: add to both from draw()
  light(l: Light): void;                     // one frame
  burst(kind: 'spark' | 'dust' | 'ichor' | 'ember' | 'frost' | 'spore' | 'leaf' | 'glass' | 'wood' | 'shell' | 'smoke' | 'feather' | 'paper' | 'steam' | 'mote', x: number, y: number, z: number, n: number, o?: { a?: number; sp?: number; up?: number; c?: string; life?: number; s?: number }): void;
  decal(kind: 'ichor' | 'scorch' | 'frost' | 'mold' | 'ash' | 'crack' | 'skid' | 'track', x: number, y: number, s: number, a?: number): void;
  fire(x: number, y: number, r: number, secs: number, power?: number, owner?: 'player' | 'world'): any;       // burning ground
  cloud(kind: 'rot' | 'frost' | 'smoke', x: number, y: number, r: number, secs: number, power?: number): any;
  text(x: number, y: number, z: number, s: string, c?: string): void;  // small floating word, use rarely
  shake(k: number): void; stop(secs: number): void; slow(k: number, secs: number): void; flash(k: number): void; rumble(strong: number, weak: number, ms: number): void;
}
/** Something struck the world, on the level in use. Sent for every swing, shot, blast and thrown thing, whether or not anything breaks. */
export interface Impact { x: number; y: number; z?: number; /** the direction it went */ a: number; dmg: number; kind: import('./matter').By; /** how far a blast reaches, or fire, acid or a tree around this place */ r?: number; heavy?: boolean; reach?: number; /** where a shot came from */ x0?: number; y0?: number; /** somebody was in the way and took it */ hit?: boolean; by?: any }
/** A wall, door or window that was built while playing (world.made): what it is made of and how it looks. What is left out comes from the building it belongs to */
export interface Made { /** a name from matter.ts */ matter?: string; /** the damage it takes, instead of what the material says */ tough?: number; /** a surface and its colour, for both faces */ ext?: string; col?: string; /** the picture of the door, a name from FRONTS */ front?: string; /** planks are nailed across it, 1 to 3 */ boards?: number; /** metal sheets are bolted on */ plates?: boolean; /** a boarded door, not a window (edge code 8) */ door?: boolean }
/** What may break: see wreck.ts. can() answers for one metre of wall, with yes, no, or how much of the damage counts. */
export interface Breaking { can?(p: { x: number; y: number; d: 'n' | 'w'; lv: number; /** an Edge code */ code: number; /** a name from matter.ts, or 'roof' for what is over a level; then code is 0 */ matter: string; building: Building | null }): boolean | number; /** say false and roofs and floors stay up whatever happens to the walls: see falls.ts */ falls?: boolean; /** say false and broken walls have no wires or pipes in them, glass is quiet underfoot, and nobody takes fright: see aftermath.ts */ life?: boolean; /** say false for no bullet holes on walls and no dust that hangs in the air: see signs.ts */ marks?: boolean }
/** How a surface ages, by its name in tex.ts, over the table in src/patina */
export interface Skin { depth: number; gloss: number; kind: 'paint' | 'rust' | 'stone' | 'wood' | 'tile' | 'soft' | 'none'; under?: string; moss: number; cut?: [number, number, number, number, 0 | 1] }
/** Walls and floors that age and get wet, see Game.patina. Everything may be left out */
export interface Patina { age?: number; damp?: number; depth?: number; shine?: number; shuffle?: boolean; ageOf?(b: Building | null, x: number, y: number, lv: number): number | undefined; skins?: Record<string, Partial<Skin>> }
/** What becomes of prints and marks: modules/ground. `page` is the key of World.marks, `i` the index of the first of the five numbers of a mark */
export interface Prints { take(k: string, x: number, y: number, size: number, a: number, lv: number): boolean; made(page: string, i: number): void; lost(page: string, n: number): void; left(page: string, i: number): number }
/** Ground that remembers: modules/ground */
export interface Ground {
  /** how deep it is pressed here, 0..1 */ depth(x: number, y: number): number; /** how bare it is worn, 0..1 */ worn(x: number, y: number): number;
  /** the newest print near here; age in hours of dry weather, a the way it goes */ newest(x: number, y: number, r: number, kind?: string): { kind: string; who: number; age: number; a: number; x: number; y: number } | null;
  /** somebody who searches takes up the player's trail: sets o.hx, o.hy, o.mT. False when there is none */ lead(o: any, sense?: 'eyes' | 'nose'): boolean; /** the player's scent, 0..1 */ scent(x: number, y: number): number;
  press(x: number, y: number, r: number, k: number): void; bowl(x: number, y: number, r: number): void; wipe(x: number, y: number, r: number): void;
  /** old prints for a strip of lying snow that comes into range, called by Tracks */ snow(sheet: any, x0: number, y0: number, x1: number, y1: number): void; /** seconds until bent grass stands up again */ readonly grass: number;
}
/** How noise goes round corners and through doors, see Game.hearing */
export interface Hearing { /** how much of a wall each matter counts, over the table in earshot.ts */ matter?: Record<string, number> }
/** Armed people who work together: modules/squads. Every member is asked at one place in humans.ts, `false` or `undefined` means "go on as always" */
export interface Squads {
  /** where to fight from; undefined: the engine chooses */ spot(o: any, seen: { x: number; y: number }, kit: any): any;
  /** moved this frame by the squad. Must be false while o.m is 'run' or 'bell', or o.yield is set */ act(o: any, dt: number): boolean;
  /** takes care of courage */ nerve(o: any, k: number): boolean;
  /** a blow that would kill leaves somebody wounded */ wound(o: any, dmg: number, how: { by: string; kind: string; sneak: boolean }): boolean;
  /** decides who goes to look; called after o.sus was raised */ heard(o: any, x: number, y: number, loud: boolean, src: string): boolean;
  /** stops the player to talk instead of raising the alarm */ halt(o: any): boolean;
  /** somebody wounded on the ground (o.m === 'down' && o.wound), every frame */ lie(o: any, dt: number): void;
}
export interface Bus { on(e: string, f: (p: any) => void): void; emit(e: string, p?: any): void }
export interface Ui {
  open(s: Screen): void; close(): void; screen: Screen | null;
  toast(text: string, icon?: string): void; goal(text: string, at?: { x: number; y: number } | null): void; card(c: any, note?: string): void; // slide a card in at the screen edge
  fade(to: number, secs: number, then?: () => void): void;
  /** a screen says each frame where its chosen row is, so it can be read aloud */ focus?(x: number, y: number, w: number, h: number): void;
}
/** A full screen (the game is paused while one is open unless live is true). Draw at base resolution, about 640x360. */
export interface Screen { id: string; live?: boolean; draw(g: CanvasRenderingContext2D, W: number, H: number, t: number): void; update(inp: Input, dt: number): void; open?(): void; close?(): void; /** it covers everything, so the world behind it need not be drawn */ opaque?: boolean; /** it also works on 480 x 264, so it may be drawn a third bigger for players who want large text */ big?: boolean; /** a cutscene: no cursor, and no sound when it opens or closes */ film?: boolean }
export type Btn = 'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'view' | 'menu' | 'ls' | 'rs' | 'up' | 'down' | 'left' | 'right';
export interface Input {
  pad: boolean;                                    // true when the controller was used last: pick prompts with pix.prompt()
  mx: number; my: number; mvx: number; mvy: number; // mouse in base pixels, and movement this frame
  lx: number; ly: number; rx: number; ry: number;   // sticks (WASD fills lx, ly)
  /** menu actions, already merged from pad, keys and mouse */ nav: { x: number; y: number }; ok: boolean; back: boolean; alt: boolean; alt2: boolean; pageL: boolean; pageR: boolean; click: boolean; wheel: number; drag: boolean; zoom: number;
  /** an action by its name in KEYS (src/pix.ts), such as 'use': held, or pressed in this frame. Better than a key of your own choice, because players can move their keys */ a(action: string): boolean; ah(action: string): boolean;
  down(k: Btn | string): boolean; hit(k: Btn | string): boolean; up(k: Btn | string): boolean; // pad buttons or KeyboardEvent.code
}
export interface Sound {
  play(name: string, o?: { x?: number; y?: number; vol?: number; pitch?: number }): void;
  loop(id: string, name: string, o: { x?: number; y?: number; vol?: number; pitch?: number } | null): void; // null stops it
  prepare?(names: string[]): void; // makes sounds ahead, so that the first of them is not late
  update(dt: number, g: Game): void; start(): void; volume(k: 'master' | 'music' | 'sfx', v: number): void;
}
export interface Game {
  t: number; dt: number; day: number; hour: number; night: number; // hour 0..24, night 0..1
  settings: Record<string, any>; // what the player chose, by the key of src/options.ts
  /** set it to true in `prepare` and a line warns before each shot at the player: see src/gunfire.ts */ warnShots: boolean;
  /** set it in `prepare`, to {} or with rules, and walls, windows, doors and fences break. Null, as it is by default, leaves them as they are */ breaking: Breaking | null;
  /** set in `prepare`, to {} or with settings: walls and floors that age and get wet, src/patina */ patina: Patina | null; /** what src/patina does each frame; there even when patina is null */ aged: import('./patina').Aged;
  /** set in `prepare`, to {}: everybody hears round corners and through doors, src/earshot.ts */ hearing: Hearing | null;
  /** set by modules/ground in init */ ground: Ground | null; /** set by modules/squads in init */ squads: Squads | null;
  /** an explosion: hurts, burns, and breaks what may break. `fuel` names what blew up, such as petrol, for its fire and smoke */ blast(x: number, y: number, r: number, dmg: number, o?: HitOpts & { safe?: boolean; fuel?: string }): void;
  /** how things break, for a module with a blow of its own. Does nothing without `breaking` */ wreck: import('./wreck').Wreck;
  stage: number; /** how far the world has come: STAGE_FOES says how many foes that means, props and spots can be tied to stages */ setStage(n: number): void; flags: Record<string, any>;       // flags are saved; prefix yours with your module name
  power: boolean; /** 0 to 1 each, except the wind. All but the first five come from modules/atmosphere: snow falling, snow lying, puddles, thunderstorm, clouds, dust */ weather: { rain: number; wet: number; fog: number; wind: number; cold: number; snow?: number; cover?: number; pool?: number; /** metres of snow on what faces the sky */ deep?: number; /** how far still water has frozen, 0 to 1 */ ice?: number; storm?: number; over?: number; dust?: number };
  /** how the player is doing, for whoever wants to follow it: what threatens right now, what has built up, how badly off they are (0 to 1), and the seconds since the last scare. See src/pulse.ts */ pulse: { readonly danger: number; readonly tension: number; readonly need: number; readonly quiet: number; /** adds a scare, 0.1 is a good start */ shock(n: number): void };
  player: Player; foes: Foe[]; people: Person[]; animals: Actor[]; pack: any;
  world: World; fx: Fx; bus: Bus; ui: Ui; input: Input; sound: Sound;
  stat(key: string): number;                        // summed from skills, weapon, person cards and buffs; see STATS in stats.ts
  buff(id: string, stats: Record<string, number>, secs: number): void;
  hurt(d: Foe, dmg: number, o?: HitOpts): void; hurtPlayer(dmg: number, from?: Actor | null, kind?: string): void; heal(n: number): void;
  near(x: number, y: number, r: number): Foe[]; cone(x: number, y: number, a: number, half: number, r: number): Foe[];
  /** save within two seconds: for things that can come in a row, like deaths in a fight */ saveSoon(): void;
  noise(x: number, y: number, r: number, src?: string): void; // wakes foes within r metres
  spawnFoe(x: number, y: number, o?: Partial<Foe>): Foe; spawnPerson(o: Partial<Person> & { pid: string; look: Look; x: number; y: number }): Person; removePerson(pid: string): void; /** somebody by pid, on whatever level they are */ person(pid: string): Person | null; /** moves the player to another level, at the same x and y unless given */ goLevel(level: number, x?: number, y?: number): void; spawnAnimal(kind: string, x: number, y: number, o?: any): Actor;
  give(item: 'scrap' | 'fuel' | 'bandage' | 'food' | 'shells' | 'rounds' | 'battery' | string, n: number): void; has(item: string): number; giveCard(c: any): void; giveXp(n: number): void;
  /** pid to a name from MARKERS in theme.ts: a floating light over somebody worth talking to */ marks: Record<string, string>; /** armed places by id, see camp() in humans.ts */ camps: Map<string, any>;
  /** decides for animals and foes in place of the engine, see Minds */ minds: Minds | null;
  /** set while a cutscene holds the camera, see game.ts */ cut: { x: number; y: number; ht: number; open?: boolean; /** how high above the ground the thing lies that x and y centre on, below it when negative. Needed from about 40 metres on, where the picture is cut off without it */ z?: number } | null;
  /** all water around the player with its currents and floods, from modules/water with its option `flow`. Null is the still water of the map: src/flood.ts */ waters: Waters | null;
  /** which water is where (a name from src/water/looks.ts), metres of water, and metres a second to x and y. Null: a still lake, deeper away from the bank */ waterLook: ((x: number, y: number) => string | undefined) | null; waterDepth: ((x: number, y: number) => number) | null; waterFlow: ((x: number, y: number) => number[] | null) | null;
  /** add functions in init(): more rows for the pause menu and for resting, [label, note, what it does], and more places a stat can come from (then empty statC) */ menuRows: (() => [string, string, () => void][])[]; campRows: (() => [string, string, () => void][])[]; statFrom: ((stat: string) => number)[]; statC: Record<string, number>;
  /** a game without fighting, see boot() */ peaceful: boolean;
  isHome(): boolean; atCamp(): boolean; save(): void; aim(): { x: number; y: number; a: number };
}
/** What a module may decide for animals and foes in place of the engine: see Game.minds. modules/creatures does. */
export interface Minds {
  /** An animal that is not the player's, every frame. Walk it with go() from src/actors.ts and say how it holds itself, or return null and the engine acts. bite() bites when it can and returns the distance */ animal?(a: any, dt: number, bite: (who: any, dmg: number, reach: number) => number): { run: number; graze: number } | null;
  /** A foe, every frame, after its senses. Return somebody to go for in place of `target`, true when it has been walked with go() and step(), or nothing */ foe?(d: any, dt: number, speed: number, target: any): any;
  /** false: the engine does not put this kind near the player at random, because the module places it */ stray?(kind: string): boolean;
}
/** Every module default-exports this. All members but id are optional. */
export interface Module {
  id: string;
  init?(g: Game): void;                       // once, before the first frame of a new or loaded game
  update?(g: Game, dt: number): void;         // every live frame (not while paused)
  draw?(g: Game): void;                       // add Parts and Lights for things you own
  hud?(c: CanvasRenderingContext2D, W: number, H: number, g: Game): void;
  /** things the player can press A / E on; nearest wins */ interact?(g: Game): { x: number; y: number; r?: number; label: string; hold?: boolean; go: () => void }[];
  save?(): any; load?(d: any): void;          // plain JSON
}
export type { Parts, Frame, Light };
