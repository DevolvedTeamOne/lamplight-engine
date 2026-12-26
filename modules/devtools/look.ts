// What stands under the mouse in a running game, and its values as fields that can be changed.
import type { Game } from '../../src/api';
import { PROPS } from '../../src/props';
import { TEX } from '../../src/tex';
import { clear, el, nice } from '../../src/kit';

export type Kind = 'player' | 'foe' | 'person' | 'animal' | 'vehicle' | 'thing' | 'drop' | 'building' | 'ground';
export interface Found { kind: Kind; it: any; name: string; /** half its size, and its height, for the box around it */ hw: number; hd: number; h: number }
/** how far a point moves along x and y while the line of sight rises one metre */ const RISE = Math.SQRT2 * 0.8660254;
export const EDGES = ['open', 'wall', 'window', 'broken window', 'door', 'open door', 'fence', 'wire fence', 'boarded window', 'railing', 'hedge', 'garage door', 'arch', 'high wall', 'gate'];

/** from the world to CSS pixels, and back to the ground of the level the player is on */
export const at = (g: any, x: number, y: number, z = 0): [number, number] => { const k = g.gfx.S / (devicePixelRatio || 1), q = g.gfx.toScreen(x, y, z, { org: { x: g.world.wx, y: g.world.wy }, ht: g.ht }); return [q[0] * k, q[1] * k]; };
export const ground = (g: any, sx: number, sy: number): [number, number] => { const k = g.gfx.S / (devicePixelRatio || 1), q = g.gfx.toWorld(sx / k, sy / k, 0, { org: { x: g.world.wx, y: g.world.wy }, ht: g.ht }); return [q[0], q[1]]; };

export const nameOf = (kind: Kind, o: any): string => (kind === 'player' ? 'The player' : kind === 'foe' ? o.name || nice([o.rank === 'common' ? '' : o.rank, ...(o.affix || []), 'foe'].join(' ')) : kind === 'person' ? o.name || nice(o.pid) : kind === 'animal' ? nice(o.kind) : kind === 'vehicle' ? o.name || nice(o.model) : kind === 'thing' ? nice(o.k) : kind === 'drop' ? 'Dropped ' + (o.k === 'weapon' ? o.w.base : o.k) : kind === 'building' ? o.name || nice(o.type) : 'The ground');
const sizeOf = (kind: Kind, o: any): [number, number, number] => {
  if (kind === 'building') return [o.w / 2, o.h / 2, o.H]; if (kind === 'vehicle') return [1.6, 1.6, 1.4]; if (kind === 'animal') return [0.5, 0.5, 0.9]; if (kind === 'drop') return [0.4, 0.4, 0.3]; if (kind === 'ground') return [0.5, 0.5, 0];
  if (kind === 'thing') { const D: any = PROPS[o.k], s = o.s || 1; let w = 0.25, d = 0.25, h = 0.4; for (const b of D?.b || []) { w = Math.max(w, Math.abs(b[0]) + b[3] / 2); d = Math.max(d, Math.abs(b[1]) + b[4] / 2); h = Math.max(h, b[2] + b[5]); } if (!D?.b.length) { w = 0.95; d = 2.2; h = 1.4; } w = Math.min(w, 3) * s; d = Math.min(d, 3) * s; return (o.rot || 0) & 1 ? [d, w, h * s] : [w, d, h * s]; }
  return [0.4, 0.4, 1.8];
};
export const found = (kind: Kind, it: any): Found => { const [hw, hd, h] = sizeOf(kind, it); return { kind, it, name: nameOf(kind, it), hw, hd, h }; };
/** the middle of what was found */ export const middle = (f: Found) => (f.kind === 'building' ? { x: f.it.x + f.hw, y: f.it.y + f.hd } : { x: f.it.x, y: f.it.y });
/** Everybody and everything on this level that can be looked at. */
export function* around(g: any): Generator<[Kind, any]> {
  yield ['player', g.player]; for (const o of g.people) if (!o.hidden) yield ['person', o]; for (const o of g.foes) if (!o.dead) yield ['foe', o]; for (const o of g.animals) if (!o.hidden) yield ['animal', o]; for (const o of g.bodies) yield [o.pid ? 'person' : 'foe', o]; for (const o of g.drops) yield ['drop', o];
  if (!g.world.level) for (const o of g.veh?.fleet?.() || []) yield ['vehicle', o]; for (const o of g.world.props) yield ['thing', o];
}
export function pick(G: Game, sx: number, sy: number): Found {
  const g = G as any, [gx, gy] = ground(g, sx, sy); let best: Found | null = null, bz = -1;
  const hit = (x: number, y: number, a: number, b: number, h: number) => { const top = Math.min(h, (x + a - gx) / RISE, (y + b - gy) / RISE); return top >= Math.max(0, (x - a - gx) / RISE, (y - b - gy) / RISE) ? top : -1; };
  for (const [kind, o] of around(g)) { if (Math.abs(o.x - gx) > 12 || Math.abs(o.y - gy) > 12) continue; const f = found(kind, o), z = hit(o.x, o.y, f.hw, f.hd, f.h) + (kind === 'thing' ? 0 : 0.3); if (z >= (kind === 'thing' ? 0 : 0.3) && z > bz) { bz = z; best = f; } }
  if (!g.world.level) for (const b of g.world.buildings.values()) { const open = g.cuts.some((c: any) => c.id === b.id && c.k > 0.5), z = hit(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, open ? 0.01 : b.H); if (z >= 0 && z > bz) { bz = z; best = found('building', b); } }
  return best || tile(g, gx, gy);
}
export function tile(g: any, x: number, y: number): Found { const w = g.world, X = Math.floor(x), Y = Math.floor(y); return found('ground', { x: X + 0.5, y: Y + 0.5, surface: TEX[w.material(x, y)], indoors: w.indoor(x, y), 'north side': EDGES[w.edge(X, Y, 'n')], 'west side': EDGES[w.edge(X, Y, 'w')], district: w.land.districtAt(x, y)?.name || 'none', cell: Math.floor(x / 64) + ', ' + Math.floor(y / 64) }); }

