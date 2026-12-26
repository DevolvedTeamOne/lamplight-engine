// What a game may say about its plants and its year. Everything has a default.
import type { Game } from '../../src/api';

/** tree: a trunk to bump into and to fell. bush and stalk are walked through. crop and head are low plants of a field: many stems, or one head on the ground. */
export type Shape = 'tree' | 'bush' | 'stalk' | 'crop' | 'head';
export interface Kind {
  shape: Shape; /** what the player reads when there is something to pick, such as "Pick apples" */ name?: string;
  /** thickness of a trunk in metres, .34 when left out */ thick?: number; /** height of a crop in metres */ tall?: number;
  /** colour of a crop's leaves */ leaves?: string; /** what the leaves turn to in autumn, one of them for each plant */ autumn?: string[]; /** keeps its leaves all year */ green?: boolean; /** blossoms in spring */ blossom?: boolean;
  /** something to pick while the year is between `from` and `to`; it is back after `again` days */ fruit?: { col: string; give: string; n: number; from: number; to: number; again?: number };
  /** days from seed to full size, 6 when left out */ grows?: number; /** grows in spring, is cut in autumn, wherever the map has it */ field?: boolean;
  /** pieces of wood in a full-grown one, 6 when left out */ wood?: number; /** metres to the top of a full-grown tree, 5.2 when left out */ high?: number;
}
export interface Options {
  /** more kinds, or other numbers for the ones there are (KINDS in kinds.ts) */ kinds?: Record<string, Partial<Kind>>;
  /** where the year stands: 0 midwinter, .25 spring, .5 midsummer, .75 autumn. A number is a season that never ends. Left out: the year of the climate in modules/atmosphere, or `year` below, or no seasons at all */ season?: number | ((g: Game) => number | null);
  /** days from one winter to the next, for a game without a climate, and where the first day falls */ year?: number; start?: number;
  /** days until a felled or burnt tree stands again. Default a third of the year, or 10. 0: never */ regrow?: number;
  /** how far plants have taken over streets and walls, 0 to 1, for the whole map or by place */ wild?: number | ((x: number, y: number, g: Game) => number);
  /** wild flowers and mushrooms, against the usual 1 */ flowers?: number;
  /** how easily grass burns, against the usual 1. 0: fire stays where it is */ fire?: number;
  /** damage to a trunk for one light blow, by weapon. An oak takes 150 */ chop?: Record<string, number>;
  /** what a piece of wood is in the bag. 'scrap' when left out */ wood?: string;
  /** small animals: butterflies, fireflies, birds, fish. Default all */ life?: false | { butterflies?: number; fireflies?: number; birds?: number; fish?: number };
}
/** A tree of the map that something happened to. Plain data, saved as it is. */
export interface Rec {
  k: string; x: number; y: number; s: number; /** down: it lies there. stump: only that is left. char: burnt, but standing */ st: 'down' | 'stump' | 'char';
  /** the day it happened */ d: number; /** it was burnt before it fell */ burnt?: boolean; /** which way it fell, and how far it tilts */ a?: number; t?: number;
}
/** something sown: kind, place and day */
export interface Sown { k: string; x: number; y: number; d: number }
