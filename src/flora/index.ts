// How plants look. mesh.ts calls grow() for every piece of ground it builds; plant() draws one plant into any mesh builder.
import type { MB } from '../mesh'; import type { World } from '../world'; import type { Building } from '../api'; import { FITS } from '../tex'; import { CH } from '../gfx'; import { hash } from '../util'; import * as ART from '../../game/art';
import { plant as tree, type Tree, type PlantLook } from './trees'; import { cover, small, SMALL, hedge as clipped, type GroundLook } from './ground'; import { plainPlant, plainBush, plainCover } from './plain';
export { ivy } from './ground'; export { SOLID, REACH, TALL, KINDS, colourOf } from './trees'; export type { Tree, PlantLook, GroundLook };

/** A game says which plants it wants with `export const PLANTS = 'drawn'` or `'plain'` in game/art.ts. Without that line, one that brings painted leaves, needles or bark keeps the plain shapes they were painted for. */
const chosen = (ART as any).PLANTS as 'drawn' | 'plain' | undefined, painted = ART.SHEETS.some((s) => s.kind === 'surface' && s.names.some((n) => n === 'leaves' || n === 'needles' || n === 'bark'));
export const plants = { /** true where the plain plants are drawn. Change it, then `world.fill()` */ plain: (!FITS || (chosen ? chosen === 'plain' : painted) ? () => true : () => false) as (x: number, y: number) => boolean };

/** Draws one plant. x and y are its place in the mesh, t the entry from `trees`; where it stands and how big it is decide how it comes out. */
export function plant(m: MB, x: number, y: number, t: Tree, look?: PlantLook) { if (SMALL.has(t.k)) small(m, x, y, t, look?.tint ? tinted(t, look.tint) : null, (k) => hash(Math.round(t.x * 16), Math.round(t.y * 16), 2900 + k), look?.size ?? 1, look?.fruit); else tree(m, x, y, t, look); }
export const bush = (m: MB, x: number, y: number, p: { x: number; y: number }, s: number, w: World) => { if (plants.plain(p.x, p.y)) return plainBush(m, x, y, p, s); const t = { x: p.x, y: p.y, k: 'bush', s }; plant(m, x, y, t, w.plantLook?.(t)); };
export const hedge = (m: MB, d: number, X: number, Y: number, x: number, y: number) => { if (plants.plain(x, y)) return false; clipped(m, d, X, Y, x, y); return true; };
/** how much ivy a wall has: a few houses in a town, all of them where nobody lives any more */
export function ivied(w: World, b: Building, x: number, y: number) { if (plants.plain(x, y)) return 0; const wild = w.groundLook?.(x, y)?.wild || 0, h = hash(b.id, 6, 2801); return b.ext === 'metal' || b.ext === 'corrugated' ? wild * .5 : h < .10 + wild ? .35 + h * 3 + wild * .4 : 0; }

export function grow(m: MB, w: World, cx: number, cy: number) {
  const ox = cx * CH, oy = cy * CH, old = plants.plain, some = [[0, 0], [CH, 0], [0, CH], [CH, CH]].map(([a, b]) => old(ox + a, oy + b));
  if (some.some((v) => !v)) cover(m, w, cx, cy); if (some.some((v) => v)) plainCover(m, w, cx, cy, old);
  for (const t of w.treesIn(ox, oy, CH)) { const L = w.plantLook?.(t); if (old(t.x, t.y) && !L?.part && !L?.char && L?.age === undefined) plainPlant(m, t.x - ox, t.y - oy, t); else plant(m, t.x - ox, t.y - oy, t, L); } // the plain shapes know no stumps and no fire
  m.flags = m.cut = m.ind = m.bid = m.em = 0;
}
/** a small plant's own colour, pulled */
function tinted(t: Tree, [c, k]: [string, number]) { return BASE[t.k] ? BASE[t.k].map((v, i) => v + (parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) / 255 - v) * k) : null; }
const BASE: Record<string, number[]> = { fern: [.37, .58, .26], reed: [.50, .57, .30], corn: [.48, .60, .25], grass: [.42, .50, .25], wheat: [.79, .66, .31], tomato: [.30, .52, .25], cabbage: [.56, .72, .48], pumpkin: [.35, .54, .26] };
