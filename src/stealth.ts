// What gives a sneaking player away, as plain rules: the ground under the feet, walls between two people, and where somebody who lost sight goes to look. No drawing, runs under node.

/** how far a step carries on each surface, 1 for anything not in here. A game can add its own */
export const TREAD: Record<string, number> = { carpet: 0.45, rug: 0.45, moss: 0.6, ash: 0.6, sand: 0.7, snow: 0.7, grass: 0.75, dirt: 0.8, frost: 0.8, tile: 1.1, planks: 1.15, floor: 1.15, mud: 1.15, plate: 1.4, metal: 1.4, grating: 1.4, steelpanel: 1.4, gravel: 1.4, leaflitter: 1.4, crop: 1.4, water: 1.4, rubble: 1.5, /** what windows leave on the ground, where a game lets things break */ brokenglass: 1.9 };
export const tread = (surface: string) => TREAD[surface] ?? 1;
/** how much of a quiet sound gets through a wall or a closed door */ export const WALL = 0.6;
/** Where to search: the place they were last seen, and on in the way they were going, for a second and a half. free(d) says how far one can get that way. */
export function onward(x: number, y: number, vx: number, vy: number, free: (dx: number, dy: number, most: number) => number): { x: number; y: number } {
  const v = Math.hypot(vx, vy); if (v < 0.8) return { x, y }; const dx = vx / v, dy = vy / v, d = Math.max(0, free(dx, dy, Math.min(9, v * 1.5)) - 0.5); return { x: x + dx * d, y: y + dy * d };
}