// ---------- values ----------
/** Refreshes the fields on screen; each entry is one field and goes when its field has gone. */
export type Live = Set<() => boolean>;
const show = (v: any): string => (v === null ? 'none' : v === undefined ? '' : typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : typeof v === 'object' ? (Array.isArray(v) || ArrayBuffer.isView(v) ? `${(v as any).length} entries` : v instanceof Map || v instanceof Set ? `${v.size} entries` : '{ ' + Object.keys(v).slice(0, 4).join(', ') + (Object.keys(v).length > 4 ? ', ...' : '') + ' }') : String(v));
/** The values of an object, one row each. Numbers, words and yes or no can be changed; the rest opens. */
export function values(o: any, live: Live, after: () => void = () => { }, find = ''): HTMLElement {
  const box = el('div.vals'), keys = (o instanceof Map ? [...o.keys()] : Object.keys(o)).filter((k: any) => typeof o[k] !== 'function' && !String(k).startsWith('_') && (!find || String(k).toLowerCase().includes(find.toLowerCase()))), get = (k: any) => (o instanceof Map ? o.get(k) : o[k]), rank = (v: any) => (v !== null && typeof v === 'object' ? 1 : 0); keys.sort((a: any, b: any) => rank(get(a)) - rank(get(b)));
  for (const k of keys.slice(0, 80)) {
    const v = get(k), t = typeof v, set = (n: any) => { if (o instanceof Map) o.set(k, n); else o[k] = n; after(); };
    if (t === 'number' || t === 'string') { const i = el('input', { value: show(v), title: String(k), ...(t === 'number' ? { inputMode: 'decimal' } : {}), onchange: () => { if (t === 'string') set(i.value); else if (i.value.trim() && Number.isFinite(+i.value)) set(+i.value); else i.value = show(get(k)); } }); box.append(el('label', {}, el('span', {}, String(k)), i)); live.add(() => { if (!i.isConnected) return false; if (document.activeElement !== i) { const n = show(get(k)); if (i.value !== n) i.value = n; } return true; }); }
    else if (t === 'boolean') { const i = el('input', { type: 'checkbox', checked: v, onchange: () => set(i.checked) }); box.append(el('label', {}, el('span', {}, String(k)), i)); live.add(() => { if (!i.isConnected) return false; i.checked = !!get(k); return true; }); }
    else if (v !== null && t === 'object' && !ArrayBuffer.isView(v) && !(v instanceof Set)) { const inner = el('div.in'), s = el('i', {}, show(v)), d = el('details', { ontoggle: () => { if (d.open) clear(inner, values(get(k), live, after)); else clear(inner); } }, el('summary', {}, el('span', {}, String(k)), s), inner); box.append(d); live.add(() => { if (!d.isConnected) return false; const n = show(get(k)); if (s.textContent !== n) s.textContent = n; return true; }); }
    else { const s = el('i', {}, show(v)); box.append(el('div.flat', {}, el('span', {}, String(k)), s)); live.add(() => { if (!s.isConnected) return false; const n = show(get(k)); if (s.textContent !== n) s.textContent = n; return true; }); }
  }
  if (!keys.length) box.append(el('p', {}, find ? 'Nothing by that name.' : 'Empty.')); if (keys.length > 80) box.append(el('p', {}, `and ${keys.length - 80} more`)); return box;
}
