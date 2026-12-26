// Plays what the composer writes: a little ahead of time, on the exact beat, through one channel for each layer and one room for all.
import { CALM_BARS, Composer } from './compose';
import type { Finish, Heat, Layer, Note, Sting, Style, Theme } from './types';

/** What the player needs from a mixer. The one in modules/sound has it. */
export interface Deck { ctx: BaseAudioContext; /** the made or recorded sound, or null while it is being made */ made(id: string, v?: number): AudioBuffer | null; /** the same as a promise */ need(id: string, v?: number): Promise<AudioBuffer | null>; /** which sound plays a note, and how much faster */ note(inst: string, midi: number): { id: string; rate: number } | null; held(inst: string): boolean; /** its lowest and highest note */ range(inst: string): [number, number]; /** where a loop starts and ends inside its sound */ span(id: string, b: AudioBuffer): [number, number] }
const dB = (v: number) => Math.pow(10, v / 20), clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
interface Sounding { g: GainNode; s: AudioBufferSourceNode; end: number; hold: boolean; layer: string }

/** the echo of a room of the size you like: noise that dies away, darker towards the end, never the same left and right */
function roomOf(c: BaseAudioContext, secs: number) {
  const sr = c.sampleRate, n = Math.ceil(sr * (secs * 1.1 + 0.03)), b = c.createBuffer(2, n, sr), pre = Math.floor(sr * 0.018); let e = 0, h = 12345;
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let z = 0; for (let i = pre; i < n; i++) { const t = (i - pre) / sr; h = (Math.imul(h, 1103515245) + 12345) | 0; const w = h / 2147483648; z += (w - z) * clamp(0.75 - (t / secs) * 0.6, 0.08, 1); d[i] = z * Math.pow(10, (-3 * t) / secs) * Math.min(1, t / 0.006); } let m = 0; const k = 1 - 6.283 * 160 / sr; let y = 0, x0 = 0; for (let i = 0; i < n; i++) { y = k * (y + d[i] - x0); x0 = d[i]; d[i] = y; m += y * y; } e += m; }
  const g = 1 / Math.sqrt(e / 2); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= g; } return b;
}
const rooms = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>();

export class Player {
  comp: Composer; /** playing bars right now */ on = false; /** what it is doing, for tests and tools */ log: { t: number; bar: number; heat: Heat; bpm: number }[] = [];
  /** told about every note as it is planned: at which second it sounds */ heard: ((n: Note, at: number, secs: number) => void) | null = null;
  readonly out: GainNode; private dry: GainNode; private wet: GainNode; private echo: ConvolverNode; private chans = new Map<string, { g: GainNode; send: GainNode; p: StereoPannerNode }>(); private live: Sounding[] = []; private loops = new Map<string, { s: AudioBufferSourceNode; g: GainNode }>();
  private plan: { at: number; secs: number; n: Note }[] = []; /** when the next bar begins */ private nextBar = 0; private start = 0; private bpm = 90; private want: Heat | null = null; private ending: { how: Finish; at: number } | null = null; /** free from here on */ private busy = 0; private warmed = '';
  /** a song of its own speed, for radios */ tempo = 0; /** it plays songs, so hot music ends after `bars` too */ song = false; private turn: Record<string, number> = {}; /** the piece ends by itself after these many bars, 0 never */ bars = CALM_BARS; /** called when the last note of an ending is planned */ over: ((how: Finish, until: number) => void) | null = null;
  constructor(public deck: Deck, to: AudioNode, public style: Style, theme: Theme, shift = 0) {
    const c = deck.ctx; this.comp = this.writer(style, theme, shift); this.out = c.createGain(); this.dry = c.createGain(); this.wet = c.createGain(); this.echo = c.createConvolver(); this.dry.connect(this.out); this.echo.connect(this.wet); this.wet.connect(this.out); this.out.connect(to); this.setRoom();
  }
  private writer(style: Style, theme: Theme, shift: number) { const C = new Composer(style, theme, shift); C.reach = (i) => this.deck.range(i); return C; }
  get now() { return this.deck.ctx.currentTime; } get heat() { return this.comp.heat; } /** an ending is on its way */ get closing() { return !!this.ending; } get theme() { return this.comp.theme; }
  private setRoom() { const c = this.deck.ctx, [secs, k] = this.style.room; let m = rooms.get(c); if (!m) rooms.set(c, (m = new Map())); let b = m.get(secs); if (!b) { b = roomOf(c, secs); m.set(secs, b); } this.echo.buffer = b; this.wet.gain.value = k * 2; }
  /** another band or another tune, from the next piece on. Whatever plays now is faded out */
  change(style: Style, theme: Theme, shift = 0) { if (style === this.style && theme === this.theme && shift === this.comp.shift) return; const was = this.style; this.style = style; const h = this.comp.heat, seed = this.comp.seed + 1; const tags = this.comp.tags; this.comp = this.writer(style, theme, shift); this.comp.tags = tags; this.comp.begin(h, seed); if (was !== style) { for (const ch of this.chans.values()) { const g = ch.g; g.gain.setTargetAtTime(0, this.now, 0.4); setTimeout(() => { try { g.disconnect(); ch.p.disconnect(); ch.send.disconnect(); } catch { /* gone */ } }, 4000); } this.chans.clear(); this.stopLoops(0.4); this.setRoom(); } this.warmed = ''; }

