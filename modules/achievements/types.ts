// What an achievement is made of. A game fills these in, see README.md. Types only: no code here.
import type { Game } from '../../src/api';
export interface Achievement {
  id: string; name: string; /** what one has to do for it */ text: string;
  /** a name from ICON or a school */ icon: string; /** bronze, silver or gold: how hard it is. Colours the card */ rank?: 'bronze' | 'silver' | 'gold';
  /** the list shows only that there is one more */ secret?: boolean;
  /** how many it takes, one when left out */ n?: number;
  /** counts these events of the bus */ on?: string | string[]; /** only those for which this is true */ if?(e: any, g: Game): boolean;
  /** counts different things instead of events: what the event was about, such as the place */ each?(e: any, g: Game): string | number | null | undefined;
  /** instead of `on`: a number of the game that has to reach n */ value?(g: Game): number;
}
export interface State { v: 1; /** for each one, how far this game is */ count: Record<string, number>; /** what was already counted, for those with `each` */ kinds: Record<string, string[]>; /** got in this game */ got: string[] }
