// Walls and floors that age and get wet. A game turns it on with `g.patina = {}` in prepare; null, the start value, is the world as it was.
// What a surface does is in skins.ts, how it looks in glsl.ts, and which face is how old is asked while a chunk is built (World.wearOf). README.md has the rest.
import type { Building, Patina } from '../api';
import { T, PAINTED } from '../tex'; import { SURFACES } from '../../game/art'; import type { Gfx } from '../gfx'; import { clamp, hash, noise } from '../util'; import { skinSheet, wearSheet } from './skins'; import { staticFS, groundFS } from './glsl';

/** 40 seconds of rain soak a wall, 4 minutes dry it. Damp takes a day of the game either way */ const SOAK = 1 / 40, DRY = 1 / 240, DAMP = 1 / 24;
/** ground that keeps a wall damp */ const SOIL = new Set(['grass', 'dirt', 'mud', 'water', 'moss', 'leaflitter', 'crop'].map((n) => T[n]));
/** made once for the card, whichever game is on */ let wear: Uint8Array | null = null, made: { gl: any; t: WebGLTexture; n: WebGLTexture; skins: Uint8Array } | null = null, /** the game in the picture: the plug outlives the one that put it in */ now: Aged | null = null;
export class Aged {
  /** false: drawn as without it, to compare. Costs no waiting */ show = true;
  private p: Patina | null = null; private ages = new Map<string, number>(); private skins: Uint8Array | null = null; private plugged: Gfx | null = null; private world: any = null; private flags: any = null; /** the hour it last looked, counted from day 0 */ private then = 0;
  /** how wet the walls are and how damp the place is, 0 to 1 */ soak = 0; damp = .4;
  constructor(private g: any) {}
  /** the settings changed, null: off. Every chunk is built again, a few in each frame */
  use(p: Patina | null): void {
    const was = this.p, n = (v: number | undefined, d: number) => (Number.isFinite(v) ? v! : d); this.p = p && { ...p, age: n(p.age, .35), damp: n(p.damp, .4), depth: n(p.depth, 1), shine: n(p.shine, 1) }; this.ages.clear(); if (was && this.p) this.damp = clamp(this.damp + (this.p.damp! - was.damp!) * .75); if (p) { const S = SURFACES.map((s) => [s[0], s[2] || s[0]] as [string, string]); this.skins = skinSheet(S, p.skins, PAINTED); } if (was || p) this.hand(true);
  }
  /** gives the world the question it asks while it builds, and has the chunks that stand already built again */
  private hand(again: boolean) { const w = this.g.world; if (!w) return; this.world = w; w.wearOf = this.p ? this.wearOf : undefined; if (again && w.meshes?.size) w.queue = [...new Set([...w.queue, ...w.meshes.keys()])]; }
  /** how old a house is, 0 new to 1 forgotten: the game says so, or the house does, or it is picked from its number */
  age(b: Building | null, x: number, y: number, lv = 0): number {
    const p = this.p; if (!p) return 0; const own = p.ageOf?.(b, x, y, lv); if (Number.isFinite(own)) return clamp(own!); if (Number.isFinite(b?.age)) return clamp(b!.age!); const k = b ? 'b' + b.id : (x >> 3) + ',' + (y >> 3); let a = this.ages.get(k);
    if (a === undefined) { if (this.ages.size > 4000) this.ages.clear(); this.ages.set(k, a = clamp(p.age! + ((b ? hash(b.id, 11, 71) : hash(x >> 3, y >> 3, 71)) - .5) * .5)); } return a;
  }
  /** 0 to 127, see World.wearOf: 0 to 15 the age, 64 damp. What hangs over a face or is beside it (16, 32) only the mesh knows */
  private wearOf = (b: Building | null, x: number, y: number, z0: number, _z1: number): number => {
    const w = this.g.world, a = Math.round(this.age(b, x, y, w.cur) * 15); let damp = 0; if (z0 > 2.4 && b) return a | (hash(b.id, 12, 71) < this.p!.damp! + .1 ? 64 : 0); // a roof
    if (z0 < .5 && !w.cur && noise(x / 6, y / 6, 73) < .25 + this.p!.damp! * .9) for (const [i, j] of [[0, 0], [-1, 0], [0, -1], [0, 1], [1, 0]]) { const k = w.idx(x + i, y + j); if (k >= 0 && !(w.fl[k] & 1) && SOIL.has(w.mat[k])) { damp = 64; break; } }
    return a | damp;
  };
  /** once a frame from compose() */
  scene(dt: number): void {
    now = this; const g = this.g, p = this.p; if (!p) return; const F = g.flags, W = g.weather, gfx: Gfx = g.gfx, clock = (g.day || 0) * 24 + g.hour; if (g.world !== this.world) this.hand(true);
    // another game was started or loaded: what it knows, or what the weather says
    if (F !== this.flags) { this.flags = F; this.then = Number.isFinite(F['patina.at']) ? F['patina.at'] : clock; const n = (k: string, d: number) => (Number.isFinite(F[k]) ? clamp(F[k]) : d); this.soak = n('patina.soak', clamp(W.wet || 0)); this.damp = n('patina.damp', clamp(p.damp! * .75 + (W.wet || 0) * .25)); }
    /* rain soaks also where a script holds the weather and forgets the streets */ const to = clamp(Math.max(W.wet || 0, W.rain > .1 ? .5 + W.rain : 0)), home = clamp(p.damp! * .75 + to * .5); /* who sleeps till morning finds the walls as eight hours leave them */ /* a cutscene that plays at another hour takes no time */ const hours = g.cut ? 0 : clamp(clock - this.then, 0, 48), secs = hours > .2 ? hours / (g.hourRate || 1 / 75) : dt; if (!g.cut) this.then = clock; F['patina.at'] = Math.round(this.then * 100) / 100; this.soak += clamp(to - this.soak, -secs * DRY, secs * SOAK); this.damp += clamp(home - this.damp, -hours * DAMP, hours * DAMP); F['patina.soak'] = Math.round(this.soak * 1000) / 1000; F['patina.damp'] = Math.round(this.damp * 1000) / 1000;
    if (gfx && this.plugged !== gfx) { this.plugged = gfx; gfx.plug({ def: 'PATINA', staticFS: staticFS(T.brick, T.plain), ground: groundFS, bind: (_pass, u, G) => (now || this).bind(u, G) }); }
  }
  /** Sets both pictures and the numbers. With `show` off or no settings the shader answers "as ever" at its first line. */
  private bind(u: any, G: Gfx) {
    const gl = G.gl, p = this.p, s = (this.skins ||= skinSheet([])); let m = made; const send = (t: WebGLTexture, w: number, h: number, d: Uint8Array) => { gl.activeTexture(gl.TEXTURE0 + 21); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); G.nearest(gl.TEXTURE_2D, gl.REPEAT); };
    if (!m || m.gl !== gl) { m = made = { gl, t: gl.createTexture()!, n: gl.createTexture()!, skins: s }; send(m.n, 256, 256, (wear ||= wearSheet())); send(m.t, 256, 3, s); } else if (m.skins !== s) { m.skins = s; send(m.t, 256, 3, s); }
    G.bind(u, 'uPatT', 21, m.t); G.bind(u, 'uPatN', 22, m.n); gl.uniform4f(u.uPat, p && this.show ? 1 : 0, this.soak, this.damp, G.level > 2 ? 1 : 0); gl.uniform4f(u.uPatK, clamp(p?.age || 0), Math.max(0, p?.shine || 0), clamp(p?.depth || 0, 0, 2), p?.shuffle === false ? 0 : 1);
  }
}
