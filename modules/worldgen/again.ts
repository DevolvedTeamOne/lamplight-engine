// Making a map again from another recipe without losing what was changed by hand. Pure: nothing here knows the editor.
import { CELL } from '../../src/api';
import type { MapDoc, TownSpec } from '../towns/types';
import { generate, plot } from './index';
import type { Pin, Recipe } from './types';

/** `kept` counts what the hand added, changed or took away, `dropped` what the new map would have put in the same place. */
export type Regrown = { doc: MapDoc; kept: number; dropped: number; notes: string[] } | { error: string };
const LISTS = ['water', 'streets', 'patches', 'buildings', 'walls', 'props', 'trees', 'paint', 'spots', 'stairs'] as const, NAMED = ['towns', 'quarters', 'sites'] as const;
type List = (typeof LISTS)[number]; type Box = [number, number, number, number];
const of = (d: MapDoc, l: List): any[] => (d[l] as any[]) || [], text = (o: any) => JSON.stringify(o), mid = (b: Box) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
const hit = (b: Box, a: Box, g: number) => b[0] < a[2] + g && b[2] > a[0] - g && b[1] < a[3] + g && b[3] > a[1] - g;
function boxOf(l: List, o: any): Box {
  if (o.pts) { const X = o.pts.map((p: number[]) => p[0]), Y = o.pts.map((p: number[]) => p[1]), r = l === 'streets' ? o.look.half + o.look.walk : Math.max(o.w / 2, o.rx || 0, o.ry || 0); return [Math.min(...X) - r, Math.min(...Y) - r, Math.max(...X) + r, Math.max(...Y) + r]; }
  if (l === 'walls') return o.side === 'n' ? [o.x, o.y, o.x + o.len, o.y] : [o.x, o.y, o.x, o.y + o.len]; if (l === 'stairs') return [o.x, o.y, o.x + 4, o.y + 4]; return l === 'buildings' || l === 'patches' ? [o.x, o.y, o.x + o.w, o.y + o.h] : [o.x, o.y, o.x, o.y];
}
/** what is in a and not in b, by content; twice counts twice */
function minus(a: any[], b: any[]): any[] { const n = new Map<string, number>(); for (const o of b) { const t = text(o); n.set(t, (n.get(t) || 0) + 1); } return a.filter((o) => { const t = text(o), c = n.get(t) || 0; if (c) n.set(t, c - 1); return !c; }); }
/** a recipe without what an earlier run pinned */
const plain = (r: Recipe) => { const { pins: _p, keep: _k, ...o } = r; return text(Object.entries(o).filter((e) => e[1] !== undefined).sort((a, b) => (a[0] < b[0] ? -1 : 1))); };
const kindOf = (o: any) => o.k ?? o.kind ?? o.mat ?? o.tag ?? o.code ?? o.name;

