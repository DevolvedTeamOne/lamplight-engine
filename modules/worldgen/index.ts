// A country from a number: sea, hills, rivers, climes, towns, farms, roads, landmarks and caves. plot() is the quick plan for a preview, generate() the finished map for modules/towns. See README.md.
import { CELL } from '../../src/api';
import { hash } from '../../src/util';
import type { XY } from '../towns/geo';
import { LANDS, landOf, layMap, pack, relief, Lie, type LandHooks, type LieDoc, type MapDoc, type MapSpec, type PlaceSpec, type TownMap, type TownSpec } from '../towns/index';
import { climesOf, farmland, height } from './climes';
import { STEP, groups } from './grid';
import { groundOf } from './ground';
import { MARKED } from './marks';
import { Roads, lookOf } from './roads';
import { banks, riversOf } from './rivers';
import { FARM, MARKS, claim, nextCave, nextPlace, nextTown, type Field } from './sites';
import type { Ground, Kind, Pin, Plot, Recipe, River, Way } from './types';

/** the six kinds of country, with what suits each */
export const KINDS: Record<Kind, { name: string } & Pick<Recipe, 'sea' | 'hills' | 'wet' | 'towns' | 'farms' | 'caves' | 'marks'>> = {
  temperate: { name: 'Green country', sea: 0.2, hills: 0.5, wet: 0.55, towns: 4, farms: 4, caves: 2, marks: 4 }, desert: { name: 'Desert', sea: 0.08, hills: 0.55, wet: 0.35, towns: 3, farms: 0, caves: 2, marks: 4 },
  jungle: { name: 'Jungle', sea: 0.24, hills: 0.5, wet: 0.8, towns: 3, farms: 2, caves: 2, marks: 4 }, snow: { name: 'Snow country', sea: 0.18, hills: 0.7, wet: 0.45, towns: 3, farms: 0, caves: 2, marks: 4 },
  islands: { name: 'Islands', sea: 0.56, hills: 0.45, wet: 0.5, towns: 3, farms: 2, caves: 2, marks: 4 }, mixed: { name: 'North to south', sea: 0.17, hills: 0.55, wet: 0.55, towns: 5, farms: 4, caves: 2, marks: 5 },
};
/** A whole recipe from the few things that matter. More room gets more towns. */
export function recipe(o: Partial<Recipe> & { kind?: Kind } = {}): Recipe { const kind = o.kind && KINDS[o.kind] ? o.kind : 'temperate', { name: _n, ...k } = KINDS[kind], cells = Math.max(12, Math.min(128, Math.round(o.cells ?? 32))), m = Math.max(0.5, Math.min(4, (cells / 32) ** 2)), many = (v: number, l: number) => Math.min(l, Math.max(v ? 1 : 0, Math.round(v * m))); return { v: 1, seed: 1, region: 'home', ...k, towns: many(k.towns, 14), farms: many(k.farms, 16), caves: many(k.caves, 8), marks: Math.min(5, k.marks), ...o, cells, kind }; }

