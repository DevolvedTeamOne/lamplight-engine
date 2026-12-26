// The records: who went where, on what, and when. Everything seen, followed and saved is worked out from them, so the three always agree.
// Nothing here knows the engine. Time is a wear clock in hours of dry weather that runs faster in the rain, so a print costs nothing while it ages.
import type { Crowd, Foot, Soil } from './types';

export const CROWDS: Crowd[] = ['player', 'people', 'animals', 'foes', 'wheels', 'loose'], FEET: Foot[] = ['boot', 'bare', 'paw', 'hoof', 'wheel', 'bike'], SOILS: Soil[] = ['hard', 'gravel', 'grass', 'sand', 'dirt', 'mud', 'snow', 'lying'];
/** how many places each crowd remembers */
export const ROOM: Record<Crowd, number> = { player: 2400, people: 2400, animals: 1200, foes: 1200, wheels: 2000, loose: 600 };
/** hours of dry weather. The first ones are soils, the others marks on hard ground and bowls */
export const LIFE: Record<string, number> = { hard: 4, gravel: 4, grass: 8, sand: 14, dirt: 20, mud: 60, snow: 24, lying: 200, bowl: 600, blood: 30, pool: 90, skid: 120, scorch: 400, sole: 6, story: 120, path: 600 };
/** hours the scent of the player stays */
export const SCENT = 4;
/** metres: longer than this is a jump, not a step */
export const JUMP = 4;
const START: number[] = [], CAP = CROWDS.map((c) => ROOM[c]); let all = 0; for (const n of CAP) { START.push(all); all += n; }
/** a place can lie below 0, letters cannot */ const MID = 92 ** 4 / 2;
const STEP = 16, HOURS = 0.05, LYING = SOILS.indexOf('lying'), GRID = 8, WIDE = 32;
const q16 = (v: number) => Math.round(v * STEP) / STEP, key = (cx: number, cy: number, lv: number) => ((lv & 15) << 28) | ((cy & 16383) << 14) | (cx & 16383);
export interface Bowl { x: number; y: number; r: number; born: number }
interface Page { d: Uint8Array; at: number; cx: number; cy: number }

export class Trails {
  /** the wear clock, and how much new snow has fallen, in depths of a print */ wear = 0; fall = 0;
  readonly x = new Float32Array(all); readonly y = new Float32Array(all); readonly lv = new Int8Array(all); readonly kind = new Uint8Array(all); readonly soil = new Uint8Array(all); readonly who = new Uint16Array(all);
  /** how deep it was pressed, 0 to 1 */ readonly k = new Float32Array(all); /** the wear clock then */ readonly born = new Float64Array(all); /** the snow clock then */ readonly fell = new Float32Array(all);
  /** the way it goes */ readonly a = new Float32Array(all); /** half the width of a car, or the size of a foot over the usual one */ readonly size = new Float32Array(all); readonly scent = new Uint8Array(all); /** 1 the left foot, 0 the right one */ readonly side = new Uint8Array(all);
  /** the node before, or -1, and the number it had then */ private readonly from = new Int32Array(all); private readonly fromN = new Int32Array(all); private readonly to = new Int32Array(all); /** a number that only goes up; 0 is an empty place */ readonly n = new Int32Array(all);
  private head = CROWDS.map(() => 0); private count = 0; private grid = new Map<number, number[]>(); bowls: Bowl[] = [];
  /** how often somebody walked over each square metre of green, by 32 m pages */ pages = new Map<number, Page>(); /** changes with every node and path */ version = 0;
  life: Record<string, number>; private lives: number[];
  constructor(life: Record<string, number> = {}) { this.life = { ...LIFE, ...life }; this.lives = SOILS.map((s) => Math.max(0.01, this.life[s])); }

