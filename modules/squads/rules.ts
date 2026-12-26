// How a squad decides, as plain rules. Knows nothing of the running game, so the tests use it in node.
import { TAU, angDiff, clamp, hash, hyp } from '../../src/util';
import type { Content, P2, Plan, Role, Slip } from './types';

/** a number from the letters of an id */ export const code = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; };
/** the same camp on the same visit is always the same squad, and the next visit another one */
export const seedOf = (id: string, visit: number) => Math.floor(hash(code(id), visit, 41) * 1e9);
function pick<K extends string>(list: [K, number][], k: number): K { let s = 0; for (const e of list) s += Math.max(0, e[1]); let v = k * s; for (const e of list) if (e[1] > 0 && (v -= e[1]) <= 0) return e[0]; return list[0][0]; }

/** who they are this time: a trait for each, the one who leads, the plan, how far the posts move on, and which way patrols walk */
export function deal(C: Content, seed: number, who: { boss?: boolean; nerve?: number }[], want?: Plan) {
  const T = Object.entries(C.traits).map(([k, t]) => [k, t.w] as [string, number]), traits = who.map((_, i) => pick(T, hash(seed, i, 1)));
  const worth = (i: number) => (who[i].boss ? 9 : 0) + (who[i].nerve ?? 0.5) + C.traits[traits[i]].nerve + hash(seed, i, 2) * 0.8; let lead = 0; for (let i = 1; i < who.length; i++) if (worth(i) > worth(lead)) lead = i;
  const small = who.length < 3, plans = (Object.entries(C.plans) as [Plan, number][]).map(([k, w]) => [k, small && (k === 'pincer' || k === 'bait') ? 0 : w] as [Plan, number]);
  return { traits, lead, plan: want || pick(plans, hash(seed, 77, 3)), shift: 1 + Math.floor(hash(seed, 5, 4) * Math.max(1, who.length - 1)), turn: hash(seed, 6, 5) > 0.5 };
}
/** The squad of one visit. Two visits in a row never have the same plan, and with three or more people not the same leader either */
export function visited(C: Content, id: string, visit: number, who: { boss?: boolean; nerve?: number }[], want?: Plan) {
  let d = deal(C, seedOf(id, 1), who, want), seed = seedOf(id, 1); for (let v = 2; v <= ((visit - 1) % 200) + 1; v++) { const last = d; for (let k = 0; k < 12; k++) { seed = seedOf(id, v + k * 1000); d = deal(C, seed, who, want); if ((want || d.plan !== last.plan) && (who.length < 3 || who.some((o) => o.boss) || d.lead !== last.lead)) break; } } return { ...d, seed };
}
/** Which side each of them takes. At most half of them go around, and at least one stays. `push` is how gladly somebody goes, `gun` whether they can hold the player down from afar */
export function roles(plan: Plan, L: { lead: boolean; push: number; gun: boolean; a: number }[], from: number): Role[] {
  const n = L.length, out: Role[] = L.map((o) => (o.lead ? 'lead' : o.gun ? 'pin' : 'hold')); if (n < 2 || plan === 'hold') return out;
  const most = Math.floor(n / 2), many = Math.min(most, plan === 'pin' ? 1 : plan === 'rush' ? most : 2), order = L.map((_, i) => i).filter((i) => !L[i].lead || n < 3).sort((i, j) => L[j].push + (L[j].gun ? 0 : 0.35) - (L[i].push + (L[i].gun ? 0 : 0.35)));
  // the last gun stays: without somebody shooting, going around helps nobody
  const go: number[] = []; for (const i of order) if (go.length < many && !(L[i].gun && !L.some((o, j) => j !== i && o.gun && !go.includes(j)))) go.push(i);
  if (go.length === 1) out[go[0]] = angDiff(from, L[go[0]].a) >= 0 ? 'left' : 'right'; else { go.sort((i, j) => angDiff(from, L[j].a) - angDiff(from, L[i].a)); go.forEach((i, k) => { out[i] = k < go.length / 2 ? 'left' : 'right'; }); }
  return out;
}
/** places to try for somebody who goes around: 60 to 130 degrees from the others, seen from the player */
export const arcs = (from: number, side: number, far: number, k: number) => Array.from({ length: 10 }, (_, i) => ({ a: from + side * (1.2 + ((i % 5) / 4) * 1.05 + (k - 0.5) * 0.12), r: clamp(far * (i < 5 ? 0.62 : 0.85), 5.6, 13) }));
/** The next step on the way around: straight there when that keeps 5 m from the player, or on along the circle */
export function around(at: P2, mid: P2, goal: P2, side: number, keep = 5): P2 & { last: boolean } {
  const dx = goal.x - at.x, dy = goal.y - at.y, l = dx * dx + dy * dy || 1, t = clamp(((mid.x - at.x) * dx + (mid.y - at.y) * dy) / l), near = hyp(at.x + dx * t - mid.x, at.y + dy * t - mid.y); if (near > keep || t <= 0 || t >= 1) return { x: goal.x, y: goal.y, last: true };
  const a = Math.atan2(at.y - mid.y, at.x - mid.x), b = Math.atan2(goal.y - mid.y, goal.x - mid.x), left = ((side * angDiff(a, b)) + TAU) % TAU, k = a + side * Math.min(0.7, left), r = Math.max(keep + 3, (hyp(at.x - mid.x, at.y - mid.y) + hyp(goal.x - mid.x, goal.y - mid.y)) / 2); return { x: mid.x + Math.cos(k) * r, y: mid.y + Math.sin(k) * r, last: false };
}
/** Left and right as the player sees it on the screen, so a warning can be used. Null when somebody goes more or less behind or in front of them */
export function screenSide(mid: P2, goal: P2): 'left' | 'right' | null { const s = (goal.x - mid.x - (goal.y - mid.y)) * Math.SQRT1_2, d = hyp(goal.x - mid.x, goal.y - mid.y) || 1; return s / d < -0.35 ? 'left' : s / d > 0.35 ? 'right' : null; }