  /** which sounds a layer needs, so they are made before they are heard */
  private sounds(heat: Heat): string[] {
    const out = new Set<string>(), C = this.writer(this.style, this.theme, this.comp.shift), H = heat; C.tags = this.comp.tags; C.begin(H, 1); for (let i = 0; i < 32; i++) for (const n of C.next()) this.idOf(n, out); if (H >= 3) for (const n of C.finish('won').notes) this.idOf(n, out); else for (const n of C.finish('rest').notes) this.idOf(n, out); for (const l of this.style.layers) if (l.part.k === 'loop' && l.on[0] <= H && l.on[1] >= H) out.add(l.part.sound); return [...out];
  }
  private idOf(n: Note, to: Set<string>) { if (n.id.startsWith('drum.')) to.add(n.id); else { const q = this.deck.note(n.id, n.m); if (q) to.add(q.id); } }
  /** Makes the sounds of this style in the background, calm ones first and one at a time, so the sounds of the game are never kept waiting. Resolves when `heat` is ready. */
  async warm(heat: Heat = 0) { const key = this.style.name + this.theme.key + this.comp.shift + this.theme.scale + heat; if (this.warmed.includes(key)) return; this.warmed += key; for (const id of this.sounds(heat)) await this.deck.need(id); }
  /** nothing plays and nothing rings */ get idle() { return !this.on && this.now > this.busy; }
  /** everything this style may need, a fight first: that one cannot wait */ async prepare() { const s = this.style, t = this.theme; for (const h of [3, 0, 2, 1, 4] as Heat[]) { if (this.style !== s || this.theme !== t) return; await this.warm(h); } }
  /** seconds one beat takes */ get beat() { return 60 / this.bpm; }

