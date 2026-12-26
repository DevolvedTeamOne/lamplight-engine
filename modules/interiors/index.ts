// Writes planned buildings into the cells of a map. Call it from genCell; nothing here runs while the game is played.
import type { Building, Cell } from '../../src/api';
import { CELL, LH } from '../../src/api';
import { newFloor } from '../../src/floors';
import { T } from '../../src/tex';
import { BOOK, Book, Plan, Spec, planBuilding } from './plan';
export { planBuilding, BOOK } from './plan';
export type { Book, Plan, Print, Room, Side, Spec, Unit } from './plan';
export { PROGRAMS, ROOMS } from './rooms';
export type { Program, RoomKind, Storey } from './rooms';

/** A planner that remembers the last buildings, because a cell is made more than once and a building can lie in several. */
export function interiors(book: Partial<Book> = {}, room = 300) {
  const B: Book = { rooms: { ...BOOK.rooms, ...book.rooms }, programs: { ...BOOK.programs, ...book.programs } }, had = new Map<number, Plan>();
  const api = {
    book: B,
    plan(s: Spec): Plan { let p = had.get(s.id); if (p && same(p.spec, s)) return p; p = planBuilding(s, B); had.set(s.id, p); if (had.size > room) had.delete(had.keys().next().value!); return p; },
    /** Puts the part of a building that lies in this cell into it: floors, walls, doors, windows, furniture and stairs. What was there before is replaced, except `building` itself, which is added when the cell does not list it yet. */
    draw(c: Cell, building: Building, s: Omit<Spec, 'id' | 'x' | 'y' | 'w' | 'h'>): Plan {
      const p = api.plan({ ...s, id: building.id, x: building.x, y: building.y, w: building.w, h: building.h }), ox = building.x - c.ci * CELL, oy = building.y - c.cj * CELL, { w, h } = building, inside = (x: number, y: number) => x >= 0 && y >= 0 && x < CELL && y < CELL; if (ox + w < 0 || oy + h < 0 || ox > CELL || oy > CELL) return p;
      let n = c.buildings.findIndex((q) => q.id === building.id); if (n < 0) { n = c.buildings.length; c.buildings.push(building); } building.H = Math.max(building.H, (p.to + 1) * LH); const deck = !!s.deck && p.stairs.some((q) => q.lv === p.to); if (deck) building.roof = 'none';
      const layer = (lv: number) => (lv ? ((c.floors ||= {})[lv] ||= newFloor()) : c), here = (q: { x: number; y: number }) => inside(ox + q.x, oy + q.y); c.props = c.props.filter((q) => !(q.x > ox && q.y > oy && q.x < ox + w && q.y < oy + h));
      for (let lv = p.from; lv <= p.to + (deck ? 1 : 0); lv++) { const g = p.grid.get(lv), top = lv > p.to; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!inside(ox + x, oy + y) || !top && !g![y * w + x]) continue; const L = layer(lv), i = (oy + y) * CELL + ox + x, K = top ? null : B.rooms[p.rooms[g![y * w + x] - 1].kind]; L.mat[i] = K ? T[K.floor] : T.tar; L.fl[i] = K ? 1 | ((K.tint || 0) << 1) : 0; L.bid[i] = n + 1; if (!top) { L.wn[i] = L.ww[i] = 0; } } }
      for (const e of p.edges) if (here(e)) { const L = layer(e.lv); (e.side === 'n' ? L.wn : L.ww)[(oy + e.y) * CELL + ox + e.x] = e.code; } for (const q of p.stairs) if (here(q)) (c.stairs ||= []).push({ ...q, x: ox + q.x, y: oy + q.y }); for (const q of p.props) if (here(q)) { const { lv, ...prop } = q; layer(lv).props.push({ ...prop, x: ox + q.x, y: oy + q.y }); }
      return p;
    },
  };
  return api;
}
const same = (a: Spec, b: Spec) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.use === b.use && a.facing === b.facing && a.door === b.door && a.storeys === b.storeys && a.cellars === b.cellars && a.deck === b.deck && a.gate === b.gate && a.back === b.back && a.seed === b.seed && a.print === b.print;
