// Fair and readable gunfire: the line before an enemy's shot (only in games that set `g.warnShots = true`), how far a gun strays, and what the player's own shot will meet. No drawing, runs under node.
import { angDiff, clamp } from './util';

/** An enemy stops following the player this long before the shot, in seconds. Whoever leaves the line by more than OUT metres in that time is missed. */
export const LOCK = 0.24, OUT = 0.5;
/** Does a shot aimed at (tx, ty) still meet somebody who stands at (x, y) now */
export function inLine(ox: number, oy: number, tx: number, ty: number, x: number, y: number): boolean {
  const a = Math.atan2(ty - oy, tx - ox), dx = x - ox, dy = y - oy; return dx * Math.cos(a) + dy * Math.sin(a) > 0 && Math.abs(dx * Math.sin(a) - dy * Math.cos(a)) < OUT;
}
/** How much wider than its `spread` a gun shoots. kick is what the last shots left behind, see KICK and settle(). */
export const stray = (ready: number, moving: number, kick: number) => (ready > 0.6 ? 0.45 : 1.6 + moving) * (1 + kick);
/** what one shot adds when a weapon does not say, and the most there can be */ export const KICK = 0, MOST = 2.2;
export const settle = (kick: number, dt: number) => (kick < 0.01 ? 0 : kick * Math.exp(-dt * 3.2));

export interface Mark { /** what the next shot meets first: somebody, something in the way of the place aimed at, or nothing */ on: 'hit' | 'blocked' | 'clear'; /** where */ x: number; y: number; /** half the angle it can stray, in radians */ spread: number }
/** What a shot from (x, y) along `a` meets. wall is how far it gets, want how far away the player aims (leave it out for a stick, which only gives a direction). */
export function mark(x: number, y: number, a: number, wall: number, spread: number, bodies: { x: number; y: number; r: number }[], want?: number): Mark {
  let d = wall, near = wall + 0.75, on: Mark['on'] = want !== undefined && wall < want - 0.8 ? 'blocked' : 'clear';
  for (const b of bodies) { const q = Math.hypot(b.x - x, b.y - y), f = Math.abs(angDiff(a, Math.atan2(b.y - y, b.x - x))); if (f < 1.2 && Math.sin(f) * q < b.r + 0.14 && Math.cos(f) * q < near) { d = near = Math.cos(f) * q; on = 'hit'; } }
  return { on, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, spread: clamp(spread, 0, 1.2) };
}
