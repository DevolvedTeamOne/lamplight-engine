// The rules of breaking, and nothing else: what a piece of wall is made of, how a blow wears it down, and what falls when walls are gone.
// Knows no world, no drawing and no sound, and gives the same answer every time, so a game with a world of its own can use this file and matter.ts alone.
// wreck.ts and falls.ts put them to work in the engine.
import { MATTER, felt, type By, type Matter } from './matter';

/** what is known about a building here: its kind and the surface it wears outside */ export interface House { type: string; ext: string }
export const enum Scar { Cracked = 1, Hole = 2, Open = 3, Razed = 4 }
/** a scar is what stood there (an Edge code from api.ts) and how far it has gone, in one byte */
export const scarOf = (was: number, stage: number) => was | (stage << 4);
export const wasOf = (s: number) => s & 15, stageOf = (s: number) => (s >> 4) & 7;

/** buildings with solid inner walls and steel doors */
const HARD = new Set(['barracks', 'armory', 'command', 'motorpool', 'bunker', 'cellblock', 'factory', 'powerplant', 'warehouse', 'police', 'jail', 'lab', 'server', 'garage']);
/** surfaces and the material behind them. A game with surfaces of its own adds them here; what is not listed counts as wood */
export const OUTSIDE: Record<string, string> = { brick: 'brick', brick2: 'brick', stone: 'stone', cobble: 'stone', concrete: 'concrete', block: 'concrete', siding: 'wood', siding2: 'wood', planks: 'wood', logs: 'wood', corrugated: 'metal', metal: 'metal', plate: 'metal', steelpanel: 'metal', rust: 'metal', plaster: 'plaster', labtile: 'concrete' };
/** What a piece is made of, by its edge code and the buildings on both sides. */
export function matterOf(code: number, a: House | null, b: House | null): string {
  switch (code) {
    case 2: return 'glass';
    case 4: case 5: return (!a && !b) || HARD.has((b || a)!.type) ? 'metal' : 'wood';
    case 6: case 8: return 'wood';
    case 7: case 9: case 11: case 14: return 'metal';
    case 10: return 'hedge';
    case 13: return 'concrete';
  }
  const h = b || a; if (!h) return 'concrete'; if (a && a === b) return HARD.has(h.type) ? 'concrete' : 'plaster'; return OUTSIDE[h.ext] || 'wood';
}
/** how much a piece takes next to a full wall of the same stuff */
export const SIZE: Record<number, number> = { 3: 0.8, 4: 0.9, 5: 0.9, 6: 0.4, 7: 0.9, 8: 0.6, 9: 0.7, 10: 1, 13: 1.6, 14: 1 };
/** the edge code once a way is open: nothing left of a fence, an archway in a house */
export const openCode = (was: number) => (was === 6 || was === 7 || was === 9 || was === 10 || was === 13 || was === 14 ? 0 : 12);
/** walls, with or without a window in them */ export const WALLS = new Set([1, 2, 3, 8]);
export const toughness = (m: Matter, code: number) => m.tough * (code === 2 ? 1 : SIZE[code] ?? 1);

/** One metre of wall as the rules see it: the edge code now, the scar on it (0 for whole), and how worn it is, from 0 to 1. */
export interface Worn { code: number; scar: number; worn: number }
/** how worn a piece is, also when only its scar is known, as after loading */
export const wornOf = (p: Worn) => { const st = stageOf(p.scar); return Math.max(p.worn, st === Scar.Hole && wasOf(p.scar) !== 1 ? 0 : st / 3); }; // boards that are off leave the wall around the window whole
/** The next state after a blow. stage is set when it got worse by a step, and is 0 otherwise. d is the damage that counts, see felt(). */
export function blow(p: Worn, tough: number, d: number): Worn & { stage: number } {
  const { code, scar } = p, was = scar ? wasOf(scar) : code, from = stageOf(scar), k = wornOf(p) + d / tough, same = { code, scar, worn: Math.min(1, k), stage: 0 };
  // glass and boards go at once and leave a window without a pane; what is hit after that is the wall around it
  if (code === 2 || code === 8) return k < 1 ? same : { code: 3, scar: code === 8 ? scarOf(8, Scar.Hole) : 0, worn: 0, stage: Scar.Hole };
  const stage = k >= 1 ? Scar.Open : was === 1 && k >= 0.66 ? Scar.Hole : k >= 0.3 ? Scar.Cracked : 0; if (stage <= from) return same;
  return { code: stage === Scar.Open ? openCode(was) : stage === Scar.Hole ? 3 : code, scar: scarOf(was, stage), worn: Math.min(1, k), stage };
}
/** the damage of one kind that counts against a named material; share is what the game allows, from 0 to 1 */
export const counts = (matter: string, dmg: number, by: By, share = 1) => felt(MATTER[matter], dmg, by) * share;

/** A piece of wall for the question of what holds. outer: one side of it is outside. gone: a way is open there. holds: a wall that carries, not a door. */
export interface Post { x: number; y: number; d: 'n' | 'w'; outer: boolean; gone: boolean; holds: boolean }
/**
 * Which tiles lose what is over them. Broken outer pieces that touch are one gap, around corners too. A gap has to be 4 m wide under a roof and 5 m under
 * another floor, and a tile falls when a gap is much nearer to it than any wall that stands. With nearly all outer walls gone, everything falls.
 */
export function unheld(posts: Post[], tiles: [number, number][], storey: boolean): [number, number][] {
  const good: number[] = [], bad: Post[] = [], mid = (p: Post) => [p.x + (p.d === 'n' ? 0.5 : 0), p.y + (p.d === 'n' ? 0 : 0.5)]; let outer = 0;
  for (const p of posts) { if (p.outer) { outer++; if (p.gone) bad.push(p); else good.push(...mid(p)); } else if (p.holds) good.push(...mid(p)); }
  const ends = new Map<string, Post[]>(), corners = (p: Post) => [p.x + ',' + p.y, p.d === 'n' ? p.x + 1 + ',' + p.y : p.x + ',' + (p.y + 1)]; for (const p of bad) for (const k of corners(p)) { const L = ends.get(k); if (L) L.push(p); else ends.set(k, [p]); }
  const wide = storey ? 5 : 4, open: number[] = [], seen = new Set<Post>();
  for (const p of bad) { if (seen.has(p)) continue; const L = [p]; seen.add(p); for (let i = 0; i < L.length; i++) for (const k of corners(L[i])) for (const q of ends.get(k)!) if (!seen.has(q)) { seen.add(q); L.push(q); } if (L.length >= wide) for (const q of L) open.push(...mid(q)); }
  if (!open.length) return []; const all = bad.length > outer * 0.72, hold = storey ? 1.9 : 1.5, near = (P: number[], x: number, y: number) => { let m = 1e9; for (let i = 0; i < P.length; i += 2) m = Math.min(m, (P[i] - x) ** 2 + (P[i + 1] - y) ** 2); return Math.sqrt(m); };
  return tiles.filter(([x, y]) => all || near(open, x + 0.5, y + 0.5) * hold < near(good, x + 0.5, y + 0.5));
}
