// The mixer: loads and plays sounds, places them in the world, and shapes the whole picture.
// One-shots and loops go: source -> filter (distance, walls) -> gain -> pan -> bus -> glue compressor -> limiter.
import { hyp } from '../../../src/util';
import { Air, late as wait, walls } from '../../../src/earshot';
import { SOUNDS, render } from './registry.js';
import './recipes/weapons.js'; import './recipes/foes.js'; import './recipes/powers.js'; import './recipes/cards.js'; import './recipes/world.js'; import './recipes/react.js'; import './recipes/menus.js'; import './recipes/people.js'; import './recipes/smash.js'; import './recipes/wreck.js'; import './recipes/steps.js'; import './recipes/engines.js'; import './recipes/nature.js'; import './recipes/air.js'; import { NOTES, noteFor } from './recipes/notes.js';
import { REC } from './manifest.gen.js';
import { WORKER } from './worker.gen.js';

type Any = any; const R: Any = REC, dB = (v: number) => Math.pow(10, v / 20), clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), rnd = (a: number, b: number) => a + Math.random() * (b - a);
export type Bus = 'sfx' | 'low' | 'foe' | 'ui' | 'amb' | 'voice' | 'music';
export interface Opt { x?: number; y?: number; /** metres above the ground: counts with x and y, for a listener who flies */ z?: number; vol?: number; pitch?: number; at?: number; bus?: Bus; lp?: number; dry?: boolean; /** a part of another sound: it gets no caption of its own */ part?: boolean; /** how much coming closer raises the pitch, or going away lowers it: 1 is standing still. Loops only */ dop?: number; late?: number; pan?: number; done?: () => void; /** handed a { stop() } once it starts */ take?: (v: { stop(): void }) => void }
interface Space { decay: number; damp: number; early: number; send: number; pre: number; /** seconds between two walls that throw a sound back and forth */ flutter?: number }
export const SPACES: Record<string, Space> = {
  field: { decay: 0.5, damp: 0.5, early: 0.15, send: 0.1, pre: 0.02 }, street: { decay: 1.3, damp: 0.35, early: 0.9, send: 0.3, pre: 0.035 }, forest: { decay: 0.9, damp: 0.7, early: 0.3, send: 0.22, pre: 0.03 },
  room: { decay: 0.38, damp: 0.45, early: 0.9, send: 0.4, pre: 0.004 }, hall: { decay: 1.9, damp: 0.3, early: 0.7, send: 0.45, pre: 0.015 }, stone: { decay: 3.2, damp: 0.25, early: 0.5, send: 0.5, pre: 0.02 }, metal: { decay: 2.6, damp: 0.12, early: 0.9, send: 0.45, pre: 0.015 }, car: { decay: 0.12, damp: 0.6, early: 0.9, send: 0.25, pre: 0.002 }, cave: { decay: 4.2, damp: 0.55, early: 0.4, send: 0.55, pre: 0.03 },
  // found by measuring the place, see Scene.measure
  closet: { decay: 0.16, damp: 0.6, early: 1, send: 0.3, pre: 0.001, flutter: 0.0055 }, soft: { decay: 0.26, damp: 0.75, early: 0.6, send: 0.28, pre: 0.004 }, tiled: { decay: 0.95, damp: 0.12, early: 1, send: 0.42, pre: 0.003, flutter: 0.013 }, big: { decay: 0.85, damp: 0.42, early: 0.8, send: 0.4, pre: 0.011 },
  cellar: { decay: 1.5, damp: 0.42, early: 0.9, send: 0.5, pre: 0.006, flutter: 0.019 }, alley: { decay: 1.5, damp: 0.3, early: 1.2, send: 0.4, pre: 0.012, flutter: 0.031 }, open: { decay: 2.2, damp: 0.8, early: 0.1, send: 0.12, pre: 0.16 },
  corridor: { decay: 1.5, damp: 0.14, early: 1.2, send: 0.58, pre: 0.003, flutter: 0.0135 }, tunnel: { decay: 3.9, damp: 0.3, early: 1, send: 0.95, pre: 0.009, flutter: 0.027 },
};
/** names other parts of the game use for something that has another name here */
const ALIAS: Record<string, string> = { 'car.skid': 'skid', bandage: 'heal', goal: 'goal.new', playerdown: 'player.death', bat: 'swing.bat', 'step.run': 'step.road', 'hit.crowbar': 'hit.metal', 'hit.pipe': 'hit.metal', 'hit.crit': 'crit', 'hit.axe': 'hit.blade', 'hit.spear': 'hit.blade', 'hit.hammer': 'hit.heavy', 'hit.fists': 'hit.blunt', 'animal.dog.bark': 'dog.bark', 'engine.moto': 'engine.cruiser', 'engine.car': 'engine.wagon', 'blast.big': 'blast.huge', 'radio.off': 'switch', 'fire.whoosh': 'fire.burst', match: 'fire.ignite', cloth: 'dodge', vault: 'dodge', radio: 'radio.on', paper: 'card.flip', 'foe.brute': 'foe.attack', 'foe.boss.roar': 'foe.scream', 'fire.room': 'fire.big', 'thunder.far': 'thunder.roll', 'rain.heavy': 'rain', 'rain.car': 'rain.roof', 'rain.metal': 'rain.tin', 'wind.strong': 'wind', 'animal.fox': 'dog.bark', 'animal.raccoon': 'animal.deer' };
/** balance by ear and meter, in dB on top of what each sound asks for; the first match counts */
const TUNE: [RegExp, number][] = [[/^wind\.blizzard/, 13], [/^thunder\.strike/, 6], [/^crickets|^insects/, 10], [/^horde\./, 7], [/^wind/, 7], [/^rain/, 7], [/^bed\.|^hum\.|^river|^frogs|^dawn|^city/, 6], [/^music/, 0], [/^engine\.(muscle|cruiser)/, -6], [/^engine/, -3], [/^car\.start\.muscle/, -6], [/^car\.start|^car\.crash/, -2], [/^foe\.(idle|shuffle)/, 5], [/^foe\.(ram|scream)/, -1], [/^foe\./, 2.5], [/^step\./, 3], [/^say\./, 4], [/^loot/, 3], [/^levelup|^island/, -2], [/^(bird|owl|frog|squirrel|cricket)/, 4], [/^(casing|reload|pump|gun\.far)/, 3]];
const HOLE = new Set([3, 5, 12]);
const CAP: Record<string, number> = { 'foe.idle': 4, 'foe.idle.w': 3, 'foe.attack': 4, 'foe.die': 4, casing: 6, 'step.road': 3 };
const BUSES: Bus[] = ['sfx', 'low', 'foe', 'ui', 'amb', 'voice', 'music'], SEND: Record<string, number> = { sfx: 1, low: 0.9, foe: 1.1, amb: 0.35, voice: 0.8, ui: 0, music: 0 };

