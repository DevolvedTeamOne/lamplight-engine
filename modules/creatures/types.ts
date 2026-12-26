// What a game says about its creatures. Everything here is data: game/wild.ts fills it in.

/** when a kind is up and about. The rest of the time it lies at home */
export type Awake = 'day' | 'night' | 'dusk' | 'any';
/** How a kind of animal lives. A kind without one keeps the engine's simple ways. Its speed, health and bite stay in ANIMALS (game/data.ts). */
export interface Nature {
  /** metres at which it notices something that worries it, and lifts its head */ ears: number;
  /** metres at which it runs. The whole herd runs with it. 0: it does not run from the player */ bolt: number;
  awake?: Awake; /** animals of a group that has its home somewhere: [fewest, most] */ herd?: [number, number];
  /** how often a home of this kind turns up where FAUNA lists it: 1 is normal, 0.3 rare. Without it the kind only turns up at random, as before */ home?: number;
  /** metres it strays from home, 45 when left out */ range?: number;
  /** What it hunts and how gladly, 1 is normal: kinds of animals, 'player', 'people' or 'foes' */ hunts?: Record<string, number>;
  /** pack: stalks, closes a ring, then goes in a few at a time. lone: creeps up and pounces. charge: warns once, then runs straight at you */ style?: 'pack' | 'lone' | 'charge';
  /** follows the player's scent where modules/ground keeps it, until water ends it */ tracks?: boolean;
  /** hours until it is hungry again, 10 when left out */ hungry?: number; /** eats what is dead already */ carrion?: boolean;
  /** metres at which the strongest of the herd turns on whoever comes near instead of running */ stand?: number;
  /** 0 to 1: how much pain, noise and loss a hunter takes before it gives up, 0.5 when left out */ brave?: number;
  /** damage to whoever stands in the way when it runs. It knocks them down as well */ tramples?: number;
}
/** How a foe thinks. `foes.all` counts for everybody, the others are added for foes with that trait or rank. */
export interface Cunning {
  /** goes where a loud noise came from, around corners and through doors, until it gets there */ follows?: boolean;
  /** 0 to 1: how readily an idle one falls in behind others on their way */ joins?: number;
  /** in a crowd it looks for another window or door instead of queueing */ spreads?: boolean;
  /** 0 to 1: how many of them go around the player instead of straight at them */ flanks?: number;
  /** below this share of its health it runs once, to come back with others */ retreats?: number;
  /** metres its call for help carries */ calls?: number;
  /** seconds it searches where it lost the player */ remembers?: number;
  /** metres at which it goes for an animal, and for a fresh body */ eats?: number;
}
export interface Content {
  animals: Record<string, Nature>;
  foes: { all: Cunning } & Record<string, Cunning>;
  /** sides that fight each other. A foe belongs to one through `clan`: g.spawnFoe(x, y, { clan: 'rust' }) */ feuds?: [string, string][];
  /** wild animals at once, near the player, that have a home. 34 when left out */ most?: number;
  /** homes for each 80 x 80 m of country, 0 to 1. 0.6 when left out */ homes?: number;
  cages?: Cage[]; bait?: Bait;
  /** people that hunters and stampedes leave alone, such as prisoners */ spare?(o: any): boolean;
}
/** A cage or a pen with something in it. Opened with the use key, by a shot at the lock or by a blast beside it, once and for good. */
export interface Cage {
  /** saved under this name */ id: string; /** the middle, in world tiles */ x: number; y: number; /** the level it stands on, 0 when left out */ lv?: number;
  /** a kind of animal, or foes: { foes: 3, as: { rank: 'marked' } } is handed to g.spawnFoe */ holds: string | { foes: number; as?: any }; /** how many animals, 1 when left out */ n?: number;
  /** metres from west to east and from north to south. When left out 2 wide and 3 deep behind the gate, or [8, 6] for rails. The side with the gate has to be an even number */ size?: [number, number]; /** the side with the gate, 's' when left out */ gate?: 'n' | 'e' | 's' | 'w';
  /** bars: a cage with a roof, bullets do not get in. rails: a pen for cattle, one shoots over it */ look?: 'bars' | 'rails';
  /** seconds in which it leaves whoever opened it alone, 20 when left out */ thanks?: number; /** seconds it goes on, 90 when left out */ rage?: number;
}
/** Meat to throw: what is hungry comes to it, and turns on whoever stands there. */
export interface Bait {
  /** the item it is, a key of ITEM. While the player has one, the throw key throws it in place of a bottle */ item: string;
  /** metres at which it is smelled, 60 when left out */ smell?: number; /** seconds it lies there, 70 when left out */ lasts?: number;
  /** kinds of which one comes when none was near enough */ calls?: string[];
  /** false: the throw key throws a bottle this time, though the player has some */ when?(g: any): boolean;
}
/** what goes through somebody's head, for signs over their heads and for tests */
export type Mood = 'rest' | 'graze' | 'walk' | 'drink' | 'alert' | 'bolt' | 'stalk' | 'hunt' | 'circle' | 'feed' | 'warn';

/** something that stands and walks on the level in use. Everything is flat: a game that has hills keeps heights to itself, and whoever is on another level is left out of the lists */
export interface Body { id: number; x: number; y: number; r: number; dead?: boolean; [k: string]: any }
/** What horde.ts needs from a game. index.ts makes one of this engine; another engine fills it in and draws and sounds the events itself. */
export interface Host {
  /** seconds since the start */ readonly t: number; readonly player: Body; readonly foes: Body[]; readonly animals: Body[];
  /** health of doors by place, kept with the game's save */ readonly doorHp: Record<string, number>; /** metres to the player over the ground, as world.flow() fills it */ readonly flow: Uint16Array;
  /** tiles along one side of the part of the world that is loaded */ readonly size: number;
  readonly world: {
    /** the level the lists are about, and where the loaded part begins */ readonly level: number; readonly cur: number; readonly wx: number; readonly wy: number; /** goes up with every wall that changes */ readonly version: number; /** added to the keys of doors on other levels */ readonly tag: string;
    idx(x: number, y: number): number; solidTile(k: number): boolean; ray(x: number, y: number, tx: number, ty: number): boolean; cast(x: number, y: number, dx: number, dy: number, max: number, walls?: number[]): number; clearWalk(x: number, y: number, tx: number, ty: number): boolean;
    flow(x: number, y: number, max: number, out: Uint16Array): void; downhill(f: Uint16Array, x: number, y: number): { x: number; y: number } | null; edge(x: number, y: number, d: 'n' | 'w'): number; setEdge(x: number, y: number, d: 'n' | 'w', code: number): void; building(x: number, y: number): { id: number; x: number; y: number; w: number; h: number } | null;
  };
  /** the first wall, door or fence on a short way */ edgeBetween(x: number, y: number, tx: number, ty: number): { x: number; y: number; d: 'n' | 'w' } | null;
  /** turns somebody and sets their pace, moves them (true: they touched something), and lets them hit what is in the way */ go(d: any, x: number, y: number, speed: number, dt: number, turn?: number): void; step(d: any, dt: number): boolean; bash(d: any, to: { x: number; y: number }): void;
  /** dice of its own, so that nothing else in the game rolls differently */ readonly random: { f(): number; r(a: number, b: number): number; ch(p: number): boolean };
  /** something to hear and see: foeRuns { d }, foeCalls { d, n }, hordeOver { x, y, n }, doorStrains { x, y, n, left, metal }, doorBursts { x, y, n } */ tell(event: string, data: any): void;
}
