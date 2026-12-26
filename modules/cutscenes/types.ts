// What a game fills in for its cutscenes, see README.md. Types only: no code here.
import type { Game, Look } from '../../src/api';
/** r is how close counts as being there for a scene that starts there, 3 m when left out. lv is the level. a is the way somebody who is put there faces */
export interface Place { x: number; y: number; r?: number; lv?: number; a?: number }
export interface Content {
  /** the scenes, in the format of script.ts */ script: string; places: Record<string, Place>;
  /** people of the game, by pid. Only the name is used, for what they say. "player" sets the player's name */ people?: Record<string, { name: string }>;
  /** people who exist only while a scene plays */ cast?: Record<string, { name: string; look: Look; /** where they stand from the start. Without it `put` brings them in */ at?: string; /** a weapon from BASES */ weapon?: string }>;
  /** engine events as signals: { campClear: (e) => 'clear ' + e.camp }, for on="clear yard". Plain names of events work without this */ events?: Record<string, (e: any) => string | null | undefined>;
}
export interface Options {
  /** conditions in [ ] and if= */ test?(g: Game, cond: string): boolean; /** what stands behind ~ */ effect?(g: Game, src: string): void;
  /** the last word on what is shown, for a line or a title with something in it that only the running game knows, such as the name the player chose */ words?(g: Game, text: string): string;
}
