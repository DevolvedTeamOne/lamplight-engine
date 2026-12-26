// The rules of hacking without a browser: the way into a network, charge, traces, and checkHacks for the content. No drawing and no engine.
import type { Rng } from '../../src/util';
import type { Act, Content, Device, DeviceState, KindDef, Net, NetState, State } from './types';

// ---------- what can be done with what ----------
const on = (_g: any, _d: Device, s: DeviceState) => !s.off, act = (id: string, label: string, about: string, cost: number, secs: number, trace: number, can?: Act['can']): Act => ({ id, label, about, cost, secs, trace, can });
const once = (id: string) => (_g: any, _d: Device, s: DeviceState) => !s.done?.includes(id);
export const LOOP = 25;
export const KINDS: Record<string, KindDef> = {
  camera: { name: 'Camera', icon: 'eye', acts: [act('loop', 'Show an old picture', 'It sees nothing for 25 seconds, and nobody notices.', 20, 1, 0.08, on), act('mark', 'Look through it', 'Marks everybody it can see.', 10, 0.6, 0.05, on), act('off', 'Switch off', 'It stays off. Somebody will come to look at it.', 15, 0.8, 0.2, on)] },
  lamp: { name: 'Light', icon: 'light', acts: [act('off', 'Switch off', 'You are harder to see in the dark.', 10, 0.5, 0.06, on), act('on', 'Switch on', 'Light again.', 5, 0.5, 0.03, (_g, _d, s) => !!s.off)] },
  door: { name: 'Door', icon: 'door', acts: [act('open', 'Open', 'It opens, and can be heard.', 20, 1.2, 0.1, (_g, _d, s) => !s.open), act('shut', 'Close', 'Nobody gets through until it opens again.', 15, 0.8, 0.1, (_g, _d, s) => !!s.open)] },
  speaker: { name: 'Speaker', icon: 'speaker', acts: [act('call', 'Make a noise', 'Whoever is near goes to have a look.', 15, 0.5, 0.08, on)] },
  bell: { name: 'Alarm', icon: 'bell', acts: [act('silence', 'Silence it', 'Nobody can ring it any more.', 35, 2, 0.2, once('silence'))] },
  power: { name: 'Fuse box', icon: 'bolt', acts: [act('cut', 'Cut the power', 'Everything goes dark: lights, cameras and all.', 60, 2.5, 0.35, once('cut'))] },
  terminal: { name: 'Terminal', icon: 'screen', acts: [act('copy', 'Copy what is on it', 'Somebody will want to read this.', 25, 3, 0.15, once('copy'))] },
};

