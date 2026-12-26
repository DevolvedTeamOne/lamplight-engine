// The signs of a fight on a building: holes, dents and chips where a blow landed, dust that hangs in the air, crumbs that trickle from a fresh hole,
// the crack of a bullet in a wall and the rubble that settles after a fall. Only looks and sounds: nothing here changes a rule, nothing is saved,
// and nothing at all happens while g.breaking is null. The rules are in wreck.ts and falls.ts, which speak first: what a mark sits on still stands.
import { LH, type Building, type Impact } from './api';
import { CH, type Mesh } from './gfx';
import { MB } from './mesh';
import { MATTER } from './matter';
import { T } from './tex';
import { R, clamp, col, hash, hyp } from './util';
import { matterOf } from './damage';
import type { Piece } from './wreck';

/** the newest ones stay */ export const MOST = 240;
/** seconds between two rebuilds of the marks of one chunk, so that automatic fire costs no more than one shot */ const PACE = 0.09;
/** One pixel of a mark, in metres along a wall and up it: a pixel of the picture at the usual zoom */ const PW = 0.0644, PH = 0.0525;
/** half as thick as a wall, by its edge code */ const THICK: Record<number, number> = { 2: 0.03, 4: 0.036, 8: 0.11, 11: 0.05, 13: 0.16 };
/** a mark sits on these: walls, windows that hold, closed doors, boards, garage doors, high walls */ const TAKES = new Set([1, 2, 4, 8, 11, 13]);

type Kind = 'gun' | 'melee' | 'claw' | 'thrown' | 'blast';
export interface Sign { /** the piece it sits on */ x: number; y: number; d: 'n' | 'w'; lv: number; code: number; /** how far that piece was broken */ scar: number; /** 1 for the south or east face, which is the one in the picture, -1 for the other */ side: number; /** metres along the piece and up from the floor */ u: number; z: number; stuff: string; kind: Kind; /** which picture, and which way round */ v: number; off: number }

