// A whole pursuit in one call, for games without a police system of their own. It decides how many come, what they know and when they give up; drivers.ts does the driving.
import type { Game } from '../../src/api';
import { clamp, hyp } from '../../src/util';
import type { Drivers } from './drivers';
import type { Roads } from './roads';
import type { Chase, ChaseEnd, ChaseSpec, Goal } from './types';

const COUNT = [0, 1, 2, 3, 4, 6], TICK = 0.25, CLOSE = 26;
interface Run extends Chase { spec: ChaseSpec; vx: number; vy: number; known: string; cool: number; wave: number; tick: number; box: boolean; n: number; /** has a unit been near the target and seen it? */ met: boolean }
/** somebody in another car than the one they look for is only recognised up close */
const usual = (seen: number, same: boolean) => (same ? seen : clamp(1 - (1 - seen) / 0.09));

export class Chases {
  runs = new Map<string, Run>(); /** how many units a pursuit with this id has had: the next one with the same id goes on counting, while the last cars of this one still drive home */ private sent = new Map<string, number>(); /** set on init */ g!: Game;
  constructor(private drive: Drivers, private roads: () => Roads) {}
  get(id: string): Chase | null { return this.runs.get(id) || null; }
  /** starts one, or changes what is given: a call with the same id and another level makes it harder or easier */
  start(spec: ChaseSpec): Chase {
    const p = this.g.player, old = this.runs.get(spec.id), level = clamp(Math.round(spec.level ?? old?.level ?? 1), 1, 5); if (old) { Object.assign(old.spec, spec); old.level = level; this.seen(old); if (old.state === 'search') old.state = 'chase'; return old; }
    const r: Run = { id: spec.id, spec: { ...spec }, level, state: 'chase', x: p.x, y: p.y, blind: 0, units: [], vx: p.vx, vy: p.vy, known: p.vehicle?.uid || '', cool: 0, wave: 0, tick: 0, box: false, n: 0, met: false }; this.runs.set(spec.id, r); this.g.bus.emit('chase.start', { id: r.id, level }); return r;
  }
  private seen(r: Run) { const p = this.g.player; r.x = p.x; r.y = p.y; r.vx = p.vx; r.vy = p.vy; r.blind = 0; r.known = p.vehicle?.uid || ''; }
  end(id: string, how: ChaseEnd = 'off') { const r = this.runs.get(id); if (!r) return; this.runs.delete(id); for (const u of r.units) this.drive.recall(this.g, u); this.g.bus.emit('chase.end', { id, how }); }
  update(dt: number) { for (const r of [...this.runs.values()]) { r.blind += dt; r.wave -= dt; if ((r.tick -= dt) <= 0) { r.tick = TICK; this.think(r); } } }
  private think(r: Run) {
    const g = this.g, p = g.player, S = r.spec, on = r.units.map((id) => ({ id, at: this.drive.at(g, id) })).filter((u) => u.at); r.units = on.map((u) => u.id);
    const same = (p.vehicle?.uid || '') === r.known, eyes = on.map((u) => { const s = this.drive.sees(g, u.id); return s > 0 && (S.knows ? S.knows(g, s, u.id) : usual(s, same)) > 0; }), any = eyes.some(Boolean);
    if (any) { this.seen(r); if (on.some((u, i) => eyes[i] && hyp(u.at!.x - p.x, u.at!.y - p.y) < CLOSE)) r.met = true; /* a glimpse from the far end of a road is not enough */ if (r.state === 'search') { r.state = 'chase'; g.bus.emit('chase.spotted', { id: r.id }); } } else if (r.blind < (r.met ? 1.2 : 20)) { r.x = p.x; r.y = p.y; r.vx = p.vx; r.vy = p.vy; } // they saw which way it went. Until the first unit is there, whoever called them keeps telling
    const there = on.some((u) => hyp(u.at!.x - r.x, u.at!.y - r.y) < 24); if (r.state === 'chase' && on.length && ((there && r.blind > (r.met ? 2.2 : 20)) || r.blind > 25)) { r.state = 'search'; r.cool = S.patience ?? 9 + r.level * 3; g.bus.emit('chase.search', { id: r.id, x: r.x, y: r.y }); }
    if (r.state === 'search' && (r.cool -= TICK) <= 0) return this.end(r.id, 'lost'); const boxed = on.length ? this.drive.boxed : 0; if (boxed > (S.catchAfter ?? 3.2)) { if (S.catchAfter !== undefined) return this.end(r.id, 'caught'); if (!r.box) { r.box = true; g.bus.emit('chase.boxed', { id: r.id }); } } else if (boxed < 0.5) r.box = false;
    let lead = -1, best = 1e9; on.forEach((u, i) => { const d = hyp(u.at!.x - r.x, u.at!.y - r.y); if (d < best) { best = d; lead = i; } }); on.forEach((u, i) => { const goal: Goal = { mode: r.state === 'chase' ? 'chase' : 'search', x: r.x, y: r.y, vx: r.vx, vy: r.vy, contact: eyes[i], lead: i === lead, haste: !r.met }; this.drive.steer(g, u.id, goal); });
    if (r.state === 'chase' && r.wave <= 0 && on.length < (S.most ?? COUNT[r.level])) { r.wave = 2.6; this.send(r); }
  }
  private send(r: Run) {
    const g = this.g, p = g.player, h = Math.atan2(p.vy, p.vx), ahead = (q: { x: number; y: number }) => Math.cos(Math.atan2(q.y - p.y, q.x - p.x) - h); let from: { x: number; y: number }[]; const far = (q: { x: number; y: number }) => hyp(q.x - p.x, q.y - p.y) * (r.n % 2 ? 1.05 - ahead(q) : 1); // every second one comes from the front, if there is a station that way
    if (r.spec.from?.length) from = r.spec.from.slice().sort((a, b) => far(a) - far(b));
    else { const all = this.roads().ring(p.x, p.y, 75, 190); if (!all.length) return; from = Array.from({ length: 12 }, () => all[Math.floor(Math.random() * all.length)]); from.sort((a, b) => (r.n % 3 === 2 ? ahead(b) - ahead(a) : hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y))); }
    for (const q of from.slice(0, 4)) { const k = this.sent.get(r.id) || 0, id = `${r.id}.${k}`; if (this.drive.send(g, { id, x: q.x, y: q.y, tier: r.level, force: r.id, car: r.spec.unit?.(r.n) }, { mode: 'chase', x: r.x, y: r.y, vx: r.vx, vy: r.vy, lead: !r.units.length })) { r.n++; this.sent.set(r.id, k + 1); r.units.push(id); g.bus.emit('chase.unit', { id: r.id, unit: id }); return; } }
  }
}
