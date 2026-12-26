// What a story is made of. A game fills these in as plain data, see README.md. Types only: no code here.
import type { Game, Look } from '../../src/api';

/** A spot the story knows by name. r is how close counts as being there, 3 m when left out. */
export interface Place { x: number; y: number; r?: number; /** the level, the ground when left out */ lv?: number }
/** The key in `people` is the pid. With a look and a place the module puts the person there, otherwise the game does it. */
export interface StoryPerson { name: string; look?: Look; at?: string; /** the way they face */ a?: number; /** cannot be hurt */ safe?: boolean; /** a name from MARKERS, shown over them while they have something to say */ mark?: string }
/** on: "clear yard" and other signals of the game, "died W", "reach P", "when COND" or "after HOURS". to: a stage, or "end:outcome". */
export interface Exit { on: string; if?: string; do?: string[]; to: string }
export interface Stage {
  /** the line in the journal */ note: string;
  /** the line at the top of the screen, and the place its arrow points at */ goal?: string; at?: string;
  /** effects on arrival */ enter?: string[]; exits?: Exit[];
  /** if this person dies or leaves, go here instead */ gone?: Record<string, string>;
}
/** A way to hear about a job without being told: on a trigger, run a node or only write it in the journal. */
export interface Door { on: string; if?: string; run?: string }
export interface Job {
  title: string; first: string; stages: Record<string, Stage>;
  /** how it can end, with the last line for the journal */ outcomes: Record<string, string>;
  doors?: Door[];
  /** effects that place things in the world. They run once, also in a save that is older than the job */ setup?: string[];
  /** heard about, but not started within this many hours of game time: run this node. Never happens to a job that was started */ other?: { hours: number; run: string };
}
export interface EffectDef {
  /** how many words it needs, at least */ words: number;
  /** it leaves something in the world, so it runs again after a save is loaded. The first word is its name: running it twice replaces the first one */ keep?: boolean;
  /** it takes away what this other effect left under the same name */ clears?: string;
  run(g: Game, words: string[]): void;
}
export interface Content {
  people: Record<string, StoryPerson>; places: Record<string, Place>; jobs: Record<string, Job>;
  /** conversations, in the format of script.ts */ script: string;
  /** short lines for people with nothing more to say: who | condition | text */ barks?: string;
  /** nodes that the code of the game starts, with `tale.now.fx('run node')`, so that the checker knows of them */ code?: string[];
  /** effects at the start of a new game */ begin?: string[];
  /** more effects than the built-in ones */ effects?: Record<string, EffectDef>;
  /** more names for conditions, read from the game */ values?: Record<string, (g: Game) => number>;
  /** engine events as triggers: { campClear: (e) => 'clear ' + e.camp } */ events?: Record<string, (e: any) => string | null | undefined>;
}

// ---------- between the rules and the game ----------
/** What the rules ask of the game. test.ts plays the game with a few lines of this. */
export interface Host {
  /** game time in minutes, never going back */ now(): number;
  /** a name the game owns, undefined when it does not know it */ value(name: string): number | undefined;
  /** has(item) and flag(name) */ call(fn: string, word: string): number;
  near(place: string): boolean;
  /** an effect that is not about the story itself, and also place, leave and dead */ run(effect: string, words: string[]): void;
  emit(event: string, data: any): void;
}
export interface Choice { /** step in the node */ i: number; text: string; tag?: string }
export interface Line { who: string; name: string; text: string; call: boolean; choices: Choice[] }
export interface JobState { s: 'heard' | 'active' | 'done' | 'other'; stage?: string; since: number; out?: string; log: string[] }
export interface State {
  v: 1; begun: boolean; vars: Record<string, number>; jobs: Record<string, JobState>; setup: string[];
  dead: string[]; left: string[]; met: string[]; place: Record<string, string>;
  seen: Record<string, number>; said: string[]; doors: string[];
  kept: Record<string, string>; later: { t: number; run: string }[]; calls: string[]; queue: string[];
  /** a conversation that was open while saving */ talk: { node: string; i: number; line: Line } | null;
}