const dry = (g: Ground, near: Float32Array, x: number, y: number, r: number) => { const n = g.n, k = Math.min(n - 1, Math.max(0, Math.floor(y / STEP))) * n + Math.min(n - 1, Math.max(0, Math.floor(x / STEP))); return g.sea[k] < -r - 10 && near[k] > r + 6; };
/** Without a town there are no roads and no bridges, so everything has to lie on one piece of land. The largest one, or the one with the most pins: 1 for each of its squares */
function mainland(g: Ground, near: Float32Array, pins: { x: number; y: number }[]): Uint8Array { const n = g.n, land = groups(n, (k) => !g.water[k] && g.sea[k] < -8 && near[k] > STEP * 0.75), score = [...land.size], at = (p: { x: number; y: number }) => Math.min(n - 1, Math.max(0, Math.floor(p.y / STEP))) * n + Math.min(n - 1, Math.max(0, Math.floor(p.x / STEP))); for (const p of pins) if (land.of[at(p)]) score[land.of[at(p)]] += n * n; let b = 1; for (let i = 2; i < score.length; i++) if (score[i] > score[b]) b = i; return Uint8Array.from(land.of, (v) => (v === b ? 1 : 0)); }
/** The plan of a country. Every stage has chance of its own: more towns never move a river. */
export function plot(r: Recipe): Plot {
  const notes: string[] = [], pins = r.pins || [], held = pins.map((p) => ('town' in p ? { x: p.town.x, y: p.town.y, r: p.town.r } : { x: p.place.x, y: p.place.y, r: 34 })), keep = (r.keep || []).map((k) => ({ x: ((k % 4096) + 0.5) * CELL, y: (Math.floor(k / 4096) + 0.5) * CELL }));
  let g = groundOf(r), rivers = riversOf(r, g), near = banks(g, rivers); const lift = [...held, ...keep.map((k) => ({ ...k, r: 46 }))].filter((p) => !dry(g, near, p.x, p.y, p.r)); if (lift.length) { g = groundOf(r, lift); rivers = riversOf(r, g); near = banks(g, rivers); }
  const base = climesOf(r, g, near), n = g.n, f: Field = { r, g, near, looks: base, busy: new Float32Array(n * n).fill(900), names: new Set(), stood: [] }, blocked = new Uint8Array(n * n), closed = new Uint8Array(n * n), towns: TownSpec[] = [], places: PlaceSpec[] = [], root: { id: string }[] = [];
  for (const k of keep) { claim(f, k.x, k.y, 46); for (let j = 0; j < CELL / STEP; j++) for (let i = 0; i < CELL / STEP; i++) blocked[(Math.floor((k.y - CELL / 2) / STEP) + j) * n + Math.floor((k.x - CELL / 2) / STEP) + i] = 1; }
  const roads = new Roads(r, g, near, blocked); for (const p of pins) if ('town' in p) { f.names.add(p.town.name); claim(f, p.town.x, p.town.y, p.town.r); } else claim(f, p.place.x, p.place.y, 34);
  const follow = (w: Way) => { for (let i = 0; i < w.pts.length; i += 2) claim(f, w.pts[i][0], w.pts[i][1], 6); }, dead = (a: Uint8Array) => { for (let k = 0; k < a.length; k++) if (a[k]) closed[k] = 1; };
  // towns, each with its road before the next one
  const mine = new Map(pins.flatMap((p) => ('town' in p ? [[p.town.id, p.town] as const] : []))), wish = Math.max(r.towns, ...[...mine.keys()].map((id) => +(/^town(\d+)$/.exec(id)?.[1] ?? 0)));
  const settle = (t: TownSpec, pinned: boolean) => { let way: ReturnType<Roads['find']> | null = null; if (towns.length) { way = roads.find(t.x, t.y, t.r); if (!way.path) { if (pinned) notes.push(`No road leads to ${t.name}`); else { dead(way.reached); return false; } } } towns.push(t); root.push({ id: t.id }); if (way?.path) follow(roads.lay(t.id, way, lookOf(t, towns.length - 1), t.name + ' Road', root)); roads.close(t.x, t.y, t.r, root.length - 1); claim(f, t.x, t.y, t.r); return true; };
  for (let nr = 0; nr < wish; nr++) { const own = mine.get('town' + (nr + 1)); if (own) { settle(own, true); mine.delete(own.id); continue; } if (nr >= r.towns) continue; let ok = false; for (let i = 0; i < 6 && !ok; i++) { const t = nextTown(f, nr, towns, closed); if (!t) break; t.seed = r.seed * 31 + nr; ok = settle(t, false); } if (!ok && nr < r.towns) { notes.push(`There is room for only ${towns.length} towns`); break; } } for (const t of mine.values()) settle(t, true);
  const main = towns.length ? null : mainland(g, near, held); if (main) for (let k = 0; k < closed.length; k++) if (!main[k]) closed[k] = 1;
  const looks = (f.looks = farmland(r, g, base, towns));
  const stand = (p: PlaceSpec & { half: number }, pinned = false) => { const way = towns.length ? roads.find(p.x, p.y, p.half, true) : null; if (way && !way.path) { if (!pinned) { dead(way.reached); return false; } notes.push(`No road leads to ${p.name}`); } const { half, ...spec } = p; places.push(spec); if (way?.path) follow(roads.lay(p.id, way, 'track', p.name + ' track', root)); roads.close(p.x, p.y, half, -1, true); claim(f, p.x, p.y, half); f.stood.push(p); return true; };
  const put = new Map(pins.flatMap((p) => ('place' in p ? [[p.place.id, p.place] as const] : []))), HALF: Record<string, number> = { farm: 38, cave: 26 }, one = (id: string, find: () => (PlaceSpec & { half: number }) | null) => { const own = put.get(id); if (own) { put.delete(id); return stand({ ...own, half: HALF[own.ground] ?? 19 }, true); } for (let i = 0; i < 4; i++) { const p = find(); if (!p) return false; if (stand(p)) return true; } return false; };
  for (const m of MARKS.slice(0, r.marks)) one(m.id, () => nextPlace(f, m.id, m.want, 1, closed)); const caves: Plot['caves'] = []; for (let i = 0; i < r.caves; i++) one('cave' + (i + 1), () => { const c = nextCave(f, i, closed); return c && { id: c.id, name: c.name, x: c.x, y: c.y, ground: 'cave', half: 26 }; });
  const farm = FARM(f.names); for (let i = 0; i < r.farms; i++) if (!one('farm' + (i + 1), () => nextPlace(f, 'farm' + (i + 1), farm, hash(r.seed, i, 541), closed))) break; for (const p of put.values()) stand({ ...p, half: HALF[p.ground] ?? 19 }, true);
  for (const p of places) if (p.ground === 'cave') caves.push({ id: p.id, name: p.name, x: p.x, y: p.y, seed: 0 });
  // where the player begins when there is no town: dry, open ground near the middle
  let start: XY | undefined; if (main) { let b = 1e18; for (let k = 0; k < main.length; k++) { const x = ((k % n) + 0.5) * STEP, y = (((k / n) | 0) + 0.5) * STEP, d = (x - (n * STEP) / 2) ** 2 + (y - (n * STEP) / 2) ** 2; if (main[k] && d < b && g.sea[k] < -14 && near[k] > 14 && f.busy[k] > 12) { b = d; start = [x, y]; } } }
  const names = [...new Set(looks)].sort(), clime = Uint8Array.from(looks, (s) => names.indexOf(s)), lie: LieDoc = { step: STEP, n, looks: names.map((s) => (LANDS[s]?.fields && s !== 'farmland' ? { ...LANDS[s], name: s, fields: 0 } : s)), clime: pack(clime), sea: pack(Uint8Array.from(g.sea, (v) => 128 + Math.max(-127, Math.min(127, Math.round(v))))), high: pack(Uint8Array.from(g.sea, (_, k) => (g.water[k] === 1 ? 0 : Math.round(height(g, k) * 50) * 5))) };
  return { recipe: r, ground: g, rivers, looks: names, clime, towns, places, caves, ways: roads.ways, ...(start ? { start } : {}), lie, notes };
}
/** What modules/towns has to know to lay the map out. */
export function specOf(p: Plot): MapSpec {
  const r = p.recipe, m = r.cells * 32, main = { temperate: 'green', desert: 'desert', jungle: 'jungle', snow: 'snow', islands: 'jungle', mixed: 'green' }[r.kind], first = p.towns[0], has = (id: string) => first?.landmarks?.some((l) => l.id === id);
  return { seed: r.seed, cells: r.cells, land: main, lie: p.lie, country: { name: r.name || 'Open country', region: r.region }, region: r.region, ...(r.drive ? { drive: r.drive } : {}), grounds: MARKED, rivers: p.rivers.map((v) => ({ pts: v.pts, w: v.w })), towns: p.towns, places: p.places, roads: p.ways.map((w) => ({ from: w.from, to: w.to, via: typeof w.to === 'string' ? w.pts : w.pts.slice(0, -1), straight: true, look: w.look, name: w.name })), start: has('square') ? 'square' : first?.id ?? p.start ?? [m, m], home: has('home') ? 'home' : first?.id ?? p.start ?? [m, m] };
}
/** a number for everything in a map, to tell whether it is still the same */
export function sumOf(doc: MapDoc): string { const { gen: _g, title: _t, ...rest } = doc as MapDoc & { title?: string }, s = JSON.stringify(rest); let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519) + a; } return (a >>> 0).toString(16) + (b >>> 0).toString(16); }
/** The finished map as plain JSON. The same recipe always gives the same one. */
export function generate(r: Recipe, notes: string[] = []): MapDoc { const p = plot(r); notes.push(...p.notes); const doc = layMap(specOf(p), notes); return { ...doc, gen: { recipe: r, sum: sumOf(doc) } }; }
/** From a recipe straight to a playable map: hand `.land` to boot(). For a large world write the file with tools/world.cjs and use landOf(). */
export function worldMap(r: Recipe, hooks: LandHooks = {}): TownMap & { notes: string[]; plot: Plot } { const notes: string[] = [], p = plot(r); notes.push(...p.notes); const doc = layMap(specOf(p), notes); return Object.assign(landOf({ ...doc, gen: { recipe: r, sum: sumOf(doc) } }, hooks), { notes, plot: p }); }