  /** Start a piece, or change how hot it is. Up is quick, on the next beat; down waits for the end of the line. */
  play(heat: Heat, delay = 0.08, bar = 0) {
    if (!this.on) { this.on = true; this.ending = null; this.comp.begin(heat, this.comp.seed + 1); this.comp.bar = bar; this.bpm = this.tempo || this.style.bpm[heat]; this.want = null; this.nextBar = this.start = Math.max(this.now + delay, this.busy > this.now + 0.4 && heat < 2 ? this.busy : 0); this.warm(heat); return; }
    if (heat === this.comp.heat) { this.want = null; return; } this.want = heat; this.warm(heat);
    if (heat > this.comp.heat && heat >= 2) { // cut in on the beat
      const b = this.beat, now = this.now + 0.06, k = Math.ceil((now - this.start) / b), at = Math.max(now, this.start + k * b); if (at < this.nextBar - 0.01 || this.nextBar > at + b) this.cutAt(at);
    }
  }
  private cutAt(at: number) { this.plan = this.plan.filter((p) => p.at < at - 0.01); this.nextBar = at; for (const l of this.live) if (l.end > at) this.letGo(l, at, 0.09); }
  private letGo(l: Sounding, at: number, tc: number) { try { l.g.gain.cancelScheduledValues(at); l.g.gain.setTargetAtTime(0, at, tc); l.s.stop(at + tc * 8); } catch { /* over */ } l.end = Math.min(l.end, at); }
  /** Bring it to an end: on the next bar, or on the next beat when it has to be quick. */
  finish(how: Finish) { if (this.ending) return; if (!this.on) { if (how === 'down') { this.on = true; this.bpm = 60; this.nextBar = this.start = this.now + 0.3; this.ending = { how, at: this.nextBar }; } return; } let at = this.nextBar; if (how !== 'rest') { const b = this.beat, now = this.now + 0.08; at = Math.max(now, this.start + Math.ceil((now - this.start) / b) * b); if (at < this.nextBar - 0.01) this.cutAt(at); else at = this.nextBar; } this.ending = { how, at }; }
  /** Silence, now. */
  stop(tc = 0.4) { this.on = false; this.want = null; this.ending = null; this.plan = []; const t = this.now; for (const l of this.live) this.letGo(l, t, tc); this.live = []; this.stopLoops(tc); this.busy = 0; }
  private stopLoops(tc: number) { const t = this.now; for (const l of this.loops.values()) { l.g.gain.setTargetAtTime(0, t, tc); try { l.s.stop(t + tc * 8); } catch { /* over */ } } this.loops.clear(); }
  /** A short signal, on the next eighth when something plays, at once when not. */
  sting(kind: Sting, vol = 1) { const b = this.on ? this.beat : 60 / 100, now = this.now + 0.03, at = this.on && now > this.start ? this.start + Math.ceil((now - this.start) / (b / 2)) * (b / 2) : now; for (const n of this.comp.sting(kind, this.on)) { const p = { at: at + n.t * b, secs: n.d * b, n: { ...n, v: n.v * vol } }; this.plan.push(p); this.deck.need(n.id.startsWith('drum.') ? n.id : this.deck.note(n.id, n.m)?.id || ''); } this.plan.sort((a, c) => a.at - c.at); return at; }

