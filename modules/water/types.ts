// What a game may say about its water. Everything has a default.
import type { Game } from '../../src/api';

/** The numbers of a boat. Metres, seconds, kilograms. */
export interface BoatDef {
  name: string; /** oars: slow and quiet. motor: an outboard at the back. cabin: a wheelhouse, for bigger boats */ style: 'oars' | 'motor' | 'cabin';
  L: number; W: number; /** top speed in still water */ top: number; accel: number; /** how fast it answers the helm, 1 is lively */ turn: number;
  mass: number; /** besides you */ seats: number; /** metres at which foes hear it at full power, 0 for oars */ noise: number;
  /** hull, trim */ cols: [string, string][];
}
/** One boat in the world. Plain data, saved as it is. */
export interface Boat { id: string; kind: string; x: number; y: number; a: number; col: number; /** the player has used it: it stays where it is left */ used?: boolean; /** tied up: a current does not take it */ moored?: boolean; name?: string }

/** A river along points in world metres, as in a map made with modules/towns. */
export interface River { pts: [number, number][]; /** metres from bank to bank */ w: number; /** metres a second in the middle: 0.5 strolls, 1.5 is hard to swim against, 3 is rapids */ speed: number }
/** Water that keeps coming, or a pump. */
export interface Source { id: string; x: number; y: number; lv?: number; /** cubic metres a second: a tap 0.001, a burst main 0.4, a broken dyke 10. Below 0 it takes water away */ rate: number; /** cubic metres left; missing is without end */ left?: number; /** metres around the spot */ r?: number; /** what came while nobody was near */ owed?: number }
/** Water that flows. Everything has a default, so `flow: {}` is enough. */
export interface FlowOptions {
  rivers?: River[]; /** the current by your own rule, in m/s, instead of rivers */ current?: (x: number, y: number) => [number, number];
  /** height of the ground in metres, for hollows where water gathers and mounds that stay dry; undefined leaves it to the engine. Only water knows about it: the picture stays flat, so keep it within half a metre */ ground?: (x: number, y: number, level: number) => number | undefined;
  /** metres a second that a downpour brings, 0 for none. Default 0.0012, twice what drains away on a street; grass and earth drink all of it */ rain?: number; /** how fast water seeps away, 1 is usual, 0 never */ drain?: number;
  /** usual height of rivers and lakes against the street. Default 0; below it they need to rise further before they flood */ level?: number;
  /** open water rises and falls by so many metres; hours from high to high, in game time, 12.4 when missing */ tide?: { metres: number; hours?: number };
  /** water behind a dam: the tiles of water in this box, and how high it stands. When the wall in front of it goes, it runs out, and sinks by what is lost */ pools?: { x: number; y: number; w: number; h: number; level: number; /** square metres, for a lake that goes on beyond the box */ area?: number }[];
  /** how flowing water treats people and things, 1 is usual, 0 leaves them alone */ push?: number;
}
export interface Options {
  /** water that flows, floods and drains. Left out, rivers stand still and nothing ever floods, as before */ flow?: FlowOptions;
  /** more kinds of boats, or other numbers for the three that are there: rowboat, motorboat, launch */ boats?: Record<string, BoatDef>;
  /** may the player swim? Default yes. Without it water stops people as it always did, but boats still work */ swim?: boolean | ((g: any) => boolean);
  /** metres of water for so many metres to the bank. Default 0.3 + 0.42 for each metre, at most 4 */ depth?: (shore: number, x: number, y: number) => number;
  /** what kind of water is there: 'lake', 'river', 'sea', 'swamp', 'pool' or another name from src/water/looks.ts. Default: a lake */ look?: (x: number, y: number) => string | undefined;
  /** height of the swell far from any bank, in metres, each frame. Default: from the wind and the rain, 0.1 to 0.9 */ swell?: (g: Game) => number;
  /** how many times as fast and as long as anybody else, for gear and skills. Default 1 and 1 */ gift?: (g: Game) => { swim: number; breath: number };
}