// Pictures: # is the hole, + the edge of it, o what came to light, - a shade over what was there. Everything else is left as it is.
const P = (s: string) => s.split('|');
const POCK = [P(' oo |o#+o|o##o| +o '), P(' oo|o#+|o##|+o '), P(' o+ |o##o|+##o| oo '), P('oo |##o|+#o| o ')], CHIP = [P(' ooo |oo#+o|o##+ | ++  '), P('ooo |o##o|+#+o|  + '), P('  oo|oo#o|o##+|++  ')], SPLIT = [P('   o  |oo##oo|  ##+ |   o  '), P(' o    |oo##+ | +##oo|    o '), P('  oo |o##+o|oo## |  o  ')], DENT = [P(' oo |o##-|o#+-| -- '), P(' oo|o#-|+--'), P('oo |##o|+-o')], STAR = [P('    -    | -  +   -|  + o  - |   oo+   |-+o##oo+-|   o#o   |  +  o   | -   +  -|      -  '), P('  -    - |   +  +  |-  o o   | ++o#o+  |   ##oo+-| +oo#    |-   o +  |   +   - |   -     ')];
const GASH = [P('  ooo   | o+##oo |o+####+o|o+###+o | oo++o  |   oo   '), P('   ooo  |ooo##+o |o+####+o| o+###oo|  ++oo  ')], RENT = [P('oo      oo|  oo##ooo |oo+####+  |  o+###ooo|ooo  oo   '), P('  ooo    o| oo+###oo |ooo#####+o|  +o##oo  |o    oooo ')], BEND = [P('  oooo  | o++##-- |o+###+--|o+##+-- | -----  '), P(' oooo   |o+##+-  |o+####--| -++--- ')], RAKE = [P('o#  o#  o# |o#  o#  o# | o#  o#  o#| o#  o#  o#| o#  o#  o#|  o#  o#  #|  o   o    '), P('  o#  o#  #|  o#  o#  o| o#  o#  o#| o#  o#  o#|o#  o#  o# |o   o   o  ')];
const DRAWN: Record<Kind, Record<string, string[][]>> = { gun: { plaster: POCK, wood: SPLIT, brick: CHIP, stone: CHIP, concrete: POCK, metal: DENT, glass: STAR }, melee: { plaster: GASH, wood: RENT, brick: CHIP, stone: CHIP, concrete: CHIP, metal: BEND, glass: STAR }, claw: { metal: RAKE }, thrown: { metal: BEND, wood: SPLIT, glass: STAR }, blast: { plaster: POCK, wood: SPLIT, metal: DENT, glass: STAR } };
const picture = (s: { kind: Kind; stuff: string; v: number }) => { const L = DRAWN[s.kind][s.stuff] || (s.kind === 'claw' ? RAKE : CHIP); return L[s.v % L.length]; };
/** the four colours of a mark by its material */
const INK: Record<string, Record<string, number[]>> = Object.fromEntries(Object.entries({ plaster: ['#2e2722', '#9a8f7e', '#f4eddc', '#b0a694'], wood: ['#21150e', '#6d4526', '#e3b98a', '#7c5836'], brick: ['#33191a', '#7c4034', '#dd9d80', '#8a5245'], stone: ['#2c2b34', '#6a6974', '#d2d1d8', '#7f7e8a'], concrete: ['#2f2e36', '#74737d', '#dcdbdc', '#8b8a92'], metal: ['#14171c', '#46505b', '#f0f6f8', '#59636f'], glass: ['#f6fdff', '#9dbccb', '#cfe6ef', '#728f9e'] }).map(([k, c]) => [k, { '#': col(c[0]), '+': col(c[1]), o: col(c[2]), '-': col(c[3]) }]));
/** dust in the colour of what broke, a little paler than the thing itself */
const DUST: Record<string, string[]> = { plaster: ['#d6cfc0', '#c2b9a8'], wood: ['#b39a7c', '#a0876a'], brick: ['#bd8d7c', '#c7a798'], stone: ['#a9a8b0', '#bdbbc0'], concrete: ['#b4b2b6', '#c6c4c4'], metal: ['#8f8a88', '#a39b94'] };

interface Trickle { x: number; y: number; z: number; d: 'n' | 'w'; t: number; c: string[]; lv: number }

export class Signs {
  /** the marks on walls, the oldest first */ list: Sign[] = [];
  /** dust that hangs, as the puffs of modules/atmosphere */ haze: any[] = [];
  private meshes = new Map<string, Mesh>(); private dirty = new Set<string>(); private built = new Map<string, number>(); private mb: MB | null = null; private seen = -1; private world: any = null;
  private trickles: Trickle[] = []; private later: { t: number; x: number; y: number; vol: number }[] = []; private shotT = -9; private n = 0;
  constructor(private g: any) {
    g.bus.on('impact', (e: Impact) => { if (g.breaking) this.struck(e); });
    g.bus.on('broke', (e: any) => { if (g.breaking && e.what === 'edge' && e.piece) this.broke(e); });
    g.bus.on('collapse', (e: any) => { if (g.breaking) this.fell(e); });
  }
  reset() { this.free(); this.list = []; this.haze = []; this.trickles = []; this.later = []; this.dirty.clear(); this.built.clear(); this.seen = -1; this.shotT = -9; }
  private free() { for (const m of this.meshes.values()) this.world?.gfx?.meshFree(m); this.meshes.clear(); }
  private get on() { return this.g.breaking?.marks !== false; }
  /** a number between 0 and 1 that has nothing to do with the dice of the game */ private luck() { return hash(++this.n, 77, 913); }