  /** Call it every frame. `ahead` is how many seconds are planned in advance. */
  tick(ahead = 0.32) {
    const t = this.now; if (this.on && t > this.nextBar + 0.6) { this.plan = this.plan.filter((p) => p.at > t); this.nextBar = this.start = t + 0.1; } // the page was asleep: go on with a fresh bar
    while (this.on && this.nextBar < t + ahead) this.bar();
    let i = 0; for (; i < this.plan.length && this.plan[i].at < t + ahead; i++) { const p = this.plan[i]; if (p.at > t - 0.05) this.sound(p.n, p.at, p.secs); } if (i) this.plan.splice(0, i); if (this.live.length > 40) this.live = this.live.filter((l) => l.end > t);
  }
  private bar() {
    const at = (this.start = this.nextBar), C = this.comp; if (this.ending && at >= this.ending.at - 0.02) { const how = this.ending.how, f = C.finish(how); this.ending = null; this.on = false; if (how === 'down') this.bpm = 58; if (how === 'away') this.bpm *= 0.9; for (const l of this.live) if (l.end > at) this.letGo(l, at, 0.12); this.stopLoops(0.15); this.push(f.notes, at); this.busy = at + f.beats * this.beat; this.over?.(how, this.busy); return; }
    if (this.want !== null && (this.want > C.heat || C.bar % 4 === 0 || C.heat - this.want > 1)) { const up = this.want > C.heat; C.begin(this.want, C.seed + 1); this.want = null; if (up && C.heat >= 3) this.push([{ t: 0, d: 1, id: 'drum.crash', m: 0, v: 0.8, layer: 'end', ring: true }, { t: 0, d: 1, id: 'drum.boom', m: 0, v: 0.8, layer: 'end', ring: true }], at); }
    this.bpm = this.tempo || this.style.bpm[C.heat]; const first = C.bar % 8 === 0 && C.heat >= 3 && C.bar > 0; this.log.push({ t: at, bar: C.bar, heat: C.heat, bpm: this.bpm }); if (this.log.length > 400) this.log.shift(); this.tapes(at); const N = C.next(); if (first) N.push({ t: 0, d: 1, id: 'drum.crash', m: 0, v: 0.5, layer: 'end', ring: true }); this.push(N, at); this.nextBar = at + C.beats * this.beat;
    if ((C.heat === 0 || this.song) && this.bars && C.bar >= this.bars && !this.ending) this.ending = { how: 'rest', at: this.nextBar };
  }
  private push(L: Note[], at: number) { const b = this.beat, loose = this.style.loose || 0; for (const n of L) this.plan.push({ at: Math.max(at, at + n.t * b + (n.t && n.layer !== 'end' ? (Math.random() - 0.5) * loose : 0)), secs: n.d * b, n }); this.plan.sort((a, c) => a.at - c.at); }
  /** recordings that belong to this heat start on the bar and run along */
  private tapes(at: number) {
    const C = this.comp; for (const l of this.style.layers) { if (l.part.k !== 'loop') continue; const p = l.part, go = C.heat >= l.on[0] && C.heat <= l.on[1], have = this.loops.get(l.id), len = p.bars * C.beats * this.beat; if (!go) { if (have) { have.g.gain.setTargetAtTime(0, at, 0.25); try { have.s.stop(at + 2.5); } catch { /* over */ } this.loops.delete(l.id); } continue; } if (have) continue; const b = this.deck.made(p.sound); if (!b) continue;
      const s = this.deck.ctx.createBufferSource(), g = this.deck.ctx.createGain(); [s.loopStart, s.loopEnd] = this.deck.span(p.sound, b); s.buffer = b; s.loop = true; s.loopEnd = Math.min(s.loopEnd, s.loopStart + len); g.gain.value = dB(l.vol); s.connect(g); g.connect(this.chan(l.id).g); s.start(at, s.loopStart + ((C.bar % p.bars) * C.beats * this.beat) % (s.loopEnd - s.loopStart)); this.loops.set(l.id, { s, g }); }
  }
  private chan(id: string) {
    let q = this.chans.get(id); if (q) return q; const c = this.deck.ctx, l: Partial<Layer> = this.style.layers.find((x) => x.id === id) || { vol: id === 'end' ? -4 : -3, room: 0.55 }; q = { g: c.createGain(), send: c.createGain(), p: c.createStereoPanner() }; q.g.gain.value = l.part?.k === 'loop' ? 1 : dB(l.vol ?? 0); q.p.pan.value = l.pan || 0; q.send.gain.value = l.room ?? 0.2; q.g.connect(q.p); q.p.connect(this.dry); q.p.connect(q.send); q.send.connect(this.echo); this.chans.set(id, q); return q;
  }
  private sound(n: Note, at: number, secs: number) {
    const D = this.deck, c = D.ctx, drum = n.id.startsWith('drum.'), q = drum ? { id: n.id, rate: 1 } : D.note(n.id, n.m); if (!q) return; const b = D.made(q.id, drum ? (this.turn[q.id] = (this.turn[q.id] || 0) + 1) : 0) || (drum ? D.made(q.id) : null); this.heard?.(n, at, secs); if (!b) return; const s = c.createBufferSource(), g = c.createGain(), hold = !drum && D.held(n.id), v = n.v * dB(this.style.trim?.[this.comp.heat] ?? 0); s.buffer = b; s.playbackRate.value = q.rate; const len = b.duration / q.rate; at = Math.max(at, this.now); s.connect(g); g.connect(this.chan(n.layer).g); s.start(at);
    if (hold) { g.gain.setValueAtTime(v, at); const e = at + Math.min(secs, len - 0.25); g.gain.setTargetAtTime(0, Math.max(at + 0.02, e - 0.04), 0.09); s.stop(Math.min(at + len, e + 0.8)); } else { g.gain.setValueAtTime(v, at); if (!n.ring) { const e = at + Math.max(secs, 0.09); g.gain.setTargetAtTime(0, e, 0.07); s.stop(Math.min(at + len, e + 0.6)); } }
    if (!drum) this.live.push({ g, s, end: at + (n.ring ? len : secs), hold, layer: n.layer }); s.onended = () => { try { g.disconnect(); } catch { /* gone */ } };
  }
  /** let everything go for good */ free() { this.stop(0.05); setTimeout(() => { try { this.out.disconnect(); } catch { /* gone */ } }, 600); }
}
