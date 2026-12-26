// Snow that builds up: how deep it lies, and how much of it each car, each fallen body and each pair of shoulders carries.
// The picture of it is made in glsl.ts (DEEP_FS); here is only what the world knows.
import { clamp, damp, hyp } from '../../src/util';
import type { Mesh } from '../../src/gfx'; import { SCENERY } from '../../src/mesh';

/** how deep snow gets on what faces up, in metres */ export const DEEPEST = .34;
/** most things that carry their own snow in one picture */ export const LOADS = 32;
/** what the vehicles module tells about one of its cars */
export interface Hull { id: string; x: number; y: number; a: number; /** length, width and height in metres */ L: number; W: number; H: number; /** the engine is on */ warm: boolean; open?: boolean }
interface Load { n: number; /** 0 to 1, how warm the hood is */ hot: number; seen: number; x: number; y: number; /** metres a second, from where it stood before */ v: number }
export interface Deep { /** metres of snow */ deep: number; /** twelve numbers for each thing with its own snow: x, y, cosine and sine of its angle; half length, half width, from height, to height; metres of snow, warmth of the front (or of the house), kind (0 a moving thing, 1 a warm roof), nothing */ box: number[]; boxes: number; meshes: Mesh[]; org: { x: number; y: number }; level: number; LH: number; version: number; at: { x: number; y: number } }

export class Settled {
  /** metres of snow on whatever faces the sky */ deep = 0; /** how many times faster snow builds up and melts: for a cutscene, or a page that shows it */ rush = 1;
  loads = new Map<string, Load>(); private homes = new Map<number, { n: number; b: any; on: boolean }>(); private t = 0; private stampT = 0; private hulls: Hull[] = []; private people = new WeakMap<any, { n: number }>();