export class Mixer {
  ctx: AudioContext = null as Any; g: Any = null; lx = 0; ly = 0; /** the listener flies, and how high: only then do heights count */ air = false; lz = 0; inside = false; fog = 0; bases = ['snd/', 'modules/sound/packs/', '../modules/sound/packs/', 'packs/']; vols: Record<string, number> = { master: 1, music: 1, sfx: 1, bass: 1 };
  bus: Record<string, GainNode> = {}; /** told about every sound that can be heard: one-shots, and loops when they begin to be heard */ onPlay: ((n: string, o: Opt) => void) | null = null;
  private nodes: Any = {}; private packs = new Map<string, Promise<boolean>>(); private b64: Record<string, string> = {}; private bufs = new Map<string, { b: AudioBuffer; t: number; n: number }>(); private making = new Map<string, Promise<AudioBuffer | null>>(); private bytes = 0;
  private last: Record<string, number> = {}; private times: Record<string, number> = {}; private live: { n: string; s: AudioScheduledSourceNode; g: GainNode; end: number; v: number }[] = []; /** one for the sounds of the game, one for the notes of modules/music, so neither waits for the other */ private workers: (Worker | null)[] = [null, null]; private wq = new Map<number, (c: Float32Array[] | null) => void>(); private asked = new Map<number, [string, number]>(); private wid = 0; private wdead = false; loops = new Map<string, Loop>();
  private space = ''; private irs = new Map<string, AudioBuffer>(); private base = 0;