  // ---------- marks ----------
  /** the marks on one piece */ at(p: Piece, lv = this.g.world.cur) { return this.list.filter((s) => s.x === p.x && s.y === p.y && s.d === p.d && s.lv === lv); }
  /** takes the marks off a piece: it broke, or somebody mended it */
  clear(p: Piece, lv = this.g.world.cur) { this.keep((s) => s.x !== p.x || s.y !== p.y || s.d !== p.d || s.lv !== lv); }
  /** somebody sets a piece anew. A door that opens or closes keeps its marks, and so does a wall that only got a crack */
  private set(p: Piece, code: number) { if (!this.list.length || this.g.wreck.wearing) return; const old = this.g.world.edge(p.x, p.y, p.d); if (old !== code && (old === 4 || old === 5) && (code === 4 || code === 5)) return; this.clear(p); }
  private keep(f: (s: Sign) => boolean) { const L = this.list.filter((s) => f(s) || (this.touch(s), false)); if (L.length < this.list.length) this.list = L; }
  private touch(s: Sign) { this.dirty.add(Math.floor(s.x / CH) + ',' + Math.floor(s.y / CH) + '@' + s.lv); }

  private struck(e: Impact) {
    if (e.kind === 'blast') { if (this.on) this.spray(e); return; } if (e.r || e.kind === 'fire' || e.kind === 'acid' || e.kind === 'car') return;
    const g = this.g, w = g.world, c = Math.cos(e.a), s = Math.sin(e.a), kind = e.kind as Kind;
    if (kind === 'gun' && e.x0 !== undefined && this.on) for (const p of g.wreck.across(e.x0, e.y0, e.x, e.y)) if (w.edge(p.x, p.y, p.d) === 2) this.put(p, e, c, s, kind); // a pane that stops nothing, but holds
    if (e.hit) return; const p: Piece | null = kind === 'melee' ? g.edgeBetween(g.player.x, g.player.y, e.x, e.y) : g.wreck.across(e.x - c * 0.2, e.y - s * 0.2, e.x + c * 0.3, e.y + s * 0.3)[0]; if (!p) return;
    const stuff = this.on ? this.put(p, e, c, s, kind) : g.wreck.matter(p)?.id;
    if (kind === 'gun' && stuff && g.t - this.shotT > 0.045) { this.shotT = g.t; g.sound.play(stuff === 'glass' || stuff === 'hedge' ? `wreck.${stuff}.hit` : `wreck.${stuff}.shot`, { x: e.x, y: e.y, vol: stuff === 'hedge' ? 0.4 : 1 }); }
  }
  /** Shrapnel: a few holes in everything that stands within sight of a blast */
  private spray(e: Impact) {
    const w = this.g.world, r = Math.min(7, (e.r || 3) * 1.15), n = Math.ceil(r), L: [number, Piece, number, number][] = [];
    for (let j = Math.floor(e.y) - n; j <= e.y + n; j++) for (let i = Math.floor(e.x) - n; i <= e.x + n; i++) for (const d of ['n', 'w'] as const) {
      if (!TAKES.has(w.edge(i, j, d))) continue; const dx = i + (d === 'n' ? 0.5 : 0) - e.x, dy = j + (d === 'w' ? 0.5 : 0) - e.y, s = hyp(dx, dy); if (s > r || s < 0.05 || w.cast(e.x, e.y, dx / s, dy / s, s) < s - 0.15) continue; L.push([s, { x: i, y: j, d }, dx / s, dy / s]);
    }
    let left = 16; for (const [s, p, c, q] of L.sort((a, b) => a[0] - b[0])) for (let k = s < r * 0.55 ? 2 : 1; k > 0 && left > 0; k--, left--) this.put(p, { ...e, z: 0.35 + this.luck() * 1.7 }, c, q, 'blast', this.luck());
  }
  /** One mark where a line meets a piece. Returns what it hit there: a window is glass in the middle and wall around it. */
  private put(p: Piece, e: Impact, c: number, s: number, kind: Kind, at?: number): string | null {
    const w = this.g.world, code = w.edge(p.x, p.y, p.d); if (!TAKES.has(code)) return code === 10 ? 'hedge' : null; const v = p.d === 'n' ? s : c, side = v > 0 ? -1 : 1, own = w.madeAt(p.x, p.y, p.d);
    let u = at ?? 0.5; if (at === undefined && Math.abs(v) > 0.03) { const k = ((p.d === 'n' ? p.y - e.y : p.x - e.x) / v) || 0; u = p.d === 'n' ? e.x + c * k - p.x : e.y + s * k - p.y; }
    const far = e.x0 === undefined ? 0 : hyp(e.x - e.x0, e.y - e.y0!), wide = kind === 'gun' ? 0.22 + Math.min(0.9, far * 0.05) : kind === 'blast' ? 0 : 0.5; let z = (e.z ?? 1.2) + (this.luck() - 0.5) * wide, half = THICK[code] ?? 0.07;
    let stuff = (own && (code !== 2 || own.matter === 'glass') && own.matter) || '';
    if (code === 2 && (z < 0.95 || z > 2.05)) { half = 0.07; stuff = own?.matter && own.matter !== 'glass' ? own.matter : ''; } else if (code === 2) stuff = 'glass'; else if (code === 4 || code === 11) z = Math.min(z, code === 4 ? 1.85 : 2.4);
    if (code === 8) { if (own?.door) half = 0.07; else z = z > 1.46 ? 1.81 : 1.11; stuff ||= 'wood'; } if (own?.plates) { half = 0.107; stuff = 'metal'; } else if (own?.boards) half = Math.max(half, 0.07);
    stuff ||= code === 1 || code === 2 ? this.face(p, side) : matterOf(code, ...this.houses(p)); if (!INK[stuff]) return stuff || null;
    const m: Sign = { ...p, lv: w.cur, code, scar: w.scar(p.x, p.y, p.d), side, u: 0, z: 0, stuff, kind, v: Math.floor(this.luck() * 64), off: half + 0.013 }, pic = picture(m), W = (Math.max(...pic.map((q) => q.length)) * PW) / 2, H = (pic.length * PH) / 2, rim = code === 4 ? 0.07 : 0;
    m.u = clamp(u, W + rim, 1 - W - rim); m.z = clamp(z, H + 0.06, 2.3 - H); if (stuff === 'glass') { const old = this.at(p).filter((o) => o.stuff === stuff); if (old.length > 1) this.keep((o) => o !== old[0]); } /* more stars than two on a pane are only white */ this.list.push(m); this.touch(m); if (this.list.length > MOST) for (const o of this.list.splice(0, this.list.length - MOST)) this.touch(o); return stuff;
  }
  private houses(p: Piece): [Building | null, Building | null] { const w = this.g.world; return [w.building(p.x - (p.d === 'w' ? 1 : 0), p.y - (p.d === 'n' ? 1 : 0)), w.building(p.x, p.y)]; }
  /** what one face of a wall is made of: plaster in a room, whatever is behind it */
  private face(p: Piece, side: number) { const [a, b] = this.houses(p), i = side > 0 ? 0 : 1, here = side > 0 ? b : a; if (here && this.g.world.indoor(p.x - (p.d === 'w' ? i : 0) + 0.5, p.y - (p.d === 'n' ? i : 0) + 0.5)) return /^(cabin|lodge|barn|stable)$/.test(here.type) ? 'wood' : matterOf(1, here, here); return matterOf(1, a === b ? null : a, b); }

