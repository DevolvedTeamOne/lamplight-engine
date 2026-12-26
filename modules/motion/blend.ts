// From one pose to the next without a jump. A body keeps what was drawn last. When the reason for its pose changes, the difference to the new one is kept as well,
// and fades. A pose that only moves, such as a stride or a swing, passes through untouched and is never late. Only numbers here, so it runs under node.
import type { Pose } from '../../src/rig';
import { clamp, damp } from '../../src/util';

/** how long it takes, in seconds: from pose to pose, and into or out of a blow, which has to be there in time */ export const FADE = .18, SNAP = .06;
/** where things are in a row of numbers: hands, weapon, how much each hand does what it is told, then the body */
export const HR = 0, HL = 3, WD = 6, KR = 9, KL = 10, LEAN = 11, TW = 12, HEAD = 13, CROUCH = 15, SIT = 16, TILT = 17, REACH = 19, N = 21;
/** more than this in one frame is a jump and not a movement */ const JUMP = [.16, .16, .16, .16, .16, .16, .5, .5, .5, .4, .4, .14, .22, .3, .3, .2, .2, .16, .16, .15, .15];
const DOWN = [.5, -.05, -.8];

export class Blend {
  raw = new Float32Array(N); shown = new Float32Array(N); off = new Float32Array(N); t = 9; d = FADE; k0: any; k1: any; k2: any; k3 = 0; live = false; /** 0 to 1: the run, which is on or off in the game */ run = 0;
  // what is handed to the drawing. Kept, so that a frame makes nothing new
  hr = [0, 0, 0]; hl = [0, 0, 0]; wd = [0, 0, 0]; head: [number, number] = [0, 0]; tilt: [number, number] = [0, 0]; reach: [number, number] = [0, 0];

  private read(s: Pose) {
    const r = this.raw; if (s.hr) { r[0] = s.hr[0]; r[1] = s.hr[1]; r[2] = s.hr[2]; r[KR] = 1; } else r[KR] = 0; if (s.hl) { r[3] = s.hl[0]; r[4] = s.hl[1]; r[5] = s.hl[2]; r[KL] = 1; } else r[KL] = 0;
    const w = s.wd || DOWN; r[6] = w[0]; r[7] = w[1]; r[8] = w[2]; r[LEAN] = s.lean || 0; r[TW] = s.tw || 0; const h = s.head; r[13] = h ? h[0] : 0; r[14] = h ? h[1] : 0; r[CROUCH] = s.crouch || 0; r[SIT] = s.sit || 0;
    const t = s.tilt; r[17] = t ? t[0] : 0; r[18] = t ? t[1] : 0; const f = s.reach; r[19] = f ? f[0] : 0; r[20] = f ? f[1] : 0;
  }
  /** Goes on by dt and changes the pose s to what is to be drawn. a, b, c, n: why it stands like this; another value starts a blend. blow: a strike, which moves far in one frame and means it */
  step(s: Pose, dt: number, a: any, b: any, c: any, n: number, blow: boolean) {
    const r = this.raw, w = this.shown, o = this.off, was = this.live; if (!was) { this.read(s); w.set(r); this.t = 9; this.live = true; this.k0 = a; this.k1 = b; this.k2 = c; this.k3 = n; this.run = s.run || 0; return; }
    let turn = a !== this.k0 || b !== this.k1 || c !== this.k2 || n !== this.k3;
    if (!turn && !blow) { // the same reason, but the pose has jumped: somebody else moved it
      const p = r, h = s.hr, l = s.hl; if (h ? p[KR] < .5 || far(p, 0, h) : p[KR] > .5) turn = true; else if (l ? p[KL] < .5 || far(p, 3, l) : p[KL] > .5) turn = true;
      else if (Math.abs((s.crouch || 0) - p[CROUCH]) > JUMP[CROUCH] || Math.abs((s.sit || 0) - p[SIT]) > JUMP[SIT] || Math.abs((s.lean || 0) - p[LEAN]) > JUMP[LEAN] || Math.abs((s.head ? s.head[0] : 0) - p[HEAD]) > JUMP[HEAD]) turn = true;
    }
    this.read(s); this.t += dt; if (turn) {
      this.k0 = a; this.k1 = b; this.k2 = c; this.k3 = n; this.t = dt; this.d = blow ? SNAP : FADE; for (let i = 0; i < N; i++) o[i] = w[i] - r[i];
      // a hand that swung free comes from its swing, not from where it was told to be long ago
      if (w[KR] < .02) o[0] = o[1] = o[2] = 0; if (w[KL] < .02) o[3] = o[4] = o[5] = 0;
    }
    const run = s.run || 0; if (run !== this.run) { this.run = Math.abs(run - this.run) < .01 ? run : damp(this.run, run, 11, dt); const G = s.gait; if (G) { const k = (.34 + this.run * .1) / (.34 + run * .1); G.st *= k; G.on = clamp(G.on * k, .16, .62); } s.run = this.run; }
    if (this.t >= this.d) { w.set(r); return; }
    const u = this.t / this.d, f = (1 - u) * (1 - u) * (1 + 2 * u); for (let i = 0; i < N; i++) w[i] = r[i] + o[i] * f; this.write(s);
  }
  private write(s: Pose) {
    const w = this.shown; if (w[KR] > .001) { s.hr = put(this.hr, w, 0); s.hrK = w[KR]; } if (w[KL] > .001) { s.hl = put(this.hl, w, 3); s.hlK = w[KL]; } s.wd = put(this.wd, w, 6); s.lean = w[LEAN]; s.tw = w[TW]; s.crouch = w[CROUCH]; s.sit = w[SIT];
    this.head[0] = w[13]; this.head[1] = w[14]; s.head = this.head; this.tilt[0] = w[17]; this.tilt[1] = w[18]; s.tilt = this.tilt; this.reach[0] = w[19]; this.reach[1] = w[20]; s.reach = this.reach;
  }
}
const far = (p: Float32Array, i: number, h: number[]) => Math.abs(h[0] - p[i]) > JUMP[i] || Math.abs(h[1] - p[i + 1]) > JUMP[i] || Math.abs(h[2] - p[i + 2]) > JUMP[i];
const put = (o: number[], w: Float32Array, i: number) => { o[0] = w[i]; o[1] = w[i + 1]; o[2] = w[i + 2]; return o; };