/** Makes the map of `doc` again from another recipe. Whatever was added, moved, changed or taken away by hand since it was generated stays as it is. */
export function regrow(doc: MapDoc, next: Recipe): Regrown {
  const gen = doc.gen; if (!gen) return { error: 'This map was not made from a recipe, so it cannot be made again.' }; const old = gen.recipe as Recipe, base = generate(old); if (base.gen!.sum !== gen.sum) return { error: 'This map was made by another version of the generator. Nothing was changed.' };
  if (next.cells !== old.cells) return { error: 'The size of a map cannot change once it has been worked on. Make a new world instead.' }; if (plain(next) === plain(old)) return { doc, kept: 0, dropped: 0, notes: [] };
  // ---------- what the hand did ----------
  const added = {} as Record<List, any[]>, gone = {} as Record<List, any[]>, mine = {} as Record<List, any[]>, away = {} as Record<List, any[]>; for (const l of LISTS) { added[l] = minus(of(doc, l), of(base, l)); gone[l] = minus(of(base, l), of(doc, l)); }
  // a house that was touched, or whose garden was, keeps everything that belongs to it
  const known = new Set([...doc.buildings, ...base.buildings].map((b) => 'b' + b.id)), touched = new Set<string>([...added.buildings, ...gone.buildings].map((b) => 'b' + b.id)); for (const l of LISTS) for (const o of [...added[l], ...gone[l]]) if (known.has(o.of)) touched.add(o.of);
  const family = (l: List, o: any) => touched.has(l === 'buildings' ? 'b' + o.id : o.of); for (const l of LISTS) { const a = new Set(added[l]), g = new Set(gone[l]); mine[l] = of(doc, l).filter((o) => a.has(o) || family(l, o)); away[l] = of(base, l).filter((o) => g.has(o) || family(l, o)); }
  // ---------- where: a town or place with changes in it stays where it is, other squares are kept free ----------
  const before = plot(old), pins: Pin[] = [...(old.pins || [])], held = new Set(pins.map((p) => ('town' in p ? p.town.id : p.place.id))), keep = new Set<number>(old.keep || []), S = doc.cells * CELL;
  const hold = (id: string, p: Pin) => { if (!held.has(id)) { held.add(id); pins.push(p); } }, note = (x: number, y: number) => { if (x < 0 || y < 0 || x >= S || y >= S) return; for (const t of before.towns as TownSpec[]) if (Math.hypot(t.x - x, t.y - y) < t.r + 50) return hold(t.id, { town: t }); for (const p of before.places) if (Math.abs(p.x - x) < 34 && Math.abs(p.y - y) < 30) return hold(p.id, { place: p }); keep.add(Math.floor(y / CELL) * 4096 + Math.floor(x / CELL)); };
  for (const l of LISTS) for (const o of mine[l]) { if (l === 'patches' && !o.of) continue; if (o.pts) for (const [x, y] of o.pts) note(x, y); else { const [x, y] = mid(boxOf(l, o)); note(x, y); } }
  const same = {} as Record<string, Map<string, string>>; for (const l of NAMED) { const b = (same[l] = new Map((base[l] as any[]).map((o) => [o.id, text(o)]))); for (const o of doc[l] as any[]) if (b.get(o.id) !== text(o)) note(o.at?.x ?? o.x, o.at?.y ?? o.y); } if (text(doc.start) !== text(base.start)) note(...doc.start); if (text(doc.home) !== text(base.home)) note(...doc.home);
  const recipe: Recipe = { ...next, ...(pins.length ? { pins } : {}), ...(keep.size ? { keep: [...keep].sort((a, b) => a - b) } : {}) }, notes: string[] = [], fresh = generate(recipe, notes);
  // ---------- both together ----------
  const near = new Map<string, any[]>(), key = (l: List, x: number, y: number) => l + (x >> 3) + ',' + (y >> 3); for (const l of LISTS) for (const o of away[l]) { const [x, y] = mid(boxOf(l, o)), k = key(l, x, y); (near.get(k) || near.set(k, []).get(k)!).push(o); }
  /** taken away by hand: the same thing, or one of its kind in the same spot */
  const removed = (l: List, o: any) => { const [x, y] = mid(boxOf(l, o)); for (let j = -8; j < 9; j += 8) for (let i = -8; i < 9; i += 8) for (const q of near.get(key(l, x + i, y + j)) || []) { const [u, v] = mid(boxOf(l, q)); if (Math.hypot(u - x, v - y) <= 1.5 && kindOf(o) === kindOf(q) && (o.lv || 0) === (q.lv || 0)) return true; } return false; };
  const solid = mine.buildings.map((b) => boxOf('buildings', b)), things = [...mine.props, ...mine.trees].filter((o) => !o.lv).map((o): Box => [o.x, o.y, o.x, o.y]); let dropped = 0; const lost = new Set<string>();
  for (const b of fresh.buildings) { const a = boxOf('buildings', b); if (removed('buildings', b)) lost.add('b' + b.id); else if (solid.some((q) => hit(a, q, 1)) || things.some((q) => hit(a, q, 0.3))) { lost.add('b' + b.id); dropped++; } }
  // numbers of the hand stay, generated ones make way
  const ids = new Set(mine.buildings.map((b) => b.id)), sids = new Set(mine.streets.map((s) => s.id)), num = new Map<number, number>(), snum = new Map<number, number>(); let top = Math.max(0, ...ids, ...fresh.buildings.map((b) => b.id)), stop = Math.max(0, ...sids, ...fresh.streets.map((s) => s.id)); for (const b of fresh.buildings) if (ids.has(b.id)) num.set(b.id, ++top); for (const s of fresh.streets) if (sids.has(s.id)) snum.set(s.id, ++stop);
  const out: any = { ...fresh }, stays = (l: List, o: any) => {
    if (lost.has(l === 'buildings' ? 'b' + o.id : o.of) || removed(l, o)) return false; if (o.lv) return true;
    if ((l === 'props' || l === 'trees') && (solid.some((q) => hit(boxOf(l, o), q, 0.5)) || things.some((q) => hit(boxOf(l, o), q, 0.6)))) { dropped++; return false; } if (l === 'walls' && solid.some((q) => hit(boxOf(l, o), q, 0))) { dropped++; return false; } return true;
  }, renumber = (l: List, o: any) => { const f = /^b(\d+)$/.exec(o.of || ''), n = f && num.get(+f[1]); let r = n ? { ...o, of: 'b' + n } : o; if (l === 'buildings' && num.has(o.id)) r = { ...r, id: num.get(o.id) }; if (l === 'buildings' && snum.has(o.street)) r = { ...r, street: snum.get(o.street) }; if (l === 'streets' && snum.has(o.id)) r = { ...r, id: snum.get(o.id) }; return r; };
  for (const l of LISTS) { const rest = of(fresh, l).filter((o) => stays(l, o)).map((o) => renumber(l, o)); if (rest.length || mine[l].length || (doc as any)[l]) out[l] = [...rest, ...mine[l]]; }
  // names, quarters and sites go by their id: what the hand changed wins
  for (const l of NAMED) { const b = same[l], m = new Map((doc[l] as any[]).map((o) => [o.id, o])), list = (fresh[l] as any[]).filter((o) => m.has(o.id) || !b.has(o.id)).map((o) => { const h = m.get(o.id); m.delete(o.id); if (h && b.get(o.id) !== text(h)) return h; return o.building !== undefined ? { ...o, building: num.get(o.building) ?? o.building } : o; }); for (const [id, o] of m) if (b.get(id) !== text(o)) list.push(o); out[l] = list; }
  // a landmark in a house that was changed goes with it
  out.sites = out.sites.map((s: any) => { const h = doc.sites.find((q) => q.id === s.id); return h?.building !== undefined && ids.has(h.building) ? h : s; });
  for (const k of ['start', 'home', 'country', 'land'] as const) if (text(doc[k]) !== text(base[k])) out[k] = doc[k]; if ((doc as any).title !== undefined) out.title = (doc as any).title;
  return { doc: { ...out, gen: fresh.gen }, kept: LISTS.reduce((n, l) => n + added[l].length + gone[l].length, 0), dropped, notes };
}
