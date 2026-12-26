// Radios, jukeboxes and car radios. They stand in the world: walls muffle them, an open door lets them out, and the station plays on while nobody listens.
import { CALM_BARS } from './compose';
import { Player, type Deck } from './player';
import type { Song, Station, Style, Theme } from './types';

/** the part of the mixer a radio needs besides the notes */
export interface World extends Deck { place(x: number | undefined, y: number | undefined, r: number): { g: number; f: number; p: number }; bus: Record<string, GainNode>; vols: Record<string, number> }
export interface Set0 { x: number; y: number; /** which station, by number */ st: number; /** how far it is heard, in metres */ r: number; vol: number; /** the player sits next to it, as in a car */ near?: boolean; kind: 'radio' | 'jukebox' | 'car' }
const GAP = 3;

/** One set that can be heard. It exists only while the player is close. */
class Receiver {
  p: Player; private g: GainNode; private f: BiquadFilterNode; private hp: BiquadFilterNode; private lp: BiquadFilterNode; private pan: StereoPannerNode; private song: Song | null = null; private until = 0;
  constructor(private w: World, public set: Set0, private book: Book) {
    const c = w.ctx, F = (t: BiquadFilterType, f: number, q = 0.7, g = 0) => { const n = c.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; n.gain.value = g; return n; }, big = set.kind === 'jukebox', car = set.kind === 'car', shape = c.createWaveShaper(), curve = new Float32Array(513); for (let i = 0; i <= 512; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 1.8) / 1.8; } shape.curve = curve;
    // one small speaker in a wooden box, two big ones, or four in the doors
    this.hp = F('highpass', big ? 60 : car ? 80 : 240); this.lp = F('lowpass', big ? 9000 : car ? 8000 : 4600); const body = F('peaking', big ? 110 : car ? 120 : 1100, 0.9, big ? 4 : 3); this.f = F('lowpass', 20000, 0.4); this.g = c.createGain(); this.g.gain.value = 0; this.pan = c.createStereoPanner(); this.hp.connect(body); body.connect(this.lp); this.lp.connect(shape); shape.connect(this.f); this.f.connect(this.g); this.g.connect(this.pan); this.pan.connect(w.bus.amb);
    const [song] = this.book.at(set.st, 0), s = this.book.style(song); this.p = new Player(w, this.hp, s, this.book.theme(song), song.shift || 0); this.p.song = true;
  }
  tick(t: number, quiet: number) {
    const w = this.w, s = this.set, a = s.near ? { g: 1, f: 20000, p: 0 } : w.place(s.x, s.y, s.r), now = w.ctx.currentTime, v = w.vols.music ?? 1; this.g.gain.setTargetAtTime(a.g * s.vol * v * v * quiet, now, 0.08); this.f.frequency.setTargetAtTime(a.f, now, 0.1); this.pan.pan.setTargetAtTime(a.p, now, 0.08);
    if (!this.p.on && now > this.until) { const [song, bar, left] = this.book.at(s.st, t); if (bar < 0 || left < 6) { this.until = now + Math.max(0.5, left); return; } this.p.stop(0.05); this.p.change(this.book.style(song), this.book.theme(song), song.shift || 0); this.song = song; this.p.tempo = song.bpm || 0; this.p.bars = CALM_BARS; this.p.play(song.heat || 0, 0.15, bar); this.until = now + Math.max(1, left - 1); } this.p.tick();
  }
  get title() { return this.song?.title || ''; }
  retune(st: number) { this.set.st = st; this.p.stop(0.05); this.until = 0; }
  free() { this.g.gain.setTargetAtTime(0, this.w.ctx.currentTime, 0.1); setTimeout(() => { this.p.free(); this.pan.disconnect(); }, 700); }
}

/** the stations and their clocks: what is on at second t of the game */
export class Book {
  constructor(public stations: Station[], private styles: Record<string, Style>, private themes: Record<string, Theme>) {}
  style(s: Song) { return this.styles[s.style]; } theme(s: Song) { return this.themes[s.theme]; }
  /** seconds a song takes, with its ending and the pause after it */
  secs(s: Song) { return this.barSecs(s) * CALM_BARS + 7 * this.barSecs(s) / this.theme(s).beats + GAP; } private barSecs(s: Song) { return (this.theme(s).beats * 60) / (s.bpm || this.style(s).bpm[s.heat || 0]); }
  /** the song, the bar it has reached (-1 when it is ending), and the seconds until the next one */
  at(st: number, t: number): [Song, number, number] { const L = this.stations[st % this.stations.length].songs, all = L.reduce((a, s) => a + this.secs(s), 0); let u = (((t + st * 77) % all) + all) % all; for (const s of L) { const d = this.secs(s); if (u < d) { const b = Math.ceil(u / this.barSecs(s)); return [s, b < CALM_BARS ? b : -1, d - u]; } u -= d; } return [L[0], 0, this.secs(L[0])]; }
}

export class Radios {
  private on = new Map<string, Receiver>(); /** what may be heard now, by name, filled anew by whoever knows the world */ sets = new Map<string, Set0>();
  constructor(private w: World, public book: Book) {}
  /** quiet: 1 as loud as it is, less while a fight is on. The two loudest are played */
  tick(t: number, quiet: number) {
    const L = [...this.sets].map(([id, s]) => [s.near ? 9 : this.w.place(s.x, s.y, s.r).g * s.vol, id, s] as [number, string, Set0]).filter((q) => q[0] > 0.004).sort((a, b) => b[0] - a[0]).slice(0, 2), keep = new Set(L.map((q) => q[1]));
    for (const [id, r] of this.on) if (!keep.has(id)) { r.free(); this.on.delete(id); } for (const [, id, s] of L) { let r = this.on.get(id); if (r && r.set.kind !== s.kind) { r.free(); r = undefined; } if (!r) this.on.set(id, (r = new Receiver(this.w, s, this.book))); if (r.set.st !== s.st) r.retune(s.st); r.set = s; r.tick(t, quiet); }
  }
  /** the title that is on now, '' between two songs */ title(id: string, t: number) { const s = this.sets.get(id); if (!s) return ''; const [song, bar] = this.book.at(s.st, t); return bar < 0 ? '' : song.title; }
  get playing() { return [...this.on.keys()]; } get(id: string) { return this.on.get(id); }
  /** how much of it reaches the ear, 0 to 1: the score keeps quiet next to a radio */ loud() { let k = 0; for (const s of this.sets.values()) k = Math.max(k, (s.near ? 1 : this.w.place(s.x, s.y, s.r).g) * s.vol); return Math.min(1, k); }
  clear() { for (const r of this.on.values()) r.free(); this.on.clear(); this.sets.clear(); }
}