// ---------- the way in ----------
/** A grid with hidden watchers. You walk from the left edge to the right one. Every place you have been to tells how many watchers are next to it. */
export interface Breach { w: number; h: number; watch: boolean[]; /** places the player knows: visited, or a watcher that was found */ seen: boolean[]; x: number; y: number; goal: number }
const SIZE: [number, number, number][] = [[5, 4, 3], [6, 5, 6], [7, 5, 9]], STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** What stumbling over a watcher adds to the trace. */
export const CAUGHT = 0.3;
export const watchersNear = (b: Breach, x = b.x, y = b.y) => STEPS.filter(([i, j]) => inside(b, x + i, y + j) && b.watch[(y + j) * b.w + x + i]).length;
const inside = (b: Breach, x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h;
/** is there a way without a watcher */
export function solvable(b: Breach): boolean { const seen = new Set([b.y * b.w + b.x]), L = [[b.x, b.y]]; for (const [x, y] of L) { if (x === b.w - 1 && y === b.goal) return true; for (const [i, j] of STEPS) { const n = (y + j) * b.w + x + i; if (inside(b, x + i, y + j) && !b.watch[n] && !seen.has(n)) { seen.add(n); L.push([x + i, y + j]); } } } return false; }
/** A new way in. There is always one that meets no watcher. */
export function breach(level: number, skill: number, R: Rng): Breach {
  const [w, h, n] = SIZE[Math.max(0, Math.min(2, level - 1))], b: Breach = { w, h, watch: [], seen: [], x: 0, y: Math.floor(R.f() * h), goal: Math.floor(R.f() * h) }, many = Math.max(1, n - Math.floor(skill));
  for (let t = 0; t < 200; t++) { b.watch = Array(w * h).fill(false); for (let k = 0; k < many;) { const i = Math.floor(R.f() * w * h), x = i % w, y = Math.floor(i / w); if (b.watch[i] || (x === b.x && y === b.y) || (x === w - 1 && y === b.goal)) { if (b.watch.filter((v) => !v).length <= 2) break; continue; } b.watch[i] = true; k++; } if (solvable(b)) break; if (t === 199) b.watch.fill(false); }
  b.seen = Array(w * h).fill(false); b.seen[b.y * w + b.x] = true; return b;
}
/** One step. 'in' when the player is through, 'caught' when a watcher sits there: they stay where they are, and it is marked. */
export function walk(b: Breach, dx: number, dy: number): 'wall' | 'step' | 'caught' | 'in' {
  const x = b.x + dx, y = b.y + dy, i = y * b.w + x; if (!inside(b, x, y)) return 'wall'; if (b.watch[i]) { if (b.seen[i]) return 'wall'; b.seen[i] = true; return 'caught'; }
  b.x = x; b.y = y; b.seen[i] = true; return x === b.w - 1 && y === b.goal ? 'in' : 'step';
}

// ---------- networks ----------
/** How long a network stays shut after a trace, in seconds, and how much of a trace is forgotten each second. */
export const SHUT = 60, FADE = 0.008;
export class Hacks {
  S: State = { charge: 100, nets: {}, devices: {} }; nets = new Map<string, Net>(); devices = new Map<string, Device>(); kinds: Record<string, KindDef>;
  constructor(public C: Content) { this.kinds = { ...KINDS, ...C.kinds }; for (const n of C.nets) this.nets.set(n.id, n); for (const d of C.devices) this.devices.set(d.id, d); }
  net(id: string): NetState { return (this.S.nets[id] ||= { trace: 0 }); }
  dev(id: string): DeviceState { return (this.S.devices[id] ||= {}); }
  /** can its devices be used */ inside(id: string) { return !!this.nets.get(id)?.open || !!this.net(id).in; }
  isShut(id: string, now: number) { return (this.net(id).shut || 0) > now; }
  acts(g: any, d: Device): Act[] { const s = this.dev(d.id); return (this.kinds[d.kind]?.acts || []).filter((a) => !a.can || a.can(g, d, s)); }
  /** true when that finished the trace: the player is thrown out and somebody knows where they are */
  add(id: string, k: number, now: number): boolean { const n = this.net(id); n.trace = Math.max(0, n.trace + k); if (n.trace < 0.999) return false; n.trace = 0; n.in = false; n.shut = now + SHUT; return true; }
  tick(dt: number, most: number, regen: number) { this.S.charge = Math.min(most, this.S.charge + regen * dt); for (const id in this.S.nets) { const n = this.S.nets[id]; if (n.trace > 0) n.trace = Math.max(0, n.trace - FADE * dt); } }
  save(): State { return this.S; }
  load(d: any) { const o = (v: any) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}); this.S = { charge: Number.isFinite(d?.charge) ? d.charge : 100, nets: {}, devices: {} }; for (const [k, v] of Object.entries<any>(o(d?.nets))) if (this.nets.has(k)) this.S.nets[k] = { ...o(v), trace: Math.min(0.99, Math.max(0, +v?.trace || 0)) }; for (const [k, v] of Object.entries<any>(o(d?.devices))) this.S.devices[k] = { ...o(v) }; }
}

/** What is wrong with the content, as sentences. Empty when all is well. */
export function checkHacks(C: Content): string[] {
  const L: string[] = [], nets = new Set(C.nets.map((n) => n.id)), kinds: Record<string, KindDef> = { ...KINDS, ...C.kinds }, twice = (what: string, ids: string[]) => { for (const i of new Set(ids.filter((q, n) => ids.indexOf(q) !== n))) L.push(`two ${what} are called ${i}`); };
  twice('networks', C.nets.map((n) => n.id)); twice('devices', C.devices.map((d) => d.id));
  for (const n of C.nets) { if (n.level !== undefined && ![1, 2, 3].includes(n.level)) L.push(`network ${n.id}: level is 1, 2 or 3`); if (!C.devices.some((d) => d.net === n.id)) L.push(`network ${n.id} has no devices`); }
  for (const d of C.devices) { if (!nets.has(d.net)) L.push(`device ${d.id} hangs on ${d.net}, which does not exist`); if (!kinds[d.kind]) L.push(`device ${d.id} is a ${d.kind}, which nobody has described`); if (d.kind === 'door' && !d.edges?.length) L.push(`door ${d.id} has no edges to move`); if ((d.kind === 'bell' || d.kind === 'power') && !C.nets.find((n) => n.id === d.net)?.camp) L.push(`${d.kind} ${d.id} needs a network with a camp`); if (d.kind === 'terminal' && !d.gives) L.push(`terminal ${d.id} gives nothing`); }
  for (const [k, v] of Object.entries(C.kinds || {})) for (const a of v.acts) if (!a.run) L.push(`${k}: ${a.id} does nothing, it needs run()`);
  return L;
}