/** The plan as a square picture of `size` pixels, four bytes each, without a canvas: country, rivers, roads, towns and places. */
export function picture(p: Plot, size: number): Uint8ClampedArray {
  const S = p.recipe.cells * CELL, o = relief(new Lie(p.lie), 0, 0, S, S, size, size), k = size / S, dot = (x: number, y: number, r: number, c: number[]) => { const R = Math.max(0.5, r * k); for (let j = Math.floor(y * k - R); j <= y * k + R; j++) for (let i = Math.floor(x * k - R); i <= x * k + R; i++) if (i >= 0 && j >= 0 && i < size && j < size && (i + 0.5 - x * k) ** 2 + (j + 0.5 - y * k) ** 2 <= R * R + 0.3) { const q = (j * size + i) * 4; o[q] = c[0]; o[q + 1] = c[1]; o[q + 2] = c[2]; } };
  const line = (pts: [number, number][], r: number, c: number[]) => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [u, v] = pts[i], n = Math.max(1, Math.ceil((Math.hypot(u - a, v - b) * k) / 0.7)); for (let t = 0; t <= n; t++) dot(a + ((u - a) * t) / n, b + ((v - b) * t) / n, r, c); } };
  for (const v of p.rivers) line(v.pts, Math.max(v.w / 2, 0.8 / k), [98, 160, 184]); for (const w of p.ways) if (w.look !== 'track') line(w.pts, 1.9 / k, [70, 74, 88]); for (const w of p.ways) line(w.pts, (w.look === 'track' ? 0.5 : 1) / k, w.look === 'track' ? [140, 108, 76] : [244, 238, 220]); for (const t of p.towns) { dot(t.x, t.y, t.r, [70, 74, 88]); dot(t.x, t.y, t.r - 2.2 / k, [214, 120, 88]); dot(t.x, t.y, t.r * 0.45, [244, 226, 190]); } for (const q of p.places) { dot(q.x, q.y, 3.2 / k, [50, 44, 56]); dot(q.x, q.y, 1.9 / k, q.ground === 'cave' ? [122, 240, 220] : q.ground === 'farm' ? [250, 212, 110] : [255, 250, 240]); } return o;
}
export { MARKED } from './marks';
export { regrow, type Regrown } from './again';
export type { Kind, Pin, Plot, Recipe, River, Way } from './types';