  get ready() { return !!this.ctx; } get now() { return this.ctx ? this.ctx.currentTime : 0; }
  /** needs a key press or click first; safe to call again and again */
  start(ctx?: Any) {
    if (this.ctx) { if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume().catch(() => {}); return; }
    const C = (globalThis as Any).AudioContext || (globalThis as Any).webkitAudioContext; if (!ctx && !C) return; const c: AudioContext = (this.ctx = ctx || new C({ latencyHint: 'interactive' }));
    const G = (v: number) => { const n = c.createGain(); n.gain.value = v; return n; }, F = (t: BiquadFilterType, f: number, q = 0.7, g = 0) => { const n = c.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; n.gain.value = g; return n; }, S = (k: number) => { const n = c.createWaveShaper(), a = new Float32Array(1025); for (let i = 0; i <= 1024; i++) { const x = i / 512 - 1; a[i] = Math.tanh(x * k) / Math.tanh(k); } n.curve = a; return n; };
    const N = this.nodes, comp = c.createDynamicsCompressor(), lim = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 2.4; comp.knee.value = 12; comp.attack.value = 0.012; comp.release.value = 0.22; lim.threshold.value = -2.5; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.001; lim.release.value = 0.09;
    N.master = G(this.vols.master ** 2); N.trim = G(0.62); N.muffle = F('lowpass', 20000, 0.3); N.world = G(this.vols.sfx ** 2); N.duck = G(1); N.duckM = G(1); N.mlp = F('lowpass', 20000, 0.3);
    for (const b of BUSES) this.bus[b] = G(1); this.bus.music.gain.value = this.vols.music ** 2;
    // the deep end: a shelf for chest bass, plus harmonics made from the sub so small speakers still suggest it
    N.shelf = F('lowshelf', 85, 0.7, 5 * this.vols.bass); N.sub = F('lowpass', 105, 0.8); N.drive = S(3.2); N.hp = F('highpass', 85, 0.7); N.harm = G(0.38 * this.vols.bass);
    this.bus.low.connect(N.shelf); N.shelf.connect(N.world); this.bus.low.connect(N.sub); N.sub.connect(N.drive); N.drive.connect(N.hp); N.hp.connect(N.harm); N.harm.connect(N.world);
    this.bus.sfx.connect(N.world); this.bus.voice.connect(N.world); this.bus.foe.connect(N.duck); this.bus.amb.connect(N.duck); N.duck.connect(N.world); N.world.connect(N.muffle); N.muffle.connect(N.trim); this.bus.ui.connect(N.trim); this.bus.music.connect(N.mlp); N.mlp.connect(N.duckM); N.duckM.connect(N.trim);
    N.trim.connect(comp); comp.connect(N.master); N.master.connect(lim); N.out = G(1); lim.connect(N.out); N.out.connect(c.destination); N.lim = lim; this.mono(this.one);
    N.send = G(1); N.cA = c.createConvolver(); N.cB = c.createConvolver(); N.gA = G(0); N.gB = G(0); N.send.connect(N.cA); N.send.connect(N.cB); N.cA.connect(N.gA); N.cB.connect(N.gB); N.gA.connect(N.muffle); N.gB.connect(N.muffle);
    for (const b of BUSES) if (SEND[b]) { const s = G(SEND[b]); this.bus[b].connect(s); s.connect(N.send); } this.setSpace('street');
    if (Object.keys(R).length) this.load('core').then(() => this.warm()); else this.warm(); if (Object.values(R).some((m: Any) => m.p === 'voices')) this.load('voices'); if (c.state === 'suspended' && c.resume) c.resume().catch(() => {});
  }
  volume(k: string, v: number) { this.vols[k] = v; if (!this.ctx) return; const t = this.now, N = this.nodes; if (k === 'master') N.master.gain.setTargetAtTime(v * v, t, 0.03); if (k === 'sfx') N.world.gain.setTargetAtTime(v * v, t, 0.03); if (k === 'music') this.bus.music.gain.setTargetAtTime(v * v, t, 0.03); if (k === 'bass') { N.shelf.gain.setTargetAtTime(5 * v, t, 0.03); N.harm.gain.setTargetAtTime(0.38 * v, t, 0.03); } }
  private one = false;
  /** both ears hear the same */
  mono(on: boolean) { this.one = on; const n = this.nodes.out; if (!n) return; n.channelCountMode = on ? 'explicit' : 'max'; n.channelCount = on ? 1 : 2; }
  /** the room, street or cave everything echoes in */
  setSpace(name: string) {
    if (!this.ctx || name === this.space || !SPACES[name]) return; this.space = name; const s = SPACES[name], N = this.nodes, b = N.useB, inC = b ? N.cA : N.cB, inG = b ? N.gA : N.gB, outG = b ? N.gB : N.gA, t = this.now; N.useB = !b;
    let ir = this.irs.get(name); if (!ir) { ir = this.impulse(s); this.irs.set(name, ir); } inC.buffer = ir; inG.gain.setTargetAtTime(s.send, t, 0.25); outG.gain.setTargetAtTime(0, t, 0.25);
  }
  private impulse(s: Space) {
    const sr = this.ctx.sampleRate, n = Math.ceil(sr * (s.decay * 1.15 + s.pre + 0.02)), b = this.ctx.createBuffer(2, n, sr); let e = 0;
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let z = 0; const p = Math.floor(s.pre * sr); for (let i = p; i < n; i++) { const t = (i - p) / sr, k = clamp(1 - s.damp * (0.4 + (t / s.decay) * 0.8), 0.03, 1); z += (Math.random() * 2 - 1 - z) * k; d[i] = z * Math.pow(10, (-3 * t) / s.decay); } for (let k = 0; k < 7; k++) { const i = Math.floor(p + sr * (0.004 + Math.random() * 0.05 * (0.4 + s.decay * 0.5))); if (i < n) d[i] += (Math.random() < 0.5 ? -1 : 1) * s.early * (1 - k * 0.1); } if (s.flutter) for (let k = 1, i = p; k < 40; k++) { i += Math.floor(s.flutter * sr * (0.985 + Math.random() * 0.03)); if (i >= n) break; d[i] += (k & 1 ? 1 : -1) * s.early * 0.8 * Math.pow(10, (-3 * k * s.flutter) / (s.decay * 0.7)); } for (let i = 0; i < n; i++) e += d[i] * d[i]; }
    const g = 1 / Math.sqrt(e / 2); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= g * 1.6; } return b;
  }
  /** pull ambience and music down for a moment, after a blast */
  duck(depth: number, secs: number) { if (!this.ctx) return; const t = this.now; for (const n of [this.nodes.duck, this.nodes.duckM]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(1 - depth, t, 0.02); n.gain.setTargetAtTime(1, t + 0.12 + secs * 0.3, secs * 0.45); } }
  /** the world under water: 0 clear, 1 deaf */
  muffle(k: number, tc = 0.12) { if (this.ctx) this.nodes.muffle.frequency.setTargetAtTime(20000 * Math.pow(0.018, clamp(k)), this.now, tc); }
  muffleMusic(k: number, tc = 0.2) { if (this.ctx) this.nodes.mlp.frequency.setTargetAtTime(20000 * Math.pow(0.02, clamp(k)), this.now, tc); }

  // ---------- loading
  /** pack files hold recordings. 'core' is asked for first; every sound in 'places' and 'music' has a file of its own, loaded when it is first heard */
  load(file: string): Promise<boolean> {
    let p = this.packs.get(file); if (p) return p; const self: Any = globalThis; if (!self.SOUND_PACK || Array.isArray(self.SOUND_PACK)) { const old = self.SOUND_PACK || []; self.SOUND_PACK = { push: (x: Any) => { Object.assign(this.b64, x.c); if (x.p) this.packs.set(x.p, Promise.resolve(true)); } }; for (const x of old) self.SOUND_PACK.push(x); if ((p = this.packs.get(file))) return p; }
    if (typeof document === 'undefined') return Promise.resolve(false);
    const go = (i: number): Promise<boolean> => new Promise((ok) => { if (i >= this.bases.length) return ok(false); const s = document.createElement('script'); s.src = this.bases[i] + file + '.js'; s.onload = () => { this.base = i; if (i) this.bases = [this.bases[i], ...this.bases.filter((_, j) => j !== i)]; s.remove(); ok(true); }; s.onerror = () => { s.remove(); ok(go(i + 1)); }; document.head.appendChild(s); });
    p = go(0); this.packs.set(file, p); return p;
  }
  private keep(k: string, b: AudioBuffer) { const n = b.length * b.numberOfChannels * 4; this.bufs.set(k, { b, t: this.now, n }); this.bytes += n; if (this.bytes > 190e6) { const old = [...this.bufs.entries()].sort((a, c) => a[1].t - c[1].t); for (const [q, v] of old) { if (this.bytes < 150e6) break; if (this.now - v.t < 20) continue; this.bufs.delete(q); this.bytes -= v.n; } } return b; }
  private peekBuf(k: string) { const e = this.bufs.get(k); if (e) { e.t = this.now; return e.b; } return null; }
  /** a recording */
  rec(key: string, file: string, rate = 0): Promise<AudioBuffer | null> {
    const have = this.peekBuf(key); if (have) return Promise.resolve(have); let p = this.making.get(key); if (p) return p;
    p = this.load(file).then(async () => { const s = this.b64[key]; if (!s) return null; const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i); const O = (globalThis as Any).OfflineAudioContext, dc = rate && O ? new O(1, 1, rate) : this.ctx; try { return this.keep(key, await dc.decodeAudioData(u.buffer)); } catch { return null; } }).finally(() => this.making.delete(key)); this.making.set(key, p); return p;
  }
  /** a code-made sound, drawn in a worker so the game never waits */
  syn(id: string, v: number): Promise<AudioBuffer | null> {
    const key = id + '#' + v, have = this.peekBuf(key); if (have) return Promise.resolve(have); let p = this.making.get(key); if (p) return p;
    p = new Promise<Float32Array[] | null>((ok) => { const w = this.getWorker(/^(note|drum)\./.test(id) ? 1 : 0); if (w) { const n = ++this.wid; this.wq.set(n, ok); this.asked.set(n, [id, v]); w.postMessage([n, id, v]); } else { const idle = (globalThis as Any).requestIdleCallback || ((f: Any) => setTimeout(f, 30)); idle(() => { try { ok(render(id, v) as Any); } catch { ok(null); } }); } })
      .then((ch) => { if (!ch) return null; const b = this.ctx.createBuffer(ch.length, ch[0].length, 44100); ch.forEach((d, i) => b.copyToChannel(d as Any, i)); return this.keep(key, b); }).finally(() => this.making.delete(key)); this.making.set(key, p); return p;
  }
  private getWorker(k: number) {
    if (this.workers[k] || this.wdead || typeof Worker === 'undefined') return this.workers[k]; try { const w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }))); w.onmessage = (e: Any) => { const f = this.wq.get(e.data[0]); this.wq.delete(e.data[0]); this.asked.delete(e.data[0]); f && f(e.data[1]); }; w.onerror = () => { this.wdead = true; this.workers = [null, null]; for (const [n, f] of this.wq) { const [id, v] = this.asked.get(n)!; setTimeout(() => { try { f(render(id, v) as Any); } catch { f(null); } }, 0); } this.wq.clear(); }; this.workers[k] = w; } catch { this.wdead = true; } return this.workers[k];
  }
  file(m: Any, id: string) { return m.p === 'places' || m.p === 'music' ? id : m.p; }
  /** what a game knows it will need: made ahead, so that the first of them is not late. Before the first click it is only written down */
  private later = new Set<string>();
  prepare(names: string[]) { for (const id of names) if (this.ctx) { const D = this.def(id); if (D?.s && !D.m) for (let v = 0; v < Math.min(3, D.s.v); v++) this.syn(D.id, v); } else this.later.add(id); }
  /** decode what a fight or a walk needs before it is needed */
  async warm() {
    const recs = ['step.road', 'step.grass', 'step.wood', 'step.tile', 'step.leaves', 'step.gravel', 'step.road.run', 'step.grass.run', 'step.wood.run', 'hit.blunt', 'hit.pipe', 'hit.blade', 'hit.axe', 'hit.hammer', 'hit.spear', 'hit.fists', 'crit', 'kill', 'swing.bat', 'swing.blade', 'swing.axe', 'shove', 'dodge', 'hurt', 'hurt.w', 'grab', 'foe.idle', 'foe.idle.w', 'foe.notice', 'foe.notice.w', 'foe.attack', 'foe.attack.w', 'foe.hurt', 'foe.hurt.w', 'foe.die', 'foe.die.w', 'foe.fall', 'foe.scream', 'pistol', 'shotgun', 'reload', 'empty', 'pump', 'casing', 'door.open', 'door.close', 'door.bash', 'glass', 'loot', 'card.flip', 'card.pin', 'card.play', 'card.shutter', 'blast', 'fire.burst', 'thunder', 'car.start', 'car.door'];
    const code = ['step.road', 'step.grass', 'step.gear', 'step.weight', 'step.wood', 'blast.chest', 'tail.street', 'tail.room', 'ui.move', 'ui.ok', 'ui.back', 'ui.open', 'ui.close', 'ui.lift', 'ui.drop', 'heartbeat', 'card.found', 'levelup', 'node.buy', 'loot', 'hit.heavy', 'swing.heavy', 'pickup', 'pistol', 'shotgun', 'blast', 'foe.fall', 'hit.blunt', 'hit.blade', 'crit', 'kill', 'step.dirt', 'step.stone', 'step.tile', 'step.leaves', 'step.carpet', 'tail.forest', 'tail.field', 'tail.hall', 'tail.cellar', 'blast.huge', 'blast.car', 'blast.small', 'blast.debris', 'bird.flush'];
    for (const id of code) for (let v = 0; v < Math.min(3, (SOUNDS.get(id) as Any)?.v || 1); v++) this.syn(id, v); this.prepare([...this.later]);
    for (const id of recs) { const m = R[id]; if (!m) continue; for (const k of m.k) await this.rec(k, m.p); }
    for (const p of new Set(Object.values(R).map((m: Any) => m.p as string))) if (p !== 'places' && p !== 'music') await this.load(p);
  }

  /** makes sounds before they are needed, up to n variations of each: a long one would come too late the first time */
  ahead(names: string[], n = 2) { if (this.ctx) for (const id of names) if (!R[id]) for (let v = 0; v < Math.min(n, (SOUNDS.get(id) as Any)?.v || 0); v++) this.syn(id, v); }

  // ---------- finding a sound
  def(name: string): Any { if (!R[name] && !SOUNDS.has(name)) name = ALIAS[name] || name; if (!R[name] && !SOUNDS.has(name)) { if (name.startsWith('animal.')) name = 'animal.deer'; else { const cut = name.lastIndexOf('.'); if (cut > 0 && (R[name.slice(0, cut)] || SOUNDS.has(name.slice(0, cut)))) name = name.slice(0, cut); else return null; } } const s: Any = SOUNDS.get(name), m = R[name], q = s || m.m; return { id: name, s, m, bus: q.bus, db: (q.db || 0) + (TUNE.find(([re]) => re.test(name))?.[1] || 0), r: q.r ?? 28, loop: !!(m ? m.loop : s.loop) }; }
  has(name: string) { return !!(R[name] || SOUNDS.has(name) || ALIAS[name]); }
  get names() { return [...new Set([...[...SOUNDS.keys()].filter((k) => !/^(note|drum)\./.test(k as string)), ...Object.keys(R).filter((k) => k[0] !== '#')])] as string[]; }

  // ---------- where it is
  /** false: doors, walls and places as they were before src/earshot.ts: every wall alike, one open door at most, no corridors, tunnels, nor land that carries */ paths = true;
  /** how fast sound travels, in metres a second. 0: everything is heard at once */ speed = 343;
  /** how far sound carries where the player stands, 1 is a street. The scene asks src/earshot.ts twice a second */ carry = 1;
  /** how much wall lies between two points: 0 is open air, 1 a brick wall, 0.6 a closed door */
  walls(x: number, y: number, tx: number, ty: number) { return walls(this.g?.world, x, y, tx, ty, this.g?.hearing?.matter, !this.paths); }
  /** the way through open air to the player */ readonly ways = new Air(); private airT = -9; private airN = -9;
  /** looks anew at once when a door or a wall changes, and a few times a second while the player walks. The clock of the computer runs before the first sound does, that of the sound card in a recording */
  private around(x: number, y: number, most: number) { const w = this.g.world, A = this.ways; if (!A.fits(w, this.lx, this.ly, 1)) { const now = performance.now() / 1000, t = Math.max(now - this.airT, this.now - this.airN); if (t > (A.same(w) ? 0.12 : 0.04)) { this.airT = now; this.airN = this.now; A.flood(w, this.lx, this.ly, 32); } } return A.to(x, y, this.lx, this.ly, most); }
  /** what happens when a sound arrives, not when it is made: its caption, ears that ring, birds that fly up */
  private soon: { t: number; f: () => void }[] = [];
  after(secs: number, f: () => void) { if (secs < 0.02) f(); else { this.soon.push({ t: this.now + secs, f }); if (this.soon.length > 200) this.soon.shift(); /* the clock stands still */ } }
  /** once a frame */ tick() { if (!this.soon.length) return; const t = this.now, L = this.soon.filter((q) => q.t <= t); if (L.length) { this.soon = this.soon.filter((q) => q.t > t); for (const q of L) q.f(); } }
  /** forget what is on its way and what was looked up, for a clock that stands still */ reset() { this.soon.length = 0; this.airT = this.airN = -9; this.holeT = -1; }
  private holes: { x: number; y: number; nx: number; ny: number }[] = []; private holeT = -1;
  /** open doors and broken windows near the listener: sound comes in through them */
  private openings() {
    if (this.now < this.holeT && this.holeT - this.now < 1) return this.holes; this.holeT = this.now + 0.4; const w = this.g.world, L = this.holes, x = Math.floor(this.lx), y = Math.floor(this.ly); L.length = 0;
    for (let j = y - 9; j <= y + 9; j++) for (let i = x - 9; i <= x + 9; i++) { if (HOLE.has(w.edge(i, j, 'n'))) L.push({ x: i + 0.5, y: j, nx: 0, ny: 1 }); if (HOLE.has(w.edge(i, j, 'w'))) L.push({ x: i, y: j + 0.5, nx: 1, ny: 0 }); }
    const far = (h: Any) => hyp(h.x - this.lx, h.y - this.ly); L.sort((a, b) => far(a) - far(b)); if (L.length > 8) L.length = 8; return L;
  }
  /** level, brightness and side for a sound at x, y */
  /** how many metres count as one. 1 is for somebody on foot. A game seen from high above, with ships or planes, wants 2 to 4, or everything but the nearest is lost. Ambience keeps its own distances */ scale = 1;
  place(x: number | undefined, y: number | undefined, r: number, low = false, k = this.scale, /** metres up or down to it */ up = 0) {
    if (k !== 1 && x !== undefined && y !== undefined && r) { const D = Math.hypot(x - this.lx, y - this.ly); return { ...this.place(this.lx + (x - this.lx) / k, this.ly + (y - this.ly) / k, r, low, 1, up / k), d: Math.hypot(D, up) }; }
    if (x === undefined || y === undefined || !r) return { g: 1, f: 20000, p: 0, d: 0 }; const D = Math.hypot(x - this.lx, y - this.ly, up); if (D >= r) return { g: 0, f: 400, p: 0, d: D };
    /** as heard over d metres from the direction of (X, Y) */
    const hear = (d: number, X: number, Y: number) => { const u = Math.min(1, d / r), dx = X - this.lx, dy = Y - this.ly; return { g: Math.pow(1 - u, 1.5) / (1 + Math.pow(d / (r * 0.24), 1.4)), f: (low ? 9000 : 20000) * Math.exp(-u * 2.4) * (d > 5 ? 1 - this.fog * 0.72 * clamp((d - 5) / 25) : 1), p: clamp(((dx - dy) * 0.7071) / (7 + d * 0.35), -0.88, 0.88), d }; };
    let q = hear(D, x, y); if (D > 1.6 && this.lz < 3 && this.g?.world) try {
      const w = this.g.world, up = this.paths && w.cur !== undefined && w.level !== undefined ? Math.abs(w.cur - w.level) : 0; if (up) { q.g *= Math.pow(low ? 0.75 : 0.55, up); q.f = Math.max(160, q.f * Math.pow(0.35, up)); return q; } // on another floor
      const k = this.walls(this.lx, this.ly, x, y), roof = w.indoor(x, y) !== this.inside; if (k < 0.05) { if (roof) { q.f *= 0.7; q.g *= 0.92; } q.f = Math.max(160, q.f); return q; }
      // through the wall: the bass comes along, the rest stays behind
      const [A, B, a, b] = this.paths ? [0.8, 0.52, 0.34, 0.22] : [0.86, 0.64, 0.4, 0.3], dry = q.g, thru = { ...q, g: dry * Math.pow(low ? A : B, k) * (roof ? 0.82 : 1), f: q.f * Math.pow(low ? a : b, k) * (roof ? 0.6 : 1) }; q = thru;
      // around it: through every door that stands open on the way, heard from the last one. Each corner takes a little
      if (this.paths) { const o = this.around(x, y, r); if (o) { const h = hear(o.d, o.x, o.y), n = Math.max(0, o.bends - 1); h.g *= 0.9 * Math.pow(0.93, n); h.f *= 0.72 * Math.pow(0.84, n); if (h.g * Math.sqrt(h.f) > q.g * Math.sqrt(q.f)) q = h; } }
      else for (const h of this.openings()) { const s = (this.lx - h.x) * h.nx + (this.ly - h.y) * h.ny > 0 ? 0.3 : -0.3, ax = h.x + h.nx * s, ay = h.y + h.ny * s, bx = h.x - h.nx * s, by = h.y - h.ny * s; if (((x - h.x) * h.nx + (y - h.y) * h.ny) * s > 0 || this.walls(this.lx, this.ly, ax, ay) > 0.05 || this.walls(bx, by, x, y) > 0.05) continue; const o = hear(hyp(ax - this.lx, ay - this.ly) + hyp(x - bx, y - by), h.x, h.y); o.g *= 0.8; o.f *= 0.5; if (o.g * Math.sqrt(o.f) > q.g * Math.sqrt(q.f)) q = o; }
    } catch {} q.f = Math.max(160, q.f); return q;
  }

  /** how far above or below the listener a sound is. For somebody on foot everything is level, and for one who flies a sound without a height is on the ground */ up(o: Opt) { return o.x === undefined || !this.air ? 0 : (o.z || 0) - this.lz; }
  /** how many metres this sound carries here. Ambience keeps its own */ reach(D: Any): number { return D.bus === 'amb' || !this.paths ? D.r : D.r * this.carry; }

  // ---------- one-shots
  private pick(id: string, n: number) { if (n < 2) return 0; let i = Math.floor(Math.random() * n); if (i === this.last[id]) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n; this.last[id] = i; return i; }
  /** loops that somebody tried to play as a one-shot, each said once */ private told = new Set<string>();
  play(name: string, o: Opt = {}): void {
    if (!this.ctx) return; const D = this.def(name); if (!D) return; if (D.loop) { if (!this.told.has(name)) { this.told.add(name); console.warn(`play('${name}'): this is a loop and stays silent here. Start it with loop(id, '${name}', {...}), and end it with loop(id, '${name}', null)`); } return; } const now = performance.now(), gap = D.bus === 'ui' ? 25 : 14; if (now - (this.times[D.id] || -1e9) < gap && !o.at) return; this.times[D.id] = now;
    const at = this.place(o.x, o.y, this.reach(D), D.bus === 'low', D.bus === 'amb' ? 1 : this.scale, this.up(o)); if (at.g < 0.004) return; const when = (o.at || 0) + wait(at.d, this.speed); if (!o.part) this.after(when, () => this.onPlay?.(D.id, o));
    const jit = D.bus === 'ui' || D.bus === 'music' ? 0.008 : D.bus === 'voice' && D.m?.line ? 0 : D.bus === 'foe' ? 0.05 : 0.035, pitch = (o.pitch || 1) * rnd(1 - jit, 1 + jit), v = (o.vol ?? 1) * dB(D.db) * at.g, t0 = now, late = o.late ?? (at.d > 60 || D.bus === 'amb' ? 3000 : /^(blast|tail|wreck\.(fall|creak))/.test(D.id) ? 900 : 260);
    const fire = (b: AudioBuffer | null, k: number, lp = 0) => { if (!b || performance.now() - t0 > late) return false; this.voice(D, b, { v: v * k, pitch, f: Math.min(o.lp || 20000, lp || at.f), p: o.pan ?? at.p, at: Math.max(0, when - (performance.now() - t0) / 1000), done: lp ? undefined : o.done, bus: o.bus, dry: o.dry, far: at.d }); if (o.take) { const l = this.live[this.live.length - 1]; o.take({ stop: () => this.kill(l) }); } return true; };
    if (D.m) {
      const i = this.pick(D.id, D.m.k.length); let key = D.m.k[i]; if (!this.peekBuf(key)) { const alt = D.m.k.find((q: string) => this.bufs.has(q)); if (alt && late < 500) { this.rec(key, this.file(D.m, D.id)); key = alt; } }
      const b = this.peekBuf(key); if (b) fire(b, 1); else this.rec(key, this.file(D.m, D.id)).then((x) => { if (!fire(x, 1) && !x && D.s) this.syn(D.id, this.pick(D.id + '~', D.s.v)).then((y) => fire(y, 1)); });
      if (D.m.u && D.s) { const n = this.pick(D.id + '~', D.s.v), y = this.peekBuf(D.id + '#' + n); if (y) fire(y, dB(D.m.u), 170); else this.syn(D.id, n).then((z) => fire(z, dB(D.m.u), 170)); }
    } else { const n = this.pick(D.id, D.s.v), b = this.peekBuf(D.id + '#' + n); if (b) fire(b, 1); else this.syn(D.id, n).then((x) => fire(x, 1)); }
  }
  private voice(D: Any, b: AudioBuffer, q: { v: number; pitch: number; f: number; p: number; at: number; done?: () => void; bus?: Bus; dry?: boolean; far?: number }) {
    const c = this.ctx, t = c.currentTime; this.live = this.live.filter((l) => l.end > t); const same = this.live.filter((l) => l.n === D.id), cap = CAP[D.id] || (D.bus === 'amb' ? 3 : 5);
    if (same.length >= cap) this.kill(same[0]); if (this.live.length > 56) this.kill(this.live.reduce((a, l) => (l.v < a.v ? l : a)));
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = clamp(q.pitch, 0.2, 4); g.gain.value = q.v; let n: AudioNode = s; if (/^swing/.test(D.id)) { const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 120; h.Q.value = 0.5; n.connect(h); n = h; } if (q.f < 16000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = q.f; f.Q.value = 0.4; n.connect(f); n = f; } n.connect(g); n = g;
    if (Math.abs(q.p) > 0.02 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = q.p; n.connect(p); n = p; } n.connect(this.bus[q.bus || D.bus]); let e: GainNode | null = null; if (this.paths && (q.far || 0) > 8 && SEND[q.bus || D.bus] && SPACES[this.space]?.send > 0.3) { e = c.createGain(); e.gain.value = Math.min(1, (q.far! - 8) / 25); n.connect(e); e.connect(this.nodes.send); } // far off in a place that rings, more of the ring than of the sound
    s.start(t + q.at); const l = { n: D.id, s, g, end: t + q.at + b.duration / s.playbackRate.value, v: q.v }; this.live.push(l); s.onended = () => { try { n.disconnect(); g.disconnect(); e?.disconnect(); } catch {} q.done?.(); };
  }
  private kill(l: Any) { const t = this.now; try { l.g.gain.setTargetAtTime(0, t, 0.015); l.s.stop(t + 0.08); } catch {} l.end = t; }
  /** fade out every copy of a one-shot that is still sounding */
  stop(name: string, tc = 0.3) { const t = this.now; for (const l of this.live) if (l.n === name) { try { l.g.gain.setTargetAtTime(0, t, tc); l.s.stop(t + tc * 5); } catch {} l.end = t; } }
  get playing() { return this.live.length; }

  // ---------- for the music, which starts its notes itself
  private keyOf(name: string, v: number) { const D = this.def(name); if (!D) return null; const n = (D.m ? D.m.k.length : D.s.v) || 1; v = ((v % n) + n) % n; return { D, v, key: D.m ? D.m.k[v] : D.id + '#' + v }; }
  /** the sound itself, or null while it is being made */
  made(name: string, v = 0): AudioBuffer | null { const q = this.keyOf(name, v), b = q && this.peekBuf(q.key); if (q && !b) this.need(name, v); return b || null; }
  async need(name: string, v = 0): Promise<AudioBuffer | null> { const q = this.keyOf(name, v); return !q ? null : q.D.m ? this.rec(q.key, this.file(q.D.m, q.D.id), 32000) : this.syn(q.D.id, q.v); }
  /** where a loop starts and ends inside its sound: recordings have a little run-up */
  span(name: string, b: AudioBuffer): [number, number] { const D = this.def(name); return D?.m?.loop ? [0.06, Math.min(b.duration, 0.06 + D.m.d[0])] : [0, b.duration]; }
  note(inst: string, midi: number) { return noteFor(inst, midi); } held(inst: string) { return !!(NOTES as Any)[inst]?.hold; } range(inst: string): [number, number] { const q = (NOTES as Any)[inst]; return q ? [q.lo, q.hi] : [0, 127]; }

  // ---------- loops
  loop(id: string, name: string, o: Opt | null) {
    let l = this.loops.get(id); if (!o) { if (l) { l.stop(); this.loops.delete(id); } return; } if (!this.ctx) return;
    if (l && l.name !== name) { l.stop(0.35); l = undefined; } if (!l) { const D = this.def(name); if (!D) return; l = new Loop(this, name, D); this.loops.set(id, l); } l.set(o);
  }
}

