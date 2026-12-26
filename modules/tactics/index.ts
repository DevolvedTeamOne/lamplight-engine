// Fights in turns on square tiles: what every such game needs and no rule of any one of them.
// The rules are a plain function of the game: a state and an action give a new state and a list of events. This module
// keeps the states so that a player can take moves back, plays the events one after the other as movement, finds the tile
// under the mouse, and draws what tiles say on the floor. README.md shows a small fight from start to end.
import type { Parts } from '../../src/parts';
import { clamp, ident, mul, rz, tr, yawFrame } from '../../src/util';

export interface Tile { x: number; y: number }
export const same = (a: Tile | null | undefined, b: Tile | null | undefined) => !!a && !!b && a.x === b.x && a.y === b.y;

// ---------- moves that can be taken back ----------
/** States are never changed, only replaced, so taking a move back is putting the one before in its place. */
export class History<S> {
  private past: S[] = [];
  constructor(public now: S) {}
  /** a move. `sealed`: something hidden came to light, or the others had their turn, and nothing before this can be taken back */
  push(next: S, sealed = false) { if (sealed) this.past = []; else this.past.push(this.now); this.now = next; }
  get can() { return this.past.length > 0; }
  /** takes back one move and gives the state before it, or null when there is none */
  undo(): S | null { const s = this.past.pop(); if (s === undefined) return null; return this.now = s; }
  /** from here on nothing before can be taken back */ seal() { this.past = []; }
  clear(s: S) { this.past = []; this.now = s; }
}

// ---------- events, played as movement ----------
interface Beat { at: number; d: number; run?: (q: number) => void; start?: () => void; end?: () => void; on?: boolean; off?: boolean }
export interface BeatOptions { start?(): void; end?(): void; /** begins together with the beat before instead of after it */ along?: boolean; /** seconds of waiting before it, or less than 0 to begin while the one before still runs */ gap?: number; /** begins this many seconds after the start of the strip, whatever stands before it */ at?: number }
/** A strip of beats. Put one in for each event, then call update() in every frame. */
export class Reel {
  private beats: Beat[] = []; private t = 0; private from = 0; private to = 0; private hold = 0; private then: (() => void) | null = null;
  /** 1 is as written. Set it higher while a button is held, so nobody has to wait for the other side */ speed = 1;
  /** seconds a beat takes, and what happens at each moment of it, q from 0 to 1 */
  add(d: number, run?: ((q: number) => void) | null, o: BeatOptions = {}) { const at = Math.max(this.t, o.at ?? (o.along ? this.from : this.to) + (o.gap || 0)); this.beats.push({ at, d, run: run || undefined, start: o.start, end: o.end }); this.from = at; this.to = Math.max(this.to, at + d); return this; }
  /** something that happens at once, when everything before is over */ now(f: () => void) { return this.add(0, null, { start: f }); }
  /** freezes the strip for a moment: the weight of a blow */ stop(secs: number) { this.hold = Math.max(this.hold, secs); }
  get playing() { return this.beats.length > 0; }
  /** how long it still takes at speed 1 */ get left() { return Math.max(0, this.to - this.t); }
  /** calls f when the last beat is over */ done(f: () => void) { this.then = f; return this; }
  update(dt: number) {
    if (!this.beats.length) return; dt *= this.speed; if (this.hold > 0) { const h = Math.min(this.hold, dt); this.hold -= h; dt -= h; if (dt <= 0) return; } this.t += dt;
    for (const b of this.beats) { if (b.off || this.t < b.at) continue; if (!b.on) { b.on = true; b.start?.(); } const q = b.d > 0 ? clamp((this.t - b.at) / b.d) : 1; b.run?.(q); if (q >= 1) { b.off = true; b.end?.(); } if (this.hold > 0) break; }
    if (this.beats.every((b) => b.off)) this.finish();
  }
  /** plays everything that is left in no time, so that whatever the beats set is set */
  skip() { for (const b of this.beats) if (!b.off) { if (!b.on) b.start?.(); b.run?.(1); b.off = true; b.end?.(); } if (this.beats.length) this.finish(); }
  /** forgets everything, without playing it */ clear() { this.beats = []; this.t = this.from = this.to = this.hold = 0; this.then = null; }
  private finish() { const f = this.then; this.clear(); f?.(); }
}

