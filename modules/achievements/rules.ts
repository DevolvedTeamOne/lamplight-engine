// Counting, and who has earned what. No drawing, so it runs under node.
import type { Game } from '../../src/api';
import type { Achievement, State } from './types';

export const fresh = (): State => ({ v: 1, count: {}, kinds: {}, got: [] });
/** where they are kept beside the saves, so that a new game does not take them away */ export interface Shelf { read(): Record<string, number>; write(d: Record<string, number>): void }

export class Cabinet {
  S: State = fresh(); /** id to the time it was earned, in any game on this computer */ got: Record<string, number>;
  constructor(public list: Achievement[], private shelf: Shelf, private won: (a: Achievement) => void) { this.got = shelf.read(); }
  load(d: any) { this.S = { ...fresh(), ...(d ? JSON.parse(JSON.stringify(d)) : {}) }; let n = 0; for (const id of this.S.got) if (!this.got[id]) { this.got[id] = Date.now(); n++; } if (n) this.shelf.write(this.got); } // a save from another computer brings its own
  get events() { return [...new Set(this.list.flatMap((a) => a.on || []))]; }
  has(id: string) { return !!this.got[id]; }
  /** how far, and of how many */ progress(a: Achievement): [number, number] { const n = a.n || 1; return [this.has(a.id) ? n : Math.min(n, Math.floor(this.S.count[a.id] || 0)), n]; }
  event(name: string, e: any, g: Game) {
    for (const a of this.list) { if (this.has(a.id) || !(Array.isArray(a.on) ? a.on.includes(name) : a.on === name) || a.if && !a.if(e, g)) continue; if (a.each) { const k = a.each(e, g), L = (this.S.kinds[a.id] ||= []); if (k === null || k === undefined || k === '' || L.includes(String(k))) continue; L.push(String(k)); this.S.count[a.id] = L.length; } else this.S.count[a.id] = (this.S.count[a.id] || 0) + 1; this.look(a); }
  }
  /** Once a second: numbers of the game that have to reach something. */
  update(g: Game) { for (const a of this.list) if (a.value && !this.has(a.id)) { this.S.count[a.id] = Math.max(this.S.count[a.id] || 0, a.value(g) || 0); this.look(a); } }
  private look(a: Achievement) { if ((this.S.count[a.id] || 0) >= (a.n || 1)) this.give(a.id); }
  /** Earns one directly, for something that no event tells. Says whether it was new. */
  give(id: string): boolean { const a = this.list.find((q) => q.id === id); if (!a) throw new Error('No achievement called ' + id); if (!this.S.got.includes(id)) this.S.got.push(id); if (this.got[id]) return false; this.got[id] = Date.now(); delete this.S.kinds[id]; this.shelf.write(this.got); this.won(a); return true; }
  /** Forgets them all, here and in the running game. */
  reset() { this.S = fresh(); this.got = {}; this.shelf.write(this.got); }
}

/** Reads the list and says what is wrong with it. */
export function check(list: Achievement[], names: { event?(n: string): boolean; icon?(n: string): boolean } = {}): string[] {
  const bad: string[] = [], ids = list.map((a) => a.id), titles = list.map((a) => a.name);
  list.forEach((a, k) => { const no = (ok: unknown, m: string) => { if (!ok) bad.push(a.id + ': ' + m); }; no(ids.indexOf(a.id) === k, 'two with this id'); no(titles.indexOf(a.name) === k, 'two with this name'); no(!(a.on && a.value), 'has both on and value'); no(!(a.each || a.if) || a.on, 'each and if only work with on'); no(!a.each || (a.n || 1) > 1, 'each needs an n above one'); no(!a.value || a.n, 'value needs an n'); no(a.n === undefined || a.n > 0 && Number.isInteger(a.n), 'n is a whole number'); no(a.text.length <= 90 && a.name.length <= 28, 'too long for its card'); if (names.icon) no(names.icon(a.icon), `no icon ${a.icon}`); for (const e of [a.on || []].flat()) if (names.event) no(names.event(e), `nothing sends ${e}`); });
  return bad;
}
