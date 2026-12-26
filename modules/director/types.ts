// What the director works with. A game writes its events as data in this shape, see README.md. Types only: no code here.
import type { Game, Look } from '../../src/api';

/** calm: ordinary life. build: things begin to happen. peak: the worst of it. breathe: nobody wants anything from the player */
export type Phase = 'calm' | 'build' | 'peak' | 'breathe';
/** danger wants to hurt, a plea wants help, a gift helps, wonder is there to be seen, grief is what is left, hush is when nothing happens */
export type Tone = 'danger' | 'plea' | 'gift' | 'wonder' | 'grief' | 'hush';

/** The state of the game when the director thinks. `when` is compared with it, `if` gets it. */
export interface Facts {
  hour: number; day: number; stage: number; /** hours since the game began */ now: number;
  night: boolean; inside: boolean; home: boolean; driving: boolean; upstairs: boolean; /** houses stand close by */ town: boolean; /** somebody follows the player */ company: boolean; power: boolean;
  /** the id of the district and its school */ district: string; region: string; /** clear, haze, grey, drizzle, rain, storm, fog or snow */ weather: string;
  /** 0 to 1 */ rain: number; fog: number; danger: number; tension: number; need: number;
  /** foes and residents within 60 m */ foes: number; people: number; /** what a game adds with `facts` */ [more: string]: any;
}
/** What has to be true. A number is compared as [from, to], and an hour may pass midnight: hour: [21, 5]. A list of names means one of them. */
export type When = { [fact: string]: boolean | number | string | [number, number] | string[] };

/** Where something happens. The director only takes places the player cannot see at that moment. */
export interface At {
  /** metres from the player */ from?: number; to?: number;
  /** what it stands on: a road, open ground, earth or grass, among trees, inside a house, beside one, or a spot of the map with this tag */ on?: 'road' | 'open' | 'soil' | 'trees' | 'inside' | 'house' | `spot:${string}`;
  /** in the direction the player is going */ ahead?: boolean;
  /** free ground around it, in metres */ room?: number;
}

/** One thing that happens on the stage. `do` says which kind, the rest depends on it: see the table in README.md. */
export interface Piece {
  do: string;
  /** a name for what this puts into the world, so that other pieces and the ends can speak of it */ as?: string;
  /** seconds after the pieces before it */ wait?: number; /** happens only this often, 0 to 1 */ chance?: number; /** only when this is true at that moment */ when?: When;
  [more: string]: any;
}
/** An answer the player can give somebody. */
export interface Answer { label: string; /** the event ends this way */ end: string; /** what it costs the player: { bandage: 1 } */ cost?: Record<string, number>; /** what the other one says to it */ says?: string }

/** How an event ends. The first one that is true counts. An answer ends it by its name. */
export interface End {
  /** gone: nobody of `of` is left. dead: somebody of `of` died. near: the player came within `r` metres of it. left: the player is further away than `r`. hurt: the player hurt somebody of `of`. late: after `secs` */
  if?: 'gone' | 'dead' | 'near' | 'left' | 'hurt' | 'late'; of?: string | string[]; r?: number; secs?: number;
  /** what happens then */ then?: Piece[]; xp?: number; /** pushes the tension: 0.1 is a scare */ shock?: number;
}
export interface DramaEvent {
  id: string; /** for the developer tools */ name: string; tone: Tone;
  /** how hard it is on the player, 0 to 1. Hard ones wait for their moment, and for somebody who can take it */ heat?: number;
  when?: When; if?(f: Facts, g: Game & any): boolean;
  /** how often it is chosen beside others that fit as well, 1 when left out */ weight?: number;
  /** hours of the game before it may come again, 48 when left out */ rest?: number; once?: boolean;
  /** only as a consequence: that event ended this way (a list means any of them), so many hours ago. It knows the people of that event by their names */ after?: { id: string; end?: string | string[]; hours?: [number, number] };
  /** where. Without it the event has no place, like a change of the weather */ at?: At;
  /** signs that come first, and how many seconds they are ahead */ omen?: Piece[]; lead?: number;
  stage: Piece[];
  ends?: Record<string, End>;
  /** seconds until it is over by itself, 180 when left out. Whoever is left goes away */ lasts?: number;
  /** nothing else starts while it runs */ alone?: boolean;
}

/** Somebody an event brought, as later events remember them. */
export interface Memory { name?: string; look?: Look }
/** What has happened. n is how it ended, 'over' when nothing came of it. */
export interface Past { id: string; tone: Tone; /** hours since the game began */ t: number; x: number; y: number; end?: string; cast?: Record<string, Memory>; /** a consequence came of it already */ used?: boolean }
/** things left in the world for good */
export interface Trace { x: number; y: number; lv: number; props: { k: string; x: number; y: number; rot: number }[] }

/** Somebody or something an event has in the world. spec makes it again after a load. */
export interface Member { as: string; kind: 'foes' | 'animals' | 'person' | 'gang'; spec: any; /** pids of people */ pids?: string[]; /** still there, for foes and animals */ n?: number; /** the answers were given */ answered?: boolean; /** came with the signs, before the event itself */ omen?: boolean }
export interface Running {
  uid: number; id: string; x: number; y: number; lv: number; /** seconds it has been going on */ age: number; /** pieces still to come */ due: { t: number; p: Piece; /** a sign that comes before the event */ omen?: boolean }[]; cast: Member[]; /** it has ended this way and only waits until the last one is out of sight */ end?: string; endT?: number; /** what came before, when this is a consequence */ from?: Past;
}
export interface State {
  v: 1; phase: Phase; /** seconds in this phase */ t: number; /** seconds until the next event may come */ gap: number;
  past: Past[]; traces: Trace[]; on: Running[]; next: number; /** how often each event has been */ count: Record<string, number>; /** where its chance stands */ seed: number;
}

export interface Settings {
  /** 0 is kind, 0.5 fair, 1 cruel */ mood?: number | 'kind' | 'fair' | 'cruel';
  /** false: it watches and shows what it would do, and does nothing */ on?: boolean;
  /** lets the player choose in the settings */ choice?: boolean;
  /** minutes of play before the first event, 3 when left out */ first?: number;
  /** how close together events come, 1 when left out: 2 means twice as often */ pace?: number;
}
export interface Content extends Settings {
  events: DramaEvent[];
  /** more facts for `when` */ facts?(g: Game & any): Record<string, any>;
  /** danger, tension, need (0 to 1) and quiet (seconds since the last scare) from a game with a measure of its own. What is left out comes from g.pulse */ read?(g: Game & any): Partial<{ danger: number; tension: number; need: number; quiet: number }>;
  /** kinds of pieces of your own, by the name in `do`. Whatever it returns belongs to the event */ pieces?: Record<string, (g: Game & any, p: Piece, at: Running) => void>;
  /** reasons to leave the player alone for now, such as a mission: a name or null */ hold?(g: Game & any): string | null | undefined | false;
}