/** One loop. Keeps its place in the world, fades in and out, and swaps to the code version when a file is missing. */
export class Loop {
  g: GainNode; f: BiquadFilterNode; p: StereoPannerNode; src: AudioBufferSourceNode | null = null; dead = false; o: Opt = {}; private nextOcc = 0; private at: Any = { g: 0, f: 20000, p: 0 }; private first = true; private told = false; rate = 1;
  constructor(public m: Mixer, public name: string, public D: Any) {
    const c = m.ctx; this.g = c.createGain(); this.g.gain.value = 0; this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = 0.4; this.f.frequency.value = 20000; this.p = c.createStereoPanner(); this.f.connect(this.g); this.g.connect(this.p); this.p.connect(m.bus[D.bus]); this.begin();
  }
  protected async begin() {
    const D = this.D; let b: AudioBuffer | null = null, a = 0, e = 0; if (D.m) { const k = D.m.k[Math.floor(Math.random() * D.m.k.length)]; b = await this.m.rec(k, this.m.file(D.m, D.id), 32000); if (b) { a = 0.06; e = 0.06 + D.m.d[D.m.k.indexOf(k)]; } } if (!b && D.s) { b = await this.m.syn(D.id, 0); e = b ? b.duration : 0; } if (!b || this.dead) return;
    const s = this.m.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = a; s.loopEnd = e; s.playbackRate.value = this.rate; s.connect(this.f); s.start(0, a + Math.random() * Math.max(0, e - a - 0.1)); this.src = s;
  }
  set(o: Opt) {
    this.o = o; const t = this.m.now, D = this.D; if (t >= this.nextOcc) { this.nextOcc = t + 0.12; this.at = this.m.place(o.x, o.y, this.m.reach(D), D.bus === 'low', D.bus === 'amb' ? 1 : this.m.scale, this.m.up(o)); } const v = (o.vol ?? 1) * dB(D.db) * this.at.g, tc = this.first ? 0.25 : 0.09; this.first = false; if (v > 0.02 !== this.told && (v > 0.02 || v < 0.005)) { this.told = !this.told; if (this.told && !o.part) this.m.onPlay?.(D.id, o); }
    this.g.gain.setTargetAtTime(v, t, tc); this.f.frequency.setTargetAtTime(Math.min(o.lp || 20000, this.at.f), t, 0.12); this.p.pan.setTargetAtTime(o.pan ?? this.at.p, t, 0.08); this.rate = clamp((o.pitch || 1) * (o.dop || 1), 0.15, 4); if (this.src) this.src.playbackRate.setTargetAtTime(this.rate, t, 0.05);
  }
  stop(tc = 0.18) { this.dead = true; const t = this.m.now; this.g.gain.cancelScheduledValues(t); this.g.gain.setTargetAtTime(0, t, tc); const s = this.src; setTimeout(() => { try { s?.stop(); } catch {} this.p.disconnect(); }, tc * 6000); }
}