  /** Doors open and close, and a wall may be set anew by the game: looks at every piece again after the map has changed. */
  private check() {
    const w = this.g.world; if (w.version === this.seen) return; this.seen = w.version;
    this.keep((s) => !w.layers.has(s.lv) || w.at(s.lv, () => { if (w.idx(s.x, s.y) < 0) return true; const c = w.edge(s.x, s.y, s.d), k = w.scar(s.x, s.y, s.d); if (c !== s.code && !(s.code === 4 && c === 5)) return false; if (k < s.scar) return false; s.scar = k; if (s.code === 4) this.touch(s); return true; }));
  }
  /** the meshes for this frame: see draw.ts */
  draw(): Mesh[] {
    if (!this.meshes.size && !this.dirty.size) return []; const g = this.g, w = g.world, gfx = w.gfx; if (!gfx || w !== this.world) return [];
    for (const k of this.dirty) if (Math.abs(g.t - (this.built.get(k) ?? -9)) >= PACE) { this.dirty.delete(k); this.built.set(k, g.t); this.bake(k); }
    return [...this.meshes.values()].filter((m) => Math.abs(m.x + CH / 2 - g.cam.x) < 70 && Math.abs(m.y + CH / 2 - g.cam.y) < 70);
  }
  private bake(key: string) {
    const w = this.g.world, gfx = w.gfx, old = this.meshes.get(key), [at, l] = key.split('@'), [cx, cy] = at.split(',').map(Number), lv = +l; if (old) { gfx.meshFree(old); this.meshes.delete(key); } const L = this.list.filter((s) => s.lv === lv && Math.floor(s.x / CH) === cx && Math.floor(s.y / CH) === cy && (s.side > 0 || s.stuff === 'glass')); if (!L.length) { this.built.delete(key); return; }
    const m = (this.mb ||= new MB()); m.q = 0; m.layer = T.plain; m.flags = 0; w.at(lv, () => { for (const s of L) this.stamp(m, s, cx * CH, cy * CH); }); if (m.q) this.meshes.set(key, gfx.meshCreate(m.ab, m.q, new Uint8Array((CH + 2) * (CH + 2) * 2), cx * CH, cy * CH, lv));
  }
  /** the pixels of one mark, as flat pieces that are cut away together with their wall (cut and bid as in mesh.ts) */
  private stamp(m: MB, s: Sign, ox: number, oy: number) {
    const w = this.g.world, n = s.d === 'n'; if (w.idx(s.x, s.y) >= 0 && w.edge(s.x, s.y, s.d) !== s.code) return; const [a, b] = this.houses(s), h = b || a, C = INK[s.stuff], pic = picture(s), W = Math.max(...pic.map((q) => q.length)), flip = s.v & 32;
    m.bid = h ? h.id : 0; m.cut = !h ? 6 : b && !a ? 3 : 2; m.ind = w.indoor(s.x + 0.5, s.y + 0.5) ? 1 : 0; m.em = s.stuff === 'glass' ? 0.1 : 0; const at = (n ? s.y - oy : s.x - ox) + s.off, u0 = (n ? s.x - ox : s.y - oy) + Math.round(s.u / PW - W / 2) * PW, z0 = Math.round(s.z / PH + pic.length / 2) * PH;
    pic.forEach((row, j) => { for (let i = 0; i < row.length;) { const q = row[i]; let k = i + 1; while (k < row.length && row[k] === q) k++; if (C[q]) { const p = u0 + (flip ? W - k : i) * PW, e = p + (k - i) * PW, z = z0 - j * PH; if (n) m.yp(at, p, e, z - PH, z, 1, C[q]); else m.xp(at, p, e, z - PH, z, 1, C[q]); } i = k; } });
  }

