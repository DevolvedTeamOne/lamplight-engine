// Makes room: while somebody speaks, the music gives up the range of the voice; while engines and blasts push, it gives up the bass; and next to a big noise it steps back.
export interface Buses { ctx: BaseAudioContext; bus: Record<string, GainNode> }
const dbOf = (a: AnalyserNode, d: Float32Array<ArrayBuffer>) => { a.getFloatTimeDomainData(d); let e = 0; for (const v of d) e += v * v; return 10 * Math.log10(e / d.length + 1e-9); };

export class Room {
  /** the music goes in here */ in: GainNode; private mid: BiquadFilterNode; private low: BiquadFilterNode; private tone: BiquadFilterNode; private out: GainNode; private ears: Record<string, AnalyserNode> = {}; private buf = new Float32Array(1024); private t = 0; private words = 0;
  /** dB of the last look, for tests: what the voice, the bass and the effects are doing */ hears = { voice: -90, low: -90, sfx: -90 }; /** how much the music gives way now, in dB */ gives = { mid: 0, low: 0, all: 0 };
  /** the player's side of it: 1 as written. A menu, a talk or a radio nearby makes it less */ level = 1; /** 0 dark, 1 open. Night, fog and rain take treble off calm music */ bright = 1;
  constructor(private m: Buses) {
    const c = m.ctx, F = (t: BiquadFilterType, f: number, q = 0.7) => { const n = c.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; return n; };
    this.in = c.createGain(); this.mid = F('peaking', 1700, 0.55); this.low = F('lowshelf', 130); this.tone = F('lowpass', 20000, 0.3); this.out = c.createGain(); this.in.connect(this.mid); this.mid.connect(this.low); this.low.connect(this.tone); this.tone.connect(this.out); this.out.connect(m.bus.music);
    for (const k of ['voice', 'low', 'sfx']) { const a = c.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = 0; m.bus[k].connect(a); this.ears[k] = a; }
  }
  /** somebody speaks in text only, for so many seconds: the music steps back a little */ speech(secs: number) { this.words = Math.max(this.words, secs); }
  tick(dt: number) {
    this.words -= dt; if ((this.t -= dt) > 0) return; this.t = 0.05; const c = this.m.ctx.currentTime, H = this.hears, G = this.gives; for (const k of ['voice', 'low', 'sfx'] as const) { const v = dbOf(this.ears[k], this.buf); H[k] = v > H[k] ? v : H[k] + (v - H[k]) * 0.12; }
    const up = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a))), voice = up(H.voice, -52, -34), low = up(H.low, -40, -20), sfx = up(H.sfx, -24, -12); G.mid = -9 * voice - (this.words > 0 ? 3 : 0); G.low = -9 * low; G.all = -Math.max(3 * voice, 4 * sfx, this.words > 0 ? 2.5 : 0);
    const set = (p: AudioParam, v: number, was: number) => p.setTargetAtTime(v, c, v < was ? 0.05 : 0.35); set(this.mid.gain, G.mid, this.mid.gain.value); set(this.low.gain, G.low, this.low.gain.value); this.out.gain.setTargetAtTime(Math.pow(10, G.all / 20) * this.level, c, 0.12); this.tone.frequency.setTargetAtTime(20000 * Math.pow(0.16, 1 - this.bright), c, 0.8);
  }
}