// ---------- the board ----------
/** Where the tiles are in the world: x, y is the north west corner of tile 0,0 and `size` how many metres a tile has. */
export class Board {
  constructor(public x: number, public y: number, public w: number, public h: number, public size = 1) {}
  has(t: Tile) { return t.x >= 0 && t.y >= 0 && t.x < this.w && t.y < this.h; }
  /** the middle of a tile in the world */ mid(x: number, y: number): [number, number] { return [this.x + (x + 0.5) * this.size, this.y + (y + 0.5) * this.size]; }
  /** the tile at a place in the world, or null beside the board */ at(wx: number, wy: number): Tile | null { const t = { x: Math.floor((wx - this.x) / this.size), y: Math.floor((wy - this.y) / this.size) }; return this.has(t) ? t : null; }
  /** the tile under the mouse */
  pick(g: any): Tile | null { const w = g.gfx.toWorld(g.input.mx / g.gfx.k, g.input.my / g.gfx.k, 0, { org: { x: g.world.wx, y: g.world.wy }, ht: g.ht }); return this.at(w[0], w[1]); }
  /** Of these tiles, the best one in a direction of the screen (dx to the right, dy down), for arrow keys and pad. Stays where it is when there is none. */
  toward<T extends Tile>(from: Tile, dx: number, dy: number, list: T[]): T | null {
    const sx = (t: Tile) => t.x - t.y, sy = (t: Tile) => (t.x + t.y) / 2; let best: T | null = null, bs = 1e9;
    for (const t of list) { const a = sx(t) - sx(from), b = sy(t) - sy(from), f = a * dx + b * dy, s = Math.abs(a * dy - b * dx); if (f < 0.2 || s > f * 2.2 + 0.1) continue; const v = f + s * 1.6 + Math.abs(t.y - from.y) * 0.01; /* of two that are as good, the one in the same row: left takes back what right did */ if (v < bs) { bs = v; best = t; } } return best;
  }
}

// ---------- what tiles say ----------
/** Drawn a finger above the floor. Every mark has a shape of its own, so that nobody has to go by colour. */
export class Marks {
  constructor(private b: Board, /** height over the floor */ public z = 0.03) {}
  private frame(x: number, y: number) { const [a, c] = this.b.mid(x, y); return tr(a, c, this.z); }
  /** four corners around a tile that can be chosen */
  corners(P: Parts, x: number, y: number, c: string, k = 1, glow = 0.8) { const F = this.frame(x, y), s = this.b.size, r = s * (0.44 - 0.03 * k), l = s * (0.14 + 0.05 * k), w = 0.05; P.shadow = 0; for (const i of [-1, 1]) for (const j of [-1, 1]) { P.box(F, i * (r - l / 2), j * r, 0, l, w, 0.02, c, glow); P.box(F, i * r, j * (r - l / 2), 0, w, l, 0.02, c, glow); } P.shadow = 1; }
  /** a small stud in the middle: within reach */
  dot(P: Parts, x: number, y: number, c: string, s = 0.14, glow = 0.7) { const [a, d] = this.b.mid(x, y); P.shadow = 0; P.box(yawFrame(a, d, this.z, Math.PI / 4), 0, 0, 0, s, s, 0.02, c, glow); P.shadow = 1; }
  /** a full frame */
  ring(P: Parts, x: number, y: number, c: string, glow = 0.8, w = 0.06) { const F = this.frame(x, y), r = this.b.size * 0.44; P.shadow = 0; for (const i of [-1, 1]) { P.box(F, i * r, 0, 0, w, r * 2 + w, 0.02, c, glow); P.box(F, 0, i * r, 0, r * 2 + w, w, 0.02, c, glow); } P.shadow = 1; }
  /** slanted bars in a frame: something will strike here */
  danger(P: Parts, x: number, y: number, c: string, t = 0, glow = 0.65) {
    const F = this.frame(x, y), r = this.b.size * 0.44, L = r * 2; P.shadow = 0; this.ring(P, x, y, c, glow, 0.045); P.shadow = 0;
    for (let i = 0; i < 4; i++) { const o = ((i + t * 0.5) % 4) / 4 * 2 - 1, len = (1 - Math.abs(o)) * L * 1.38; if (len < 0.1) continue; P.box(mul(F, rz(-Math.PI / 4)), 0, o * L * 0.69, 0, len, 0.07, 0.016, c, glow * 0.8); } P.shadow = 1;
  }
  /** a way along tiles with a head at its end. dash: dots instead of a line */
  path(P: Parts, tiles: Tile[], c: string, o: { dash?: boolean; w?: number; glow?: number; head?: boolean; /** a head half the size */ small?: boolean; z?: number } = {}) {
    if (tiles.length < 2) return; const I = ident(), z = this.z + 0.015 + (o.z || 0), w = o.w ?? 0.08, g = o.glow ?? 0.8, p = tiles.map((t) => this.b.mid(t.x, t.y)); P.shadow = 0;
    for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], last = i === p.length - 1, k = last && o.head !== false ? 0.72 : 1; if (o.dash) for (let j = i === 1 ? 1 : 0; j < 3; j++) { const q = (j + 0.5) / 3; if (last && q > 0.8) continue; P.box(I, ax + (bx - ax) * q, ay + (by - ay) * q, z, w * 1.3, w * 1.3, 0.02, c, g); } else P.box(I, ax + (bx - ax) * k / 2, ay + (by - ay) * k / 2, z, Math.abs(bx - ax) * k + w, Math.abs(by - ay) * k + w, 0.02, c, g); }
    if (o.head !== false) { const [ax, ay] = p[p.length - 2], [bx, by] = p[p.length - 1], F = yawFrame(bx, by, z, Math.atan2(by - ay, bx - ax)); for (let i = 0; i < 5; i++) { const k = o.small ? 0.55 : 1; P.box(F, (0.12 - i * 0.06) * k, 0, 0, 0.065 * k, (0.05 + i * 0.085) * k, 0.024, c, g); } } P.shadow = 1;
  }
}