  // ---------- dust, crumbs and the sounds that come later ----------
  /** One slow puff, blended as a thin veil: in dots, as other dust is, a cloud that stays this long looks like a grid. Fights need theirs more, so this one is left out when the air is full. */
  private hang(x: number, y: number, z: number, c: string, o: any) {
    const g = this.g, A = g.atmos?.p; if (!A?.ps) { g.fx.burst('dust', x, y, z, 1, { sp: 0.3, up: 0.25, s: 0.09, life: 2.6, c }); return; }
    if (this.haze.length >= Math.min(110, A.max * 0.24) || A.ps.length > A.max * 0.55) return; const n = A.ps.length; g.atmos.puff('dust', x, y, z, { c, solid: true, ...o, a: o.a * 0.55 }); if (A.ps.length > n) this.haze.push(A.ps[n]);
  }
  private broke(e: any) {
    const g = this.g, lv = e.lv, p: Piece = e.piece; if (e.stage < 2) return; if (this.list.length) this.clear(p, lv); const up = (lv - g.world.level) * LH, M = MATTER[e.stuff]; if (!this.on || up < 0 || !M || e.stuff === 'glass' || e.stuff === 'hedge') return;
    const c = DUST[e.stuff] || DUST.wood, X = Math.cos(e.a || 0), Y = Math.sin(e.a || 0); for (let i = e.stage > 2 ? 4 : 2; i > 0; i--) this.hang(e.x + R.r(-0.4, 0.4) + X * R.r(-0.5, 0.8), e.y + R.r(-0.4, 0.4) + Y * R.r(-0.5, 0.8), up + R.r(0.4, 1.7), c[i & 1], { vx: X * R.r(0, 1.2) + R.r(-0.4, 0.4), vy: Y * R.r(0, 1.2) + R.r(-0.4, 0.4), vz: R.r(0.05, 0.3), s: 0.35, s1: R.r(1, 1.6), life: R.r(9, 14), a: R.r(0.2, 0.34), delay: R.r(0, 0.5) });
    if (this.trickles.length < 24) this.trickles.push({ x: p.x, y: p.y, z: e.stage > 2 ? 2.25 : 2, d: p.d, t: R.r(3, 5.5), c: M.col, lv });
  }
  private fell(e: any) {
    const g = this.g, w = g.world, up = Math.max(0, e.lv - w.level) * LH, big = e.n > 20; this.keep((s) => !e.tiles.some((t: number[]) => s.lv > t[2] && Math.abs(t[0] - s.x) < 2 && Math.abs(t[1] - s.y) < 2)); this.seen = -1;
    for (let i = big ? 3 : 1, t = g.t + 1.6; i > 0; i--) { t += R.r(0.8, 2.6); const q = R.pick(e.tiles) as number[]; this.later.push({ t, x: q[0] + 0.5, y: q[1] + 0.5, vol: (big ? 1 : 0.7) * (0.55 + i * 0.15) }); }
    if (!this.on || e.lv < w.level) return; const h = e.b || w.building(e.x, e.y), stuff = h ? matterOf(1, null, h) : 'wood', c = [...(DUST[stuff] || DUST.wood), DUST.plaster[1]], n = Math.min(54, 12 + e.n * 1.2);
    for (let i = 0; i < n; i++) { const q = R.pick(e.tiles) as number[], x = q[0] + R.f(), y = q[1] + R.f(), a = Math.atan2(y - e.y, x - e.x) + R.r(-0.5, 0.5), v = R.r(0.3, 3.4); this.hang(x, y, up + R.r(0.2, 2.4), c[i % 3], { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: R.r(0.1, 0.75), s: R.r(0.5, 0.9), s1: R.r(1.7, 2.8), life: R.r(12, 21), a: R.r(0.16, 0.52), delay: R.r(0, 1.4) }); }
  }
  update(dt: number) {
    const g = this.g; if (g.world !== this.world) { if (this.world) this.reset(); this.world = g.world; g.world.onEdge = (x: number, y: number, d: 'n' | 'w', code: number) => this.set({ x, y, d }, code); } if (!g.breaking) { if (this.list.length || this.meshes.size || this.later.length || this.trickles.length) this.reset(); return; }
    if (this.list.length) this.check(); if (this.haze.length) this.haze = this.haze.filter((q) => q.t < q.l);
    if (this.trickles.length) { for (const q of this.trickles) { q.t -= dt; const up = (q.lv - g.world.level) * LH; if (up >= 0 && R.ch(dt * (1.2 + q.t * 1.8))) { const u = R.r(0.1, 0.9); g.fx.burst('wood', q.x + (q.d === 'n' ? u : 0), q.y + (q.d === 'w' ? u : 0), up + q.z, 1, { c: R.pick(q.c), sp: 0.35, up: 0, s: 0.03, life: 0.9 }); } } this.trickles = this.trickles.filter((q) => q.t > 0); }
    if (this.later.length) { for (const q of this.later) if (g.t >= q.t) g.sound.play('wreck.settle', q); this.later = this.later.filter((q) => g.t < q.t); }
  }
}