  /** time goes on: hours, how hard it rains and how fast snow covers a print (depths an hour) */
  tick(hours: number, rain = 0, snow = 0, more = 7) { this.wear += hours * (1 + more * rain); this.fall += hours * snow; }
  private cell(i: number) { return key(Math.floor(this.x[i] / GRID), Math.floor(this.y[i] / GRID), this.lv[i]); }
  private drop(i: number) { if (!this.n[i]) return; const k = this.cell(i), L = this.grid.get(k); if (L) { const j = L.indexOf(i); if (j >= 0) { L[j] = L[L.length - 1]; L.pop(); } if (!L.length) this.grid.delete(k); } this.n[i] = 0; }
  /** Somebody was here. `link` is the node this one goes on from, or -1. Gives the number of its place back */
  lay(c: number, x: number, y: number, lv: number, kind: number, soil: number, k: number, who = 0, size = 1, link = -1, a = 0, scent = false, born = this.wear) {
    const i = START[c] + this.head[c]; this.head[c] = (this.head[c] + 1) % CAP[c]; if (link === i) link = -1; this.drop(i); x = q16(x); y = q16(y); if (link >= 0 && !this.n[link]) link = -1;
    this.x[i] = x; this.y[i] = y; this.lv[i] = lv; this.kind[i] = kind; this.soil[i] = soil; this.who[i] = who; this.k[i] = Math.round(k * 91) / 91; this.born[i] = Math.round(born / HOURS) * HOURS; this.fell[i] = this.fall; this.size[i] = Math.round(size * 40) / 40; this.scent[i] = scent ? 1 : 0;
    this.from[i] = link; this.fromN[i] = link >= 0 ? this.n[link] : 0; this.to[i] = -1; this.side[i] = link >= 0 ? 1 - this.side[link] : 1; if (link >= 0) this.to[link] = i; this.a[i] = link >= 0 ? Math.atan2(y - this.y[link], x - this.x[link]) : Math.round(a * 14) / 14; this.n[i] = ++this.count;
    const q = this.cell(i), L = this.grid.get(q); if (L) L.push(i); else this.grid.set(q, [i]); this.version++; return i;
  }
  /** the node before this one, or -1 */ before(i: number) { const p = this.from[i]; return p >= 0 && this.n[p] === this.fromN[i] && this.n[p] ? p : -1; }
  /** the node after this one, or -1 */ after(i: number) { const p = this.to[i]; return p >= 0 && this.from[p] === i && this.fromN[p] === this.n[i] && this.n[p] ? p : -1; }
  /** hours of dry weather since then */ age(i: number) { return Math.max(0, this.wear - this.born[i]); }
  /** how much is left to be seen, 0 to 1 */
  left(i: number) { const s = this.soil[i], k = this.k[i]; if (!this.n[i] || k <= 0) return 0; if (s === LYING) return Math.max(0, k - (this.fall - this.fell[i])); return Math.max(0, k * (1 - this.age(i) / (this.lives[s] * (this.kind[i] > 3 || i >= START[5] ? 4 : 1)))); }
  /** the scent that is left of the player here, 0 to 1 */ smell(i: number) { return this.scent[i] && this.n[i] ? Math.max(0, 1 - this.age(i) / SCENT) : 0; }
  /** the snow has melted: what was pressed into it is gone */ thaw() { this.fall += 2; }
  /** every node in a box */
  each(x0: number, y0: number, x1: number, y1: number, lv: number, f: (i: number) => void) { if (!this.grid.size) return; for (let cy = Math.floor(y0 / GRID); cy <= y1 / GRID; cy++) for (let cx = Math.floor(x0 / GRID); cx <= x1 / GRID; cx++) { const L = this.grid.get(key(cx, cy, lv)); if (L) for (let j = 0; j < L.length; j++) { const i = L[j]; if (this.x[i] >= x0 && this.x[i] <= x1 && this.y[i] >= y0 && this.y[i] <= y1) f(i); } } }
  /** the newest node near here that `good` takes, or -1 */
  newest(x: number, y: number, r: number, lv: number, good: (i: number) => boolean) { let b = -1; this.each(x - r, y - r, x + r, y + r, lv, (i) => { if ((b < 0 || this.born[i] > this.born[b] || this.born[i] === this.born[b] && this.n[i] > this.n[b]) && (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2 < r * r && good(i)) b = i; }); return b; }
  crowd(i: number) { let c = 0; while (c < 5 && i >= START[c + 1]) c++; return c; }
  /** a hole of a blast. Two in one place become one */
  bowl(x: number, y: number, r: number, born = this.wear) { x = q16(x); y = q16(y); r = Math.min(5, Math.round(r * 16) / 16); const o = this.bowls.find((b) => Math.hypot(b.x - x, b.y - y) < Math.min(b.r, r) * 0.5); if (o) { o.r = Math.min(5, Math.max(o.r, r) + 0.125); o.born = born; } else { this.bowls.push({ x, y, r, born }); if (this.bowls.length > 300) this.bowls.shift(); } this.version++; }
  bowlLeft(b: Bowl) { return Math.max(0, 1 - (this.wear - b.born) / this.life.bowl); }

  // ---------- bare paths
  private page(x: number, y: number, make: boolean): Page | undefined {
    const cx = Math.floor(x / WIDE), cy = Math.floor(y / WIDE), k = key(cx, cy, 0); let p = this.pages.get(k); if (!p) { if (!make) return undefined; if (this.pages.size > 600) this.pages.delete(this.pages.keys().next().value!); p = { d: new Uint8Array(WIDE * WIDE), at: this.wear, cx, cy }; this.pages.set(k, p); return p; }
    const go = Math.floor((this.wear - p.at) / (this.life.path / 255)); if (go > 0) { p.at += go * this.life.path / 255; for (let i = 0; i < p.d.length; i++) if (p.d[i]) p.d[i] = Math.max(0, p.d[i] - go); } return p; // it grows over again
  }
  /** feet or wheels go over this place: k is about how much of 255 one passing takes */
  tread(x: number, y: number, k: number) { const u = x - 0.5, v = y - 0.5, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const w = (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * k; if (w < 0.5) continue; const X = i + a, Y = j + b, p = this.page(X, Y, true)!, n = (Y - p.cy * WIDE) * WIDE + X - p.cx * WIDE; p.d[n] = Math.min(255, p.d[n] + Math.round(w)); } this.version++; }
  /** how bare one square metre is, 0 to 255 */ bare(x: number, y: number) { const p = this.pages.size ? this.page(x, y, false) : undefined; return p ? Math.round(p.d[(Math.floor(y) - p.cy * WIDE) * WIDE + Math.floor(x) - p.cx * WIDE] / 3) * 3 : 0; /* as fine as a save has it */ }
  /** the same without steps, 0 to 1 */ worn(x: number, y: number) { const u = x - 0.5, v = y - 0.5, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j; return ((this.bare(i, j) * (1 - fx) + this.bare(i + 1, j) * fx) * (1 - fy) + (this.bare(i, j + 1) * (1 - fx) + this.bare(i + 1, j + 1) * fx) * fy) / 255; }

  /** is the green gone on this square metre, 0 (all there) to 2 (nothing left)? Feet thin it out first, a bowl takes all of it */
  bald(x: number, y: number): 0 | 1 | 2 { x = Math.floor(x); y = Math.floor(y); for (const b of this.bowls) if (Math.abs(b.x - x - 0.5) < 6 && Math.hypot(b.x - x - 0.5, b.y - y - 0.5) < b.r * 1.15 && this.bowlLeft(b) > 0.3) return 2; const v = this.bare(x, y); return v > 120 ? 2 : v > 60 ? 1 : 0; }

  /** takes away everything in a circle */
  wipe(x: number, y: number, r: number) { const L: number[] = []; this.each(x - r, y - r, x + r, y + r, 0, (i) => { if (Math.hypot(this.x[i] - x, this.y[i] - y) < r) L.push(i); }); for (const i of L) this.drop(i); this.bowls = this.bowls.filter((b) => Math.hypot(b.x - x, b.y - y) > r); for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) < r) { const p = this.page(i, j, false); if (p) p.d[(j - p.cy * WIDE) * WIDE + i - p.cx * WIDE] = 0; } this.version++; }
  clear() { this.n.fill(0); this.head.fill(0); this.grid.clear(); this.pages.clear(); this.bowls = []; this.wear = this.fall = 0; this.count = 0; this.version++; }

  // ---------- saving: every node as a few letters that need no escape in JSON
  save() {
    const o: Saved = { v: 1, wear: Math.round(this.wear * 1e4) / 1e4, fall: Math.round(this.fall * 1e4) / 1e4, trails: {}, bowls: [], paths: '' };
    CROWDS.forEach((name, c) => {
      let s = '', last = -1; const done = new Set<number>(), gone = (i: number) => !this.n[i] || done.has(i) || this.left(i) <= 0.02 && this.smell(i) <= 0, deep = (i: number) => Math.min(91, Math.round((this.fall - this.fell[i]) * 90)); /* one letter: deeper is all the same */
      for (let j = 0; j < CAP[c]; j++) for (let i = START[c] + (this.head[c] + j) % CAP[c]; i >= 0 && !gone(i); i = this.after(i)) { // one way after the other, so that the next step is a short text
        done.add(i); const p = this.before(i), dx = p === last && p >= 0 ? Math.round((this.x[i] - this.x[p]) * STEP) : 99, dy = dx !== 99 ? Math.round((this.y[i] - this.y[p]) * STEP) : 99, near = Math.abs(dx) <= 45 && Math.abs(dy) <= 45 && this.lv[i] === this.lv[p];
        const same = near && this.k[i] === this.k[p], then = near && this.born[i] === this.born[p] && deep(i) === deep(p), goesOn = p >= 0 && p === last && !near; /* a long step, or one on the stairs */ s += put(this.kind[i] + this.soil[i] * 6, 1) + put((near ? 1 : 0) | (same ? 2 : 0) | (then ? 4 : 0) | (this.scent[i] ? 8 : 0) | (this.side[i] ? 16 : 0) | (goesOn ? 32 : 0), 1);
        if (near) s += put(dx + 45, 1) + put(dy + 45, 1); else s += put(Math.round(this.x[i] * STEP) + MID, 4) + put(Math.round(this.y[i] * STEP) + MID, 4) + put(this.lv[i] + 45, 1) + put(this.who[i] % 8464, 2) + put(Math.round(this.size[i] * 40), 1) + put(Math.round((this.a[i] + 3.2) * 14), 1);
        if (!same) s += put(Math.round(this.k[i] * 91), 1); if (!then) s += put(Math.round(this.age(i) / HOURS), 2) + put(deep(i), 1); last = i;
      } if (s) o.trails[name] = s;
    });
    for (const b of this.bowls) if (this.bowlLeft(b) > 0) o.bowls.push([b.x, b.y, b.r, Math.round((this.wear - b.born) * 10) / 10]);
    for (const p of this.pages.values()) { let s = '', run = 0; for (let i = 0; i <= p.d.length; i++) { const v = i < p.d.length ? Math.round(p.d[i] / 3) : -1; if (v === 0 && run < 91) { run++; continue; } if (run) { s += put(0, 1) + put(run, 1); run = 0; } if (v > 0) s += put(v, 1); else if (v === 0) run = 1; } if (s.length > 24) o.paths += put(p.cx + 4232, 2) + put(p.cy + 4232, 2) + put(Math.min(8463, Math.round((this.wear - p.at) * 10)), 2) + put(s.length, 2) + s; }
    return o;
  }
  /** what cannot be read is left out; it never throws */
  load(d: any) {
    this.clear(); if (!d || typeof d !== 'object') return; const num = (v: any) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0); this.wear = num(d.wear); this.fall = num(d.fall);
    CROWDS.forEach((name, c) => {
      const s = d.trails?.[name]; if (typeof s !== 'string') return; let at = 0, last = -1, bad = false; const get = (n: number) => { let v = 0; for (let j = 0; j < n; j++) { const q = VALUE[s.charCodeAt(at++)] ?? -1; if (q < 0) bad = true; v = v * 92 + q; } return v; };
      for (let m = 0; at < s.length && m < CAP[c]; m++) {
        const a = get(1), f = get(1), kind = a % 6, soil = Math.floor(a / 6); let x, y, lv = 0, who = 0, size = 1, ang = 0; if (bad || soil > 7 || f > 63) break;
        if (f & 1) { if (last < 0) break; x = this.x[last] + (get(1) - 45) / STEP; y = this.y[last] + (get(1) - 45) / STEP; lv = this.lv[last]; who = this.who[last]; size = this.size[last]; } else { x = (get(4) - MID) / STEP; y = (get(4) - MID) / STEP; lv = get(1) - 45; who = get(2); size = get(1) / 40; ang = get(1) / 14 - 3.2; }
        const k = f & 2 ? this.k[last] : get(1) / 91, h = f & 4 ? -1 : get(2) * HOURS, snow = f & 4 ? 0 : get(1) / 90; if (bad || (f & 38) && last < 0) break;
        const i = this.lay(c, x, y, lv, kind, soil, k, who, size, f & 33 ? last : -1, ang, !!(f & 8), h < 0 ? this.born[last] : this.wear - h); this.fell[i] = h < 0 ? this.fell[last] : this.fall - snow; this.side[i] = (f >> 4) & 1; last = i;
      }
    });
    if (Array.isArray(d.bowls)) for (const b of d.bowls.slice(-300)) if (Array.isArray(b) && b.length > 3 && b.every((v) => typeof v === 'number' && isFinite(v)) && b[2] > 0) this.bowls.push({ x: b[0], y: b[1], r: Math.min(5, b[2]), born: this.wear - b[3] });
    if (typeof d.paths === 'string') { const s: string = d.paths; let at = 0; const get = (n: number) => { let v = 0; for (let j = 0; j < n; j++) { const q = VALUE[s.charCodeAt(at++)] ?? -1; if (q < 0) return -1; v = v * 92 + q; } return v; }; while (at < s.length) { const cx = get(2) - 4232, cy = get(2) - 4232, age = get(2), len = get(2), end = at + len; if (cx < -4232 || cy < -4232 || age < 0 || len < 0 || end > s.length) break; const p: Page = { d: new Uint8Array(WIDE * WIDE), at: this.wear - age / 10, cx, cy }; let i = 0; while (at < end && i < p.d.length) { const v = get(1); if (v < 0) break; if (v) p.d[i++] = v * 3; else i += Math.max(1, get(1)); } this.pages.set(key(cx, cy, 0), p); at = end; } }
  }
}
export interface Saved { v: 1; wear: number; fall: number; trails: Record<string, string>; bowls: number[][]; paths: string }
/** 92 letters: # to ~ without the backslash, and a space for it */
const LETTER = Array.from({ length: 92 }, (_, i) => String.fromCharCode(i + 35 === 92 ? 32 : i + 35)), VALUE: Record<number, number> = {}; LETTER.forEach((c, i) => (VALUE[c.charCodeAt(0)] = i));
/** a whole number as n letters */ export const put = (v: number, n: number): string => { v = Math.max(0, Math.min(92 ** n - 1, Math.round(v) || 0)); let s = ''; while (n--) { s = LETTER[v % 92] + s; v = Math.floor(v / 92); } return s; };
/** n letters from place i as a number, or -1 */ export const take = (s: string, i: number, n: number): number => { let v = 0; for (let j = 0; j < n; j++) { const q = VALUE[s.charCodeAt(i + j)] ?? -1; if (q < 0) return -1; v = v * 92 + q; } return v; };
