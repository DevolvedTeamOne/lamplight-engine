// The rules of the sample: a state and an action give a new state and what happened on the way. Nothing in here draws, waits or makes a sound,
// so the same function works out the preview, the real move, what the others will do, and the tests.
import type { Tile } from '../../modules/tactics/index';

export const W = 8, H = 7, STEPS = 3, SHOVE = 2;
export interface Piece extends Tile { id: string; hp: number; foe: boolean }
export interface State { all: Piece[]; steps: number; shoved: boolean; over: '' | 'won' | 'lost' }
export type Action = { t: 'walk'; to: Tile } | { t: 'shove'; who: string } | { t: 'end' };
export type Event = { t: 'walk' | 'slide' | 'fall'; who: string; path: Tile[] } | { t: 'hit'; who: string; by: string; n: number } | { t: 'gone'; who: string };
/** pillars nobody gets through */ export const STONES: Tile[] = [{ x: 3, y: 1 }, { x: 5, y: 4 }];

export const first = (): State => ({ all: [{ id: 'you', x: 1, y: 3, hp: 5, foe: false }, { id: 'red', x: 6, y: 1, hp: 2, foe: true }, { id: 'tan', x: 6, y: 3, hp: 2, foe: true }, { id: 'blue', x: 4, y: 5, hp: 2, foe: true }], steps: STEPS, shoved: false, over: '' });
export const you = (s: State) => s.all[0];
export const alive = (s: State) => s.all.filter((p) => p.hp > 0);
export const on = (s: State, t: Tile) => alive(s).find((p) => p.x === t.x && p.y === t.y);
export const inside = (t: Tile) => t.x >= 0 && t.y >= 0 && t.x < W && t.y < H;
const free = (s: State, t: Tile) => inside(t) && !on(s, t) && !STONES.some((q) => q.x === t.x && q.y === t.y), far = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** every tile that can be walked to, with the way there. The start is not in it */
export function reach(s: State, p: Piece, steps: number): Tile[][] {
  const seen = new Set([p.x + ',' + p.y]), out: Tile[][] = []; let edge: Tile[][] = [[{ x: p.x, y: p.y }]];
  for (let i = 0; i < steps; i++) { const next: Tile[][] = []; for (const way of edge) for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const e = way[way.length - 1], t = { x: e.x + dx, y: e.y + dy }, k = t.x + ',' + t.y; if (seen.has(k) || !free(s, t)) continue; seen.add(k); next.push([...way, t]); } out.push(...next); edge = next; } return out;
}
/** who can be shoved right now */
export const targets = (s: State) => (s.over || s.shoved ? [] : alive(s).filter((p) => p.foe && far(p, you(s)) === 1));

/** Never changes the state it is given. Throws when the rules do not allow the action. */
export function act(was: State, a: Action): { state: State; events: Event[] } {
  const s: State = JSON.parse(JSON.stringify(was)), events: Event[] = [], me = you(s); if (s.over) throw Error('it is over');
  const hurt = (p: Piece, by: string, n: number) => { p.hp = Math.max(0, p.hp - n); events.push({ t: 'hit', who: p.id, by, n }); if (!p.hp) events.push({ t: 'gone', who: p.id }); };
  if (a.t === 'walk') { const way = reach(s, me, s.steps).find((w) => w[w.length - 1].x === a.to.x && w[w.length - 1].y === a.to.y); if (!way) throw Error('out of reach'); s.steps -= way.length - 1; Object.assign(me, way[way.length - 1]); events.push({ t: 'walk', who: 'you', path: way }); }
  else if (a.t === 'shove') {
    const p = targets(s).find((q) => q.id === a.who); if (!p) throw Error('nobody there'); s.shoved = true; const dx = p.x - me.x, dy = p.y - me.y, path = [{ x: p.x, y: p.y }]; let into: Piece | undefined, crash = false, off = false;
    for (let i = 0; i < SHOVE; i++) { const t = { x: p.x + dx, y: p.y + dy }; if (!inside(t)) { path.push(t); off = true; break; } if (!free(s, t)) { crash = true; into = on(s, t); break; } p.x = t.x; p.y = t.y; path.push(t); }
    if (off) { p.hp = 0; events.push({ t: 'fall', who: p.id, path }, { t: 'gone', who: p.id }); } else { if (path.length > 1) events.push({ t: 'slide', who: p.id, path }); if (crash) { hurt(p, 'you', 1); if (into) hurt(into, p.id, 1); } }
  } else {
    for (const p of alive(s).filter((q) => q.foe)) { if (!me.hp) break;
      if (far(p, me) > 1) { const way = reach(s, p, 2).sort((v, w) => far(v[v.length - 1], me) - far(w[w.length - 1], me) || v.length - w.length)[0]; if (way && far(way[way.length - 1], me) < far(p, me)) { Object.assign(p, way[way.length - 1]); events.push({ t: 'walk', who: p.id, path: way }); } }
      if (far(p, me) === 1) hurt(me, p.id, 1); }
    s.steps = STEPS; s.shoved = false;
  }
  s.over = !me.hp ? 'lost' : s.all.some((p) => p.foe && p.hp > 0) ? '' : 'won'; return { state: s, events };
}
