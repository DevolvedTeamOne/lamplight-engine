// What a lesson is made of. A game fills these in, see README.md. Types only: no code here.
import type { Game } from '../../src/api';
/** One thing to do. It is over when `n` events have come, when `test` is true, when `meter` has grown by n, or after `secs`. */
export interface Step {
  /** what to do, in a few words. The buttons are drawn beside it, so do not name them */ text: string;
  /** actions from KEYS in src/pix.ts. The prompt follows the pad or the keyboard */ keys?: string[];
  /** an event of the bus */ on?: string; /** only events for which this is true */ if?(e: any, g: Game): boolean; /** how many, one when left out */ n?: number;
  test?(g: Game): boolean;
  /** a number that grows while the player does it, such as metres walked */ meter?(g: Game): number;
  /** only to be read, for this long */ secs?: number;
  /** where to do it: an arrow points there */ at?: { x: number; y: number } | ((g: Game) => { x: number; y: number } | null | undefined);
  /** has to be done now, even by somebody who has done it before */ fresh?: boolean;
  /** when the step begins, to put something there to practise on */ start?(g: Game): void;
}
export interface Lesson {
  id: string; title: string;
  /** when it is worth showing. Without it, as soon as the lessons in `after` are over */ when?(g: Game): boolean; after?: string[];
  /** may be shown in the middle of a fight */ fight?: boolean; /** takes the place of a lesson that is showing, for things that cannot wait */ first?: boolean;
  steps: Step[];
}
export interface State { v: 1; /** done: learned here. known: the player could do it already. left: shown twice and ignored */ over: Record<string, 'done' | 'known' | 'left'>; /** how far each step is, counted from the start of the game */ count: Record<string, number>; now: string | null; step: number; /** set aside: how often, and until when */ aside: Record<string, [number, number]> }
