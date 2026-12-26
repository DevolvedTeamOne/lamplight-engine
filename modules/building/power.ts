// Electricity: things joined by wires. No drawing and no engine, runs under node.
export interface Node { id: number; /** what it makes right now, 0 when it is off or out of fuel */ gives: number; /** what it wants right now */ takes: number; /** a battery: what is in it and what fits */ charge: number; keeps: number; /** a switch that is off lets nothing through */ open?: boolean }
export interface Grid { ids: number[]; gives: number; takes: number; fed: number; /** left over, or missing when below 0 */ rest: number }

/** Who gets current. Batteries charge and drain by dt hours. What is there goes to the first in the list, so an overload leaves the last ones dark and the rest running. */
export function solve(nodes: Node[], wires: [number, number][], dt: number): { on: Set<number>; grids: Grid[] } {
  const by = new Map(nodes.map((n) => [n.id, n])), next = new Map<number, number[]>(), on = new Set<number>(), grids: Grid[] = [], seen = new Set<number>();
  for (const [a, b] of wires) if (by.has(a) && by.has(b)) { (next.get(a) || next.set(a, []).get(a)!).push(b); (next.get(b) || next.set(b, []).get(b)!).push(a); }
  for (const s of nodes) {
    if (seen.has(s.id) || s.open) continue; const ids: number[] = [], todo = [s.id]; seen.add(s.id);
    while (todo.length) { const i = todo.pop()!; ids.push(i); for (const j of next.get(i) || []) if (!seen.has(j) && !by.get(j)!.open) { seen.add(j); todo.push(j); } }
    ids.sort((a, b) => a - b); const all = ids.map((i) => by.get(i)!), gives = all.reduce((n, q) => n + q.gives, 0), takes = all.reduce((n, q) => n + q.takes, 0), cells = all.filter((q) => q.keeps > 0);
    const store = cells.reduce((n, q) => n + q.charge, 0), can = gives + (store > 0.001 ? 1e9 : 0); let fed = 0;
    for (const q of all) if (q.takes > 0 && fed + q.takes <= can + 1e-6) { fed += q.takes; on.add(q.id); }
    for (const q of all) if (q.gives > 0 || (q.keeps > 0 && q.charge > 0.001) || (!q.takes && can > 0)) on.add(q.id);
    let flow = (gives - fed) * dt; for (const q of cells) { const d = Math.max(-q.charge, Math.min(q.keeps - q.charge, flow)); q.charge += d; flow -= d; }
    grids.push({ ids, gives, takes, fed, rest: gives - takes });
  }
  return { on, grids };
}

/** the wires that stay when a thing is gone */
export const unwired = (wires: [number, number][], id: number) => wires.filter(([a, b]) => a !== id && b !== id);
/** adds a wire, or takes it away when it is there */
export function wire(wires: [number, number][], a: number, b: number): boolean {
  if (a === b) return false; const i = wires.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a)); if (i >= 0) { wires.splice(i, 1); return false; } wires.push([a, b]); return true;
}
