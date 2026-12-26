// What a game writes about its squads, and what the module keeps about them.
export interface P2 { x: number; y: number }
/** what they agree on: from both sides, one goes around, stay in cover, give ground and close in, all at once */
export type Plan = 'pincer' | 'pin' | 'hold' | 'bait' | 'rush';
export type Role = 'lead' | 'pin' | 'left' | 'right' | 'hold' | 'aid' | 'look';
/** a mistake somebody can make, each with a line of its own: charges alone, shoots at a noise, stops searching early, calls the wrong side */
export type Slip = 'charge' | 'shot' | 'quit' | 'side';
/** parts that can be left out */
export type Part = 'talk' | 'flank' | 'turns' | 'wounds' | 'morale' | 'search' | 'noises' | 'fires' | 'beasts' | 'bribes' | 'slips' | 'visits' | 'sign' | 'help';
/** the moments somebody says something */
export const LINES = ['left', 'right', 'round', 'keep', 'close', 'now', 'back', 'cover', 'broken', 'man', 'help', 'aid', 'up', 'headless', 'takes', 'charge', 'check', 'watch', 'spread', 'clear', 'gone', 'stay', 'quit', 'shot', 'wrong', 'douse', 'beast', 'offer', 'paid', 'refused', 'lure', 'all', 'come'] as const;
export type Line = (typeof LINES)[number];
export interface Trait {
  /** how often, against the others */ w: number; /** added to the nerve of the squad and of this one, -1 to 1 */ nerve: number; /** how gladly they go around, 0 to 1 */ push: number; /** how likely they are the one who goes to look, 1 is normal */ ears: number;
  /** 0 never takes money, 1 always */ bribe: number; slips: Slip[];
}
export interface Content {
  traits: Record<string, Trait>; says: Record<Line, string[]>; /** how often each plan is picked, against the others */ plans: Record<Plan, number>;
  /** the item, how many, and for how many seconds they look away. Leave it out and nobody takes money */ bribe?: { pay: string; price: number; secs: number };
  /** by the id of a camp. posts: 'keep' for a place a story depends on; plan: always the same one */ camps?: Record<string, { posts?: 'keep'; plan?: Plan }>;
  without?: Part[];
}
/** what somebody is doing for the squad right now. While there is one, the squad moves them, not src/humans.ts */
export interface Job { k: 'go' | 'wait' | 'charge' | 'back' | 'aid' | 'drag' | 'mend' | 'search' | 'stay' | 'watch' | 'douse' | 'offer' | 'away' | 'come'; /** nothing happens before this, because the line comes first. Infinity until it has been said */ from: number; until: number; x: number; y: number; /** the way they look */ a?: number; /** 1 or -1, the way round */ side: number; /** a wounded friend, a fire, or the squad that called */ to?: any; /** where a wounded one should end up */ bx?: number; by?: number; n: number; /** the line that comes first */ line?: Line }
/** what the squad keeps about one of them, as `sq` on the person */
export interface Member { squad: Squad; trait: string; role: Role; job: Job | null; /** they hold this place until atT */ at: P2 | null; atT: number; /** looks away until then, for money */ paid: number; /** not asked for money again before */ asked: number; /** somebody helped them up once already */ mended: boolean; /** no mistake before */ slipT: number; stuck: number; /** when they last heard where the player is */ told: number; aim: number; shots: number; open: number; openT: number; free: number; mark: number; /** their squad broke, and they have yet to run */ bolts?: boolean }
export interface Squad {
  id: string; side: string; camp: any; all: any[]; lead: any; /** 0 to 1 */ morale: number; /** what it was before anything happened */ calm: number; plan: Plan; seed: number; visit: number;
  /** the last place somebody saw the player and said so */ known: { x: number; y: number; vx: number; vy: number; t: number } | null; /** metres they may be wrong by, grows while nobody sees the player */ doubt: number;
  phase: 'calm' | 'look' | 'fight' | 'back' | 'hunt' | 'broken'; /** until then nobody gives orders */ mute: number; /** places left to search */ areas: P2[];
  /** a sighting on its way: who shouts it, and when it is out */ word: { by: any; t: number } | null; /** when to think, give orders, pass on what is seen, change who shoots */ next: number; orders: number; report: number; turnT: number; turns: any[];
  /** falling back: which half goes, and when the other one does */ half: number; halfT: number; rally: P2 | null; noise: { x: number; y: number; t: number; go: any[] } | null; since: number; n0: number; downs: number; signal: boolean; spoke: number; near: boolean; /** false while the player is on another floor */ here: boolean; /** does not come to help others before */ helpT: number;
}