  /** snow: how hard it snows. thaw: metres that melt in a second. least: metres that always lie here, where the land is cold */
  update(g: any, dt: number, snow: number, thaw: number, least: number, trk: { stamp(x: number, y: number, r: number, k: number): void }, puff: (x: number, y: number, z: number, vx: number, vy: number) => void) {
    const k = dt * this.rush, up = snow * DEEPEST / 420; this.deep = Math.max(least, clamp(this.deep + k * (up - thaw), 0, DEEPEST)); const p = g.player, w = g.world;
    if (!this.deep && !this.loads.size && !snow) { this.hulls.length = 0; return; }
    this.hulls = g.veh?.hulls?.(p.x, p.y, 46) || []; const now = g.t;
    for (const h of this.hulls) {
      const ind = w.indoor(h.x, h.y); let l = this.loads.get(h.id); if (!l) this.loads.set(h.id, l = { n: ind || h.warm ? 0 : this.deep, hot: h.warm ? 1 : 0, seen: now, x: h.x, y: h.y, v: 0 }); const far = hyp(h.x - l.x, h.y - l.y); l.v = now - l.seen > .5 || far > 4 || dt <= 0 ? 0 : damp(l.v, far / dt, 12, dt); l.seen = now; l.x = h.x; l.y = h.y; const v = l.v;
      l.hot = damp(l.hot, h.warm ? 1 : 0, h.warm ? .05 * this.rush : .02, dt); const was = l.n;
      // the wind of driving tears it off, quickly at first; what is left melts
      const shed = v > 2.5 ? (.012 + l.n * .16) * clamp((v - 2.5) / 11) : 0; l.n = clamp(l.n + (ind ? 0 : k * up * (v > 4 ? .15 : 1)) - k * (thaw * 1.15 + (ind ? .0012 : 0)) - dt * shed, 0, DEEPEST);
      if (shed && was > .015 && Math.random() < dt * (14 + was * 90)) { const c = Math.cos(h.a), s = Math.sin(h.a), e = (Math.random() - .5) * h.W * .9, b = -h.L * (.1 + Math.random() * .4); puff(h.x + c * b - s * e, h.y + s * b + c * e, h.H + was, c * v * .35, s * v * .35); }
    }
    for (const [id, l] of this.loads) if (now - l.seen > 2 && l.n > 0) { l.n = clamp(l.n + k * (up - thaw), 0, DEEPEST); }
    if (this.loads.size > 240) for (const [id, l] of this.loads) if (now - l.seen > 300 || l.n <= 0) this.loads.delete(id);
    // under a parked car the ground stays bare, which shows when it drives away
    if ((this.stampT -= dt * this.rush) < 0) { this.stampT = 3; if (this.deep > .01 && snow > .02) for (const h of this.hulls) if ((this.loads.get(h.id)?.v ?? 0) < .2 && !h.open && hyp(h.x - p.x, h.y - p.y) < 29) for (let i = -2; i <= 2; i++) trk.stamp(h.x + Math.cos(h.a) * i * h.L * .19, h.y + Math.sin(h.a) * i * h.L * .19, h.W * .44, 1); }
    // hats and shoulders
    for (const o of [p, ...g.people]) { let q = this.people.get(o); if (!q) this.people.set(o, q = { n: 0 }); const out = !w.indoor(o.x, o.y) && !o.vehicle && !o.riding && !(o.umb > .5); q.n = clamp(q.n + (out ? k * snow * .0011 : -k * .004) - k * thaw * 2 - dt * (o.run > .5 || o.mode === 'flee' ? .006 : 0), 0, .055); }
    // a house with people or a fire in it is warm, and its roof holds less
    if ((this.t -= dt) < 0) { this.t = 1.5; for (const h of this.homes.values()) h.on = false; const heat = (x: number, y: number) => { const b = w.building(x, y); if (!b) return; const h = this.homes.get(b.id); if (h) h.on = true; else this.homes.set(b.id, { n: 0, b, on: true }); }; for (const o of g.people) if (!o.dead) heat(o.x, o.y); for (const f of g.fx.fires) if (f.ind) { heat(f.x, f.y); } }
    for (const [id, h] of this.homes) { h.n = clamp(h.n + (h.on ? 1 : -1) * k / 90); if (!h.n && !h.on) this.homes.delete(id); }
  }
  /** the same while the player is under the ground or upstairs, or hours go by there: only how deep it lies, outside and on the cars. What stands around the player on that floor has nothing to do with it */
  away(dt: number, snow: number, thaw: number, least: number) { const k = dt * this.rush, up = snow * DEEPEST / 420; this.deep = Math.max(least, clamp(this.deep + k * (up - thaw), 0, DEEPEST)); for (const l of this.loads.values()) if (l.n > 0) l.n = clamp(l.n + k * (up - thaw), 0, DEEPEST); }
  /** metres of snow on this car */ on(id: string) { return this.loads.get(id)?.n ?? 0; }
  /** what the shader needs to know about this picture */
  look(g: any, s: any): Deep {
    const all: number[][] = [], ox = s.org.x, oy = s.org.y, add = (x: number, y: number, a: number, l: number, w: number, z0: number, z1: number, n: number, hot: number, kind: number) => { if (n > .002) all.push([x - ox, y - oy, Math.cos(a), Math.sin(a), l, w, z0, z1, n, hot, kind, 0]); }, cx = g.cam.x, cy = g.cam.y;
    if (this.deep > 0 || this.loads.size) {
      for (const h of this.hulls) if (!h.open && hyp(h.x - cx, h.y - cy) < 34) { const l = this.loads.get(h.id); if (l) add(h.x, h.y, h.a, h.L / 2 + .12, h.W / 2 + .12, .3, h.H + .6, l.n, l.hot, 0); }
      // the cars that belong to the map: nobody drives them, so they carry what lies everywhere
      for (const q of g.world.props || []) if (SCENERY[q.k] && hyp(q.x - cx, q.y - cy) < 34 && !g.world.indoor(q.x, q.y)) add(q.x, q.y, ((q.rot || 0) + 1) * Math.PI / 2, 2.8, 1.15, .3, 2.3, this.deep, 0, 0);
      for (const o of [g.player, ...g.people]) { const q = this.people.get(o); if (q && !o.vehicle && !o.riding && hyp(o.x - cx, o.y - cy) < 26) add(o.x, o.y, o.a || 0, .5, .5, 1.05, 2.3, q.n, 0, 0); }
      for (const d of g.bodies) if (hyp(d.x - cx, d.y - cy) < 26 && !g.world.indoor(d.x, d.y)) add(d.x, d.y, d.a || 0, 1.15, .8, 0, .9, Math.min(this.deep * .5, Math.max(0, g.t - (d.dieT ?? g.t)) * .0005 * this.rush), 0, 0);
      for (const h of this.homes.values()) if (h.n > .02) add(h.b.x + h.b.w / 2, h.b.y + h.b.h / 2, 0, h.b.w / 2 + .8, h.b.h / 2 + .8, 2, 99, h.n, 0, 1);
    }
    // the shader takes so many and no more: the nearest, and every warm roof
    const at = (b: number[]) => (b[10] ? 0 : hyp(b[0] + ox - cx, b[1] + oy - cy)); if (all.length > LOADS) { all.sort((a, b) => at(a) - at(b)); all.length = LOADS; }
    return { deep: this.deep, box: all.flat(), boxes: all.length, meshes: s.meshes, org: s.org, level: s.level, LH: s.LH, version: s.version, at: { x: g.player.x, y: g.player.y } };
  }
  save() { const r = (v: number) => Math.round(v * 1000) / 1000, o: Record<string, number> = {}; for (const [id, l] of this.loads) if (l.n > .004) o[id] = r(l.n); return { deep: r(this.deep), on: o }; }
  load(d: any) { this.deep = clamp(+d?.deep || 0, 0, DEEPEST); this.loads.clear(); this.homes.clear(); this.people = new WeakMap(); this.hulls = []; for (const id in d?.on || {}) if (Number.isFinite(d.on[id])) this.loads.set(id, { n: clamp(d.on[id], 0, DEEPEST), hot: 0, seen: -9, x: 0, y: 0, v: 0 }); }
}
