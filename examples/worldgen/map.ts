// The country to walk through: a recipe from the address of the page, such as #kind=desert&seed=7&cells=32, and what is worth a visit in it.
import { rooms } from '../../modules/editor/rooms';
import { townMap, type TownMap } from '../../modules/towns/index';
import { length } from '../../modules/towns/geo';
import { KINDS, plot, recipe, worldMap, type Kind, type Plot, type Recipe } from '../../modules/worldgen/index';

const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.hash.slice(1)), num = (k: string, d: number) => (q.has(k) && Number.isFinite(+q.get(k)!) ? +q.get(k)! : d);
export const DRIVE = { models: ['wagon', 'pickup', 'muscle'], share: 0.14 };
export const wanted = (kind: Kind, seed: number, cells = 32): Recipe => recipe({ kind, seed, cells, drive: DRIVE });
/** true while the page shows how the same towns were laid out before there was a lie of the land */ export const OLD = q.get('old') === '1';
/** where to stand after a change of page, or null for the usual start */ export const AT: [number, number] | null = q.has('x') ? [num('x', 0), num('y', 0)] : null;
export const R = wanted((q.get('kind') as Kind) in KINDS ? (q.get('kind') as Kind) : 'temperate', Math.max(1, Math.round(num('seed', 5))), num('cells', 32));

/** The same towns on the same squares, as townMap() lays them out by itself: one country without a sea, roads that wave from town to town. */
export function before(p: Plot): TownMap { const r = p.recipe, land = { temperate: 'green', desert: 'desert', jungle: 'jungle', snow: 'snow', islands: 'jungle', mixed: 'green' }[r.kind]; return townMap({ seed: r.seed, cells: r.cells, land, region: r.region, country: { name: 'Open country', region: r.region }, drive: DRIVE, towns: p.towns, places: p.places.filter((q) => q.ground === 'farm' || q.ground === 'camp'), start: 'square', home: 'home' }, { inside: rooms() }); }

const world = OLD ? null : worldMap(R, { inside: rooms() });
export const plan = world?.plot || plot(R), map: TownMap = world || before(plan), land = map.land;

/** a place to jump to: name, x, y, and the level if it is not the street */
export interface Stop { id: string; name: string; x: number; y: number; lv?: number }
export function stops(p: Plot, m: TownMap): Stop[] {
  const out: Stop[] = [], g = p.ground, n = g.n, C = (p.recipe.cells * 64) / n, put = (id: string, name: string, x: number, y: number, lv?: number) => out.push({ id, name, x, y, ...(lv ? { lv } : {}) }), site = (id: string) => m.doc.sites.find((s) => s.id === id), pick = (score: (k: number) => number) => { let b = -1, s = 0; for (let k = 0; k < n * n; k++) { const i = k % n, j = (k / n) | 0; if (i < 6 || j < 6 || i > n - 7 || j > n - 7) continue; const v = score(k); if (v > s) { s = v; b = k; } } return b < 0 ? null : [((b % n) + 0.5) * C, (((b / n) | 0) + 0.5) * C]; }, look = (k: number) => p.looks[p.clime[k]];
  if (!OLD) {
    const light = site('lighthouse'); if (light) { const t = m.doc.props.find((o) => o.k === 'lighthouse')!; put('lighthouse', 'Lighthouse', t.x + 2.4, t.y + 5.4); }
    const open = (k: number) => [-6, 6, -6 * n, 6 * n].some((d) => g.water[k + d] === 1), far = (k: number) => Math.min(1, Math.min(...p.towns.map((t) => Math.hypot(t.x - (k % n) * C, t.y - ((k / n) | 0) * C) - t.r)) / 200), shore = pick((k) => (/beach/.test(look(k)) && g.sea[k] > -9 && g.sea[k] < 0 && open(k) ? 1 + far(k) + ((k * 7919) % 97) / 200 : 0)); if (shore) put('beach', 'Beach', shore[0], shore[1]);
    const b = p.ways.flatMap((w) => w.bridges.map((z) => ({ z, w: w.look }))).sort((a, c) => length(c.z) * (c.w === 'track' ? 0.5 : 1) - length(a.z) * (a.w === 'track' ? 0.5 : 1))[0]; if (b) { const [[x, y], [u, v]] = b.z, l = Math.hypot(u - x, v - y) || 1; put('bridge', 'Bridge', (x + u) / 2 + ((v - y) / l) * 2.6, (y + v) / 2 - ((u - x) / l) * 2.6); };
    const crag = pick((k) => (/crag/.test(look(k)) ? 1 + g.high[k] / 400 : 0)); if (crag) { let b = 0, at = crag; for (let j = -4; j < 5; j++) for (let i = -4; i < 5; i++) { const ci = (crag[0] >> 6) + i, cj = (crag[1] >> 6) + j; if (ci < 1 || cj < 1 || ci > p.recipe.cells - 2 || cj > p.recipe.cells - 2) continue; const all = m.land.genCell(ci, cj).props.filter((q) => /^(crag|snow)(rock|spire)$/.test(q.k)); for (const q of all) { const c = all.filter((o) => Math.hypot(o.x - q.x - 3, o.y - q.y + 3) < 12).length + (/spire/.test(q.k) ? 2 : 0); if (c > b) { b = c; at = [ci * 64 + q.x + 5, cj * 64 + q.y + 5]; } } } put('crag', 'High crags', at[0], at[1]); } const wood = pick((k) => (/woods|jungle|pines|oasis/.test(look(k)) && g.water[k] === 0 ? 1 + far(k) + ((k * 104729) % 101) / 120 : 0)); if (wood) {
      // where the trees stand closest, a step away from their trunks
      let most = 0, at = wood; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) { const ci = (wood[0] >> 6) + i, cj = (wood[1] >> 6) + j; if (ci < 1 || cj < 1 || ci > p.recipe.cells - 2 || cj > p.recipe.cells - 2) continue; const all = m.land.genCell(ci, cj).trees.filter((q) => q.k !== 'bush' && q.k !== 'berry'); for (let y = 12; y < 64; y += 10) for (let x = 12; x < 64; x += 10) { const near = all.filter((q) => Math.hypot(q.x - x, q.y - y) < 13), c = near.length; if (c > most && !near.some((q) => Math.hypot(q.x - x, q.y - y) < 1.6)) { most = c; at = [ci * 64 + x, cj * 64 + y]; } } }
      put('wood', p.recipe.kind === 'jungle' || p.recipe.kind === 'islands' ? 'Jungle' : 'Woods', at[0], at[1]);
    }
    for (const [id, name] of [['stones', 'Standing stones'], ['ruin', 'Old abbey'], ['oasis', 'Oasis']]) { const s = site(id); if (s) put(id, name, s.x + s.w / 2, s.y + s.h / 2 + (id === 'ruin' ? 2 : 6)); }
    for (const s of m.doc.spots) if (/^cave\.cave1$/.test(s.tag)) { const w = p.places.find((c) => c.id === 'cave1')!; put('mouth', 'Mouth of a cave', w.x + 1, w.y + 4); put('cave', 'Inside the cave', s.x, s.y, -1); }
  }
  const farm = site('farm1'); if (farm) put('farm', 'Farm', farm.x + farm.w / 2, farm.y + farm.h / 2); for (const t of p.towns) { const s = m.doc.sites.find((s) => s.town === t.id && s.ground) || m.doc.sites.find((s) => s.town === t.id); put(t.id, t.name, s ? s.at.x : t.x, s ? s.at.y : t.y); } return out;
}
export const STOPS = stops(plan, map);
