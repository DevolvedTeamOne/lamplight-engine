// How far each lamp shines in every direction is worked out on the processor, one row of numbers per lamp, and that is the most expensive part of a lamp.
// This keeps the rows: a lamp that hangs still has its row worked out once, however the player walks past it, and again only when a wall or a door has changed.
export interface Lit { /** the name of a lamp that stays where it is */ key?: string; /** the same for a light that stays put but is no lamp: a fire, a wreck */ still?: string; r: number }
export class Rows {
  private of = new Map<string, { row: number; ver: number; t: number }>(); private who: string[]; private t = 0;
  /** n rows in all. After a wall has changed, at most `again` of the old ones are worked out anew in one frame, the nearest first; the rest follow in the next frames. */
  constructor(private n: number, private again = 12) { this.who = new Array(n).fill(''); }
  /** Gives every light in L a row, L being at most n long and sorted by distance. work(i, row) is called for every row that has to be filled. */
  give(L: Lit[], ver: number, work: (i: number, row: number) => void): number[] {
    const t = ++this.t, out: number[] = new Array(L.length).fill(-1), taken = new Uint8Array(this.n), name = (l: Lit) => { const k = l.key || l.still; return k ? k + '|' + l.r : ''; }; let left = this.again, need = 0;
    for (let i = 0; i < L.length; i++) { const k = name(L[i]), e = k ? this.of.get(k) : undefined; if (!e) { need++; continue; } out[i] = e.row; taken[e.row] = 1; if (e.t !== t && e.ver !== ver && left > 0) { left--; e.ver = ver; work(i, e.row); } e.t = t; } if (!need) return out;
    // free rows: the ones nobody has, then the ones that have not been looked at for longest
    const free: number[] = []; for (let r = 0; r < this.n; r++) if (!taken[r]) free.push(r); const age = (r: number) => (this.who[r] ? this.of.get(this.who[r])!.t : 0); free.sort((a, b) => age(a) - age(b) || a - b); let f = 0;
    for (let i = 0; i < L.length; i++) { if (out[i] >= 0) continue; const k = name(L[i]), e = k ? this.of.get(k) : undefined; if (e && e.t === t) { out[i] = e.row; continue; } const r = free[f++]; if (this.who[r]) this.of.delete(this.who[r]); this.who[r] = k; if (k) this.of.set(k, { row: r, ver, t }); out[i] = r; work(i, r); }
    return out;
  }
  /** another world: nothing that was known still holds */
  clear() { this.of.clear(); this.who.fill(''); }
}