/** what each thing does to the courage of a squad */
export const MORALE = { death: -0.18, leader: -0.35, wounded: -0.08, gaveUp: -0.06, hit: -0.03, behind: -0.06, near: -0.02, fire: -0.08, beast: -0.1, struck: 0.05, saved: 0.12, second: 0.012 };
export const LOW = 0.4, NONE = 0.12;
export const morale = (m: number, what: keyof typeof MORALE, k = 1) => clamp(m + MORALE[what] * k);
/** what a morale means. Whoever fell back stays back until there is some to spare */
export const mind = (m: number, phase: string): 'broken' | 'back' | 'fight' => (phase === 'broken' || m < NONE ? 'broken' : m < LOW + (phase === 'back' ? 0.12 : 0) ? 'back' : 'fight');
export const startMorale = (C: Content, traits: string[], lead: number) => clamp(0.8 + traits.reduce((s, t) => s + C.traits[t].nerve, 0) / Math.max(1, traits.length) * 0.4 + C.traits[traits[lead]].nerve * 0.15, 0.55, 1);

/** Who may shoot now: at most `most`. With `change` whoever has shot longest makes room for the next in line */
export function turns<T>(now: T[], ready: T[], most: number, change: boolean): T[] { const keep = now.filter((o) => ready.includes(o)); if (change && ready.length > keep.length && keep.length >= most) keep.shift(); const from = keep.length ? ready.indexOf(keep[keep.length - 1]) + 1 : 0; for (let i = 0; i < ready.length && keep.length < most; i++) { const o = ready[(from + i) % ready.length]; if (!keep.includes(o)) keep.push(o); } return keep; }

/** places to look, best first and not two in one spot */
export function places(list: (P2 & { s: number })[], most = 6, apart = 3.5): P2[] { const out: P2[] = []; for (const p of [...list].sort((a, b) => b.s - a.s)) if (out.length < most && out.every((q) => hyp(p.x - q.x, p.y - q.y) >= apart)) out.push({ x: p.x, y: p.y }); return out; }
/** gives each free searcher the nearest place nobody has, the nearest pair first. Taken places leave the list */
export function share(areas: P2[], who: P2[]): (P2 | null)[] {
  const out: (P2 | null)[] = who.map(() => null); for (;;) { let b = 1e9, bi = -1, bj = -1; for (let i = 0; i < who.length; i++) if (!out[i]) for (let j = 0; j < areas.length; j++) { const d = hyp(who[i].x - areas[j].x, who[i].y - areas[j].y); if (d < b) { b = d; bi = i; bj = j; } } if (bi < 0) return out; out[bi] = areas.splice(bj, 1)[0]; }
}
/** who goes to look at a noise: one, or two for a loud one. The others stay where they are */
export const senders = (L: { d: number; ears: number }[], loud: boolean): number[] => L.map((o, i) => [i, o.d / Math.max(0.2, o.ears)] as const).sort((a, b) => a[1] - b[1]).slice(0, Math.min(loud ? 2 : 1, Math.max(1, L.length - 1))).map((e) => e[0]);
