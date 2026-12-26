// Engines. Three loops per motor (idle, middle, high) blend by revs, and a pair of low oscillators at the firing rate holds
// the chest bass at any pitch. The foot on the pedal opens the sound up, and lifting it off a big motor makes the exhaust pop.
import { Loop, Mixer, Opt } from './mixer'; import { REC } from './manifest.gen.js';
const R: any = REC, clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** l: the three loops. revs: how fast each of them turns in the version made in code (recipes/engines.js), and the most this motor does. f0..f1 and sub: the low oscillators. pops: how much it spits when the foot comes off */
interface Motor { l: string[]; tune: number; revs: [number, number, number, number]; f0: number; f1: number; sub: number; pops?: number }
const three = (n: string) => ['engine.' + n, `engine.${n}.mid`, `engine.${n}.high`];
export const MOTORS: Record<string, Motor> = {
  wagon: { l: three('wagon'), tune: 1, revs: [850, 2200, 4200, 5000], f0: 28, f1: 84, sub: 0.32 }, muscle: { l: three('muscle'), tune: 1, revs: [680, 2000, 4100, 5300], f0: 23, f1: 88, sub: 0.55, pops: 1 }, truck: { l: three('truck'), tune: 1, revs: [620, 1400, 2500, 2900], f0: 21, f1: 58, sub: 0.48 },
  cruiser: { l: three('cruiser'), tune: 1, revs: [800, 2100, 3900, 4700], f0: 22, f1: 66, sub: 0.45, pops: 0.7 }, dirt: { l: three('dirt'), tune: 1, revs: [1500, 4200, 7800, 9200], f0: 38, f1: 120, sub: 0.18, pops: 0.35 }, bus: { l: three('truck'), tune: 0.8, revs: [620, 1400, 2500, 2700], f0: 18, f1: 46, sub: 0.6 },
  electric: { l: ['engine.electric', 'engine.electric', 'engine.electric'], tune: 1, revs: [900, 900, 900, 3600], f0: 30, f1: 72, sub: 0.19 },
};
export const MOTOR_OF: Record<string, string> = { dirtbike: 'dirt', cruiser: 'cruiser', wagon: 'wagon', pickup: 'truck', camper: 'truck', jeep: 'truck', bus: 'bus', muscle: 'muscle', classic: 'muscle' };
export class Engine extends Loop {
  private lay: { g: GainNode; s: AudioBufferSourceNode | null }[] = []; private osc: OscillatorNode[] = []; private sg!: GainNode; private tr!: GainNode; private open!: BiquadFilterNode; private lfo!: OscillatorNode; M!: Motor; private drawn = false; private x = 0; private load = 0; private last = 0; private popT = 0;
  constructor(m: Mixer, name: string, motor: string) { super(m, name, { ...m.def('engine.' + (motor === 'bus' ? 'truck' : motor)), bus: 'low', r: 120 }); this.M = MOTORS[motor]; this.drawn = !this.M.l.some((id) => R[id]); this.build(); }
  protected async begin() {}
  private build() {
    const c = this.m.ctx, M = this.M; this.sg = c.createGain(); this.sg.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; for (const [k, t] of [[1, 'sawtooth'], [0.5, 'triangle']] as any) { const o = c.createOscillator(); o.type = t; o.frequency.value = M.f0 * k; o.detune.value = k === 1 ? 6 : -4; o.connect(lp); o.start(); this.osc.push(o); }
    this.tr = c.createGain(); this.tr.gain.value = 0.8; this.lfo = c.createOscillator(); this.lfo.frequency.value = M.f0 / 4; const lg = c.createGain(); lg.gain.value = 0.2; this.lfo.connect(lg); lg.connect(this.tr.gain); this.lfo.start(); lp.connect(this.tr); this.tr.connect(this.sg); this.sg.connect(this.g);
    this.open = c.createBiquadFilter(); this.open.type = 'highshelf'; this.open.frequency.value = 700; this.open.gain.value = 0; this.open.connect(this.f);
    M.l.forEach(async (id, i) => {
      const g = c.createGain(); g.gain.value = 0; g.connect(this.open); const L: any = { g, s: null }; this.lay[i] = L; if (i && M.l[i - 1] === id) return; let b: any = null, a = 0, e = 0;
      if (R[id]) { b = await this.m.rec(R[id].k[0], this.m.file(R[id], id), 32000); a = 0.06; e = 0.06 + R[id].d[0]; } if (!b && (!i || this.drawn)) { const f = this.m.def(id); if (f?.s) { b = await this.m.syn(f.id, 0); a = 0; e = b?.duration || 0; } }
      if (!b || this.dead) return; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = a; s.loopEnd = e; s.connect(g); s.start(0, a + Math.random() * Math.max(0, e - a - 0.1)); L.s = s;
    });
  }
  set(o: Opt) {
    const p = o.pitch || 0.55; super.set({ ...o, pitch: 1 }); if (!this.M) return; const t = this.m.now, x = clamp((p - 0.55) / 1.15), M = this.M, dt = t - this.last, near = o.dop || 1;
    // no game says how far the pedal is down, but rising revs do
    if (dt > 0.02) { const v = (x - this.x) / dt; this.load += (clamp(0.35 + v * 1.6 + x * 0.25) - this.load) * (1 - Math.exp(-dt / 0.12)); if (M.pops && v < -0.35 && x > 0.3 && t > this.popT && dt < 0.3) { this.popT = t + 0.09 + Math.random() * 0.4; if (Math.random() < M.pops) this.m.play('engine.pop', { x: o.x, y: o.y, vol: (o.vol ?? 1) * (0.4 + Math.random() * 0.7), pitch: 0.8 + Math.random() * 0.5 }); } this.x = x; this.last = t; }
    const have = this.lay.map((l) => !!l?.s), n = M.revs, revs = n[0] + (n[3] - n[0]) * Math.pow(x, 1.12); let tri = [clamp(1 - x / 0.42), clamp(1 - Math.abs(x - 0.45) / 0.45), clamp((x - 0.5) / 0.4)], rate = [0.92 + x * 1.1, 0.62 + x * 0.85, 0.55 + x * 0.62];
    if (this.drawn) { const a = Math.log(revs / n[0]) / Math.log(n[1] / n[0] || 2), b = Math.log(revs / n[1]) / Math.log(n[2] / n[1] || 2); tri = a < 1 ? [1 - a, a, 0] : [0, clamp(1 - b), clamp(b)]; rate = [revs / n[0], revs / n[1], revs / n[2]]; }
    if (M.l[1] === M.l[2]) { tri[1] = Math.max(tri[1], tri[2]); tri[2] = 0; } if (M.l[0] === M.l[1]) { tri[0] = 1; tri[1] = 0; }
    if (!have[2]) { tri[1] = Math.max(tri[1], tri[2]); tri[2] = 0; } if (!have[1]) { tri[0] = Math.max(tri[0], tri[1]); tri[1] = 0; } const w = [0.9, 1, 1.05], push = this.drawn ? 1 + this.load * 0.6 + x * 0.45 : 1;
    if (this.drawn) this.open.gain.setTargetAtTime(-9 + this.load * 14, t, 0.08);
    this.lay.forEach((l, i) => { if (!l) return; l.g.gain.setTargetAtTime(Math.sqrt(tri[i]) * w[i] * push, t, 0.07); l.s?.playbackRate.setTargetAtTime(clamp(rate[i] * M.tune * near, 0.15, 4), t, 0.05); }); const f = (M.f0 + (M.f1 - M.f0) * x) * near; this.osc[0].frequency.setTargetAtTime(f, t, 0.05); this.osc[1].frequency.setTargetAtTime(f / 2, t, 0.05); this.lfo.frequency.setTargetAtTime(f / 4, t, 0.05); this.sg.gain.setTargetAtTime(M.sub * (0.75 + x * 0.4) * (this.drawn ? 0.6 : 1), t, 0.08); // loops made in code have bass of their own
  }
  stop(tc = 0.18) { super.stop(tc); setTimeout(() => { for (const o of [...this.osc, this.lfo]) try { o.stop(); } catch {} for (const l of this.lay) try { l?.s?.stop(); } catch {} }, tc * 6000); }
}
