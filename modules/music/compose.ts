// Turns a style, a theme and the heat of the moment into notes, one bar at a time. No sound here, only decisions, so it can be tested without ears.
import type { Finish, Heat, Layer, Note, Piece, Scale, Sting, Style, Theme } from './types';

export const SCALES: Record<Scale, number[]> = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10] };
const KEYS: Record<string, number> = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }, mod = (a: number, n = 12) => ((a % n) + n) % n;
export const keyOf = (k: string) => KEYS[k] ?? 2;
/** repeatable chance: the same bar of the same piece is always played the same way */
const roll = (...n: number[]) => { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ (v * 2654435 + 97), 16777619); h ^= h >>> 13; } return ((h >>> 0) % 10007) / 10007; };
const idn = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 9973; };

export interface Chord { /** distance of the root from the key, in half steps */ root: number; /** the notes over the root, root first */ over: number[] }
export function chord(s: string, scale: Scale): Chord {
  const q = /^([b#]?)([1-7])([Mm]?)(?:\.(5|7|9|4))?$/.exec(s); if (!q) throw Error('This is not a chord: ' + s); const S = SCALES[scale], n = +q[2] - 1, shift = q[1] === 'b' ? -1 : q[1] ? 1 : 0, at = (i: number) => S[(n + i) % 7] + 12 * Math.floor((n + i) / 7) - S[n];
  let third = at(2), fifth = at(4); if (shift) { third = q[3] === 'm' ? 3 : 4; fifth = 7; } if (q[3]) { third = q[3] === 'M' ? 4 : 3; fifth = 7; }
  const over = q[4] === '5' ? [0, 7] : q[4] === '4' ? [0, 5, 7] : [0, third, fifth]; if (q[4] === '7') over.push(shift ? 10 : at(6)); if (q[4] === '9') over.push(shift ? 14 : at(8)); return { root: mod(S[n] + shift), over };
}
/** the tune of one bar: when, how long (both in beats), and how many half steps over the key */
export function tuneBar(bar: string, scale: Scale): { t: number; d: number; n: number }[] {
  const out: { t: number; d: number; n: number }[] = []; let t = 0; for (const [, acc, deg, oct] of bar.matchAll(/([#b]?)([1-7.\-])([',]?)/g)) { if (deg === '-') { if (out.length && out[out.length - 1].t + out[out.length - 1].d === t) out[out.length - 1].d += 0.5; } else if (deg !== '.') { // a raised seventh in minor is a half step under the octave, whatever the scale
      const base = SCALES[scale][+deg - 1], n = acc === '#' && deg === '7' ? 11 : base + (acc === '#' ? 1 : acc === 'b' ? -1 : 0); out.push({ t, d: 0.5, n: n + (oct === "'" ? 12 : oct ? -12 : 0) }); } t += 0.5; } return out;
}
export const eighths = (bar: string) => [...bar.matchAll(/([#b]?)([1-7.\-])([',]?)/g)].length;
/** one sign for each sixteenth. A pattern for four beats works in three and the other way round */
const sign = (p: string, bar: number, i: number) => { const b = p.split('|'), s = b[bar % b.length]; return s[i < s.length ? i : s.length - 4 + ((i - s.length) % 4)] || '.'; };
const LOUD: Record<string, number> = { X: 1, x: 0.76, o: 0.5, '-': 0.3 };

/** how full a calm piece is, four bars at a time. The tune comes in with the second line */
const FORM = [0, 1, 2, 1, 2, 3, 3, 1], FORM_HOT = [2, 3, 3, 2];
export const CALM_BARS = FORM.length * 4;

export class Composer {
  /** bars since the piece began, and since the heat last changed */ bar = 0; /** changes from piece to piece */ seed = 1;
  heat: Heat = 0; private voices: Record<string, number[]> = {}; /** the chord sounding now, for signals that have to fit */ now: Chord = { root: 0, over: [0, 7] }; private semis = 0;
  constructor(public style: Style, public theme: Theme, /** half steps up or down from the theme's key */ public shift = 0) {}
  /** the lowest and highest note of an instrument. The player knows it from the mixer */ reach: (inst: string) => [number, number] = () => [0, 127];
  get beats() { return this.theme.beats; } get tonic() { return keyOf(this.theme.key) + this.shift; }
  begin(heat: Heat, seed = this.seed) { this.heat = heat; this.seed = seed; this.bar = 0; }

  /** which part of the theme this bar belongs to */
  private piece(bar: number): { P: Piece; i: number; tune: boolean; full: number; next: string } {
    const T = this.theme, hot = this.heat >= 3, L = this.heat === 0 ? T.calm : hot ? T.fight : [T.tense], C = L.map((p) => p.chords.split(' ')), line = Math.floor(bar / 4);
    const full = this.heat === 0 ? FORM[line % FORM.length] : FORM_HOT[line % 4], k = Math.floor(bar / 8) % 4, n = this.heat === 0 ? [0, 0, 1, 0][k] % L.length : k % L.length, i = bar % C[n].length, after = i + 1 < C[n].length ? C[n][i + 1] : C[0][0];
    return { P: L[n], i, tune: hot ? line % 8 < 6 : this.heat === 0 && line % FORM.length > 0 && line % FORM.length < 7, full, next: after };
  }
  /** pitch classes that a long note of the tune holds in this bar: nothing else may rub against them */
  private held(P: Piece, i: number) { const b = P.tune?.split('|')[i]; return b ? tuneBar(b, this.theme.scale).filter((q) => q.d >= 1).map((q) => mod(q.n + this.tonic)) : []; }
  /** the notes of a chord inside a range, close to where they were in the bar before */
  private voice(id: string, c: Chord, [lo, hi]: [number, number], avoid: number[], most = 4): number[] {
    let pcs = c.over.map((o) => mod(this.tonic + c.root + o)); const soft = pcs.filter((p) => !this.rubs(p, avoid)); if (soft.length > 1) pcs = soft;
    const was = this.voices[id], mid = was ? was.reduce((a, b) => a + b, 0) / was.length : (lo + hi) / 2, aim = mid + ((lo + hi) / 2 - mid) * 0.35; let best: number[] = [], cost = 1e9;
    for (let base = lo; base <= hi - 5; base++) { if (!pcs.includes(mod(base))) continue; const v = [base]; for (let m = base + 1; m <= hi && v.length < Math.min(most, Math.max(3, pcs.length)); m++) { const gap = m - v[v.length - 1]; if (!pcs.includes(mod(m)) || gap < (v[v.length - 1] < 50 ? 7 : v[v.length - 1] < 57 ? 4 : 3)) continue; v.push(m); }
      const has = new Set(v.map((m) => mod(m))).size, move = was ? v.reduce((a, m) => a + Math.min(...was.map((w) => Math.abs(w - m))), 0) / v.length : 0, k = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - aim) * 0.8 + move + (Math.min(pcs.length, most) - has) * 6; if (k < cost) { cost = k; best = v; } }
    this.voices[id] = best; return best;
  }
  /** a half step away from one of these */ private rubs(m: number, pcs: number[]) { return pcs.some((a) => mod(a - m) === 1 || mod(m - a) === 1); }
  private fit(m: number, [lo, hi]: [number, number]) { while (m < lo) m += 12; while (m > hi) m -= 12; return m; }

  /** what is true right now: 'night', 'rain', 'drive' and so on, for layers with `only` */ tags = new Set<string>();
  /** Everything that is played in the next bar. on(layer) says whether a layer is there at all. */
  next(on: (l: Layer) => boolean = () => true): Note[] {
    const S = this.style, T = this.theme, bar = this.bar++, { P, i, tune, full, next } = this.piece(bar), B = T.beats, steps = B * 4, c = (this.now = chord(P.chords.split(' ')[i], T.scale)), after = chord(next, T.scale), avoid = tune ? this.held(P, i) : [], out: Note[] = [], root = mod(this.tonic + c.root);
    const melody = tune && P.tune ? tuneBar(P.tune.split('|')[i], T.scale) : [];
    for (const l of S.layers) {
      if (this.heat < l.on[0] || this.heat > l.on[1] || (l.full ?? 0) > full || (l.only && !this.tags.has(l.only)) || !on(l)) continue; const p = l.part, at = l.at || [48, 76], id = idn(l.id), chance = (n: number) => roll(this.seed, bar, id, n), put = (t: number, d: number, m: number, v: number, o: Partial<Note> = {}) => out.push({ t, d, id: l.inst || '', m, v, layer: l.id, ...o });
      if (p.k === 'chord') {
        const v = this.voice(l.id, c, at, avoid, p.top ? 3 : 4).slice(p.top ? -p.top : 0); if (!p.p) { v.forEach((m) => put(0, B, m, 0.7)); continue; }
        for (let s = 0; s < steps; s++) { const q = LOUD[sign(p.p, bar, s)]; if (!q) continue; let e = s + 1; while (e < steps && sign(p.p, bar, e) === '_') e++; v.forEach((m, k) => put(s / 4 + (p.strum || 0) * k, (e - s) / 4, m, q * (1 - k * 0.05))); }
      } else if (p.k === 'line') {
        for (let s = 0; s < steps; s++) { const q = sign(p.p, bar, s); if (q === '-' || q === '.') continue; let e = s + 1; while (e < steps && sign(p.p, bar, e) === '-') e++; const T3 = c.over.length > 2 ? c.over[1] : 7, up = q === '3' ? T3 : q === '5' ? c.over.includes(6) ? 6 : 7 : q === '7' ? -2 : q === '8' ? 12 : 0; let m = this.fit(root, [at[0], at[0] + 11]) + up;
          if (q === 'n') { const to = mod(this.tonic + after.root), from = m; m = this.fit(to, [from - 6, from + 5]); const scale = SCALES[T.scale].map((x) => mod(x + this.tonic)); if (m !== from) { const way = m > from ? -1 : 1; m += way; if (!scale.includes(mod(m)) && scale.includes(mod(m + way))) m += way; } }
          while (m > at[1]) m -= 12; if (m < at[0]) m += 12; if (q === '3' && this.rubs(m, avoid)) m = this.fit(root, [at[0], at[0] + 11]); put(s / 4, (e - s) / 4, m, s % 4 === 0 ? 0.85 : 0.68); }
      } else if (p.k === 'arp') {
        const v = this.voice(l.id, c, [at[0], Math.min(at[1], at[0] + 16)], avoid, 3), up: number[] = []; for (let o = 0; o < 4; o++) for (const m of v) if (m + 12 * o <= at[1]) up.push(m + 12 * o); up.sort((a, b) => a - b); if (!up.length) continue;
        for (let s = 0; s < steps; s++) { const q = sign(p.p, bar, s); if (q < '0' || q > '9') continue; const n = +q % (2 * up.length), m = up[n < up.length ? n : 2 * up.length - 1 - n]; put(s / 4, p.ring ? B - s / 4 : 0.25, m, (s % 4 === 0 ? 0.78 : 0.6) + chance(s) * 0.12); }
      } else if (p.k === 'tune') {
        if (p.bit && bar % 4) continue; const src = p.bit ? tuneBar((T.calm[0].tune || '').split('|')[0], T.scale) : melody, lift = this.liftOf(at, p.bit ? T.calm[0].tune : P.tune);
        for (const q of src) { let m = this.tonic + q.n + lift; if (p.bit && !this.sits(m, c)) continue; if (p.under) { const pcs = c.over.map((o) => mod(root + o)); let k = m - 3; while (k > m - 10 && !pcs.includes(mod(k))) k--; m = k; } while (m > at[1] + 5) m -= 12; put(q.t, q.d, m, q.t === 0 ? 0.92 : q.t % 1 ? 0.7 : 0.8); }
      } else if (p.k === 'drone') { const m = this.fit(mod(this.tonic), [at[0], at[0] + 11]), v = [m]; if (p.fifth) v.push(m + 7); const r = c.root, chord = [...c.over.map((o) => mod(root + o)), ...avoid]; if ((r === 0 || (p.fifth && m > 47 && (r === 5 || r === 7))) && !v.some((q) => this.rubs(q, chord))) v.forEach((q) => put(0, B, q, 0.7)); else put(0, B, this.fit(root, [at[0], at[0] + 11]), 0.7); }
      else if (p.k === 'beat') { const last = bar % 4 === 3 && p.fill; const D = last ? { ...p.p, ...p.fill } : p.p; for (const [drum, pat] of Object.entries(D)) for (let s = 0; s < steps; s++) { let q = sign(pat, bar, s); if (q === '?') q = chance(s + drum.length * 31) < 0.45 ? 'o' : '.'; if (LOUD[q]) out.push({ t: s / 4, d: 0.25, id: 'drum.' + drum, m: 0, v: LOUD[q] * (0.94 + 0.06 * chance(s)), layer: l.id, ring: true }); } }
    }
    return this.swing(out);
  }
  /** the tune sits in one octave for the whole theme, so it never jumps between bars */
  private liftOf(at: [number, number], tune = '') { const n = tune.split('|').flatMap((b) => tuneBar(b, this.theme.scale).map((q) => q.n)); if (!n.length) return 60; const mid = this.tonic + (Math.min(...n) + Math.max(...n)) / 2, want = (at[0] + at[1]) / 2; return Math.round((want - mid) / 12) * 12; }
  private sits(m: number, c: Chord) { return !c.over.some((o) => { const p = mod(this.tonic + c.root + o); return mod(m - p) === 1 || mod(p - m) === 1; }); }
  private swing(L: Note[]) { const k = this.style.swing || 0; if (k) for (const n of L) { const u = n.t % 0.5; if (Math.abs(u - 0.25) < 0.01) n.t += 0.25 * k; } return L; }

  /** The end of a piece or of a fight. Gives the notes and how many beats they take. */
  finish(how: Finish): { notes: Note[]; beats: number } {
    const T = this.theme, S = this.style, B = T.beats, K = this.tonic, out: Note[] = [], put = (inst: string, t: number, d: number, m: number, v: number, ring = false) => out.push({ t, d, id: inst, m: m && this.fit(m, this.reach(inst)), v, layer: 'end', ring }), hit = (name: string, t: number, v: number) => put('drum.' + name, t, 1, 0, v, true);
    const major = !!T.bright || T.scale === 'major', third = major ? 4 : 3, low = this.fit(K, [36, 47]), mid = this.fit(K, [55, 66]), q = S.sting;
    if (how === 'won') { // the fifth that wants home, one breath, and home
      const lead = T.scale === 'dorian' || T.scale === 'mixolydian' || T.scale === 'phrygian', D = lead ? [10, 14, 17] : [7, 11, 14]; for (const n of D) put(q.big, 0, B - 0.5, this.fit(K + n, [52, 67]), 0.8); put(q.low, 0, B - 0.5, this.fit(K + D[0], [31, 44]), 0.9);
      put(q.bright, 0, 1, mid + 12 + D[2] - 12, 0.8); put(q.bright, 1, 1, mid + 12 + (lead ? 5 : 5), 0.75); put(q.bright, 2, B > 3 ? 1.5 : 0.75, mid + 12 + (lead ? -2 : -1), 0.85); for (let i = 0; i < 6; i++) hit('tom' + ['.hi', '.hi', '', '', '.lo', '.lo'][i], B - 1.5 + i * 0.25, 0.4 + i * 0.09); hit('swell', B - 1.6 * (S.bpm[3] / 60) > 0 ? B - 1.6 * (S.bpm[3] / 60) : 0, 0.7);
      const h = B; hit('boom', h, 0.95); hit('crash', h, 0.8); put(q.low, h, 7, low, 1); put(q.big, h, 3, this.fit(K, [48, 59]), 0.85); put(q.big, h, 3, this.fit(K + 7, [52, 63]), 0.75); for (const n of [0, third, 7, 12]) put(q.hold, h, 7.5, mid + n, 0.75); [0, 7, 12].forEach((n, i) => put(q.bright, h + i * 0.5, 4, mid + 12 + n, 0.8 - i * 0.1, true)); return { notes: out, beats: B + 8 };
    }
    if (how === 'away') { // it does not end, it only stops: a chord that leaves the question open, and a heart that calms down
      for (const n of [0, 5, 7]) put(q.hold, 0, 7, mid + n, 0.6); put(q.low, 0, 6, low, 0.6); [0, 1.5, 3.4, 5.8].forEach((t, i) => hit('heart', t, 0.9 - i * 0.18)); put(q.sad, 2, 2, mid + 7, 0.6); put(q.sad, 4, 4, mid + 5, 0.5); return { notes: out, beats: 9 };
    }
    if (how === 'down') { const s = SCALES[T.scale]; hit('boom', 0, 0.9); put(q.low, 0, 6, low, 0.8); const L = [[0, 2, s[2] + 12], [2, 2, 12], [4, 2, s[5]], [6, 2, 7], [8, 2, s[3]], [10, 6, 0]]; for (const [t, d, n] of L) put(q.sad, t, d, mid + n, 0.8 - t * 0.02); put(q.hold, 4, 4, this.fit(K + s[5], [48, 59]), 0.5); put(q.hold, 8, 8, this.fit(K, [48, 59]), 0.5); put(q.hold, 8, 8, this.fit(K + 7, [48, 62]), 0.45); return { notes: out, beats: 17 }; }
    for (const n of [0, 7, 12 + third]) put(q.hold, 0, 6, this.fit(K, [48, 59]) + n, 0.55); put(q.low, 0, 6, low, 0.5); put(q.bright, 0, 3, mid + 12, 0.55, true); return { notes: out, beats: 7 };
  }

  /** A short signal that fits the chord of the moment. t is in beats. */
  sting(kind: Sting, playing: boolean): Note[] {
    const c = playing ? this.now : { root: 0, over: this.theme.bright || this.theme.scale === 'major' ? [0, 4, 7] : [0, 3, 7] }, q = this.style.sting, K = this.tonic + c.root, tones: number[] = []; for (let o = 0; o < 4; o++) for (const n of c.over) if (n < 12) tones.push(this.fit(K, [60, 71]) + n + o * 12); tones.sort((a, b) => a - b);
    const out: Note[] = [], put = (inst: string, t: number, d: number, m: number, v: number, ring = false) => out.push({ t, d, id: inst, m: m && this.fit(m, this.reach(inst)), v, layer: 'sting', ring }), hit = (n: string, t: number, v: number) => put('drum.' + n, t, 1, 0, v, true), low = this.fit(K, [36, 47]);
    if (kind === 'find') [0, 1, 2].forEach((n, i) => put(q.bright, i * 0.25, 2, tones[n + 1], 0.6 + i * 0.1, true));
    if (kind === 'rare') { [0, 1, 2, 3, 4, 5].forEach((n, i) => put(q.bright, i * 0.25, 3, tones[n], 0.6 + i * 0.07, true)); for (const n of c.over) put(q.hold, 1, 4, this.fit(K, [55, 66]) + n, 0.7); }
    if (kind === 'level') { [0, 0.5, 1].forEach((t, i) => put(q.big, t, i === 2 ? 3 : 0.4, this.fit(K, [55, 66]) + [0, c.over[1] ?? 7, c.over[2] ?? 12][i], 0.8)); put(q.big, 1, 3, this.fit(K, [55, 66]) + 12, 0.75); hit('tom', 0, 0.6); hit('tom.lo', 0.5, 0.65); hit('kick.big', 1, 0.8); hit('crash', 1, 0.5); [2, 3, 5].forEach((n, i) => put(q.bright, 1 + i * 0.25, 3, tones[n], 0.6, true)); }
    if (kind === 'place' || kind === 'wonder') { const T = tuneBar((this.theme.calm[0].tune || '1-------').split('|')[0], this.theme.scale), lift = this.liftOf([67, 84], this.theme.calm[0].tune); for (const n of T) put(q.bright, n.t, n.d + 1, this.tonic + n.n + lift, 0.7, true); for (const n of kind === 'wonder' ? [0, 7, 14] : [0, 7]) put(q.hold, 0, this.beats + 2, this.fit(this.tonic, [55, 66]) + n, 0.6); put(q.low, 0, this.beats + 1, this.fit(this.tonic, [36, 47]), 0.6); }
    if (kind === 'danger') { hit('boom', 0, 0.9); put(q.low, 0, 3, low, 0.9); put('shiver', 0, 3.5, this.fit(K, [67, 78]), 0.75); put('shiver', 0, 3.5, this.fit(K, [67, 78]) + 6, 0.55); }
    if (kind === 'grief') { put(q.sad, 0, 1.5, tones[2], 0.8); put(q.sad, 1.5, 1.5, tones[1], 0.7); put(q.sad, 3, 4, tones[0], 0.65); put(q.hold, 0, 7, this.fit(K, [48, 59]), 0.5); }
    if (kind === 'boss') { hit('boom', 0, 1); hit('taiko', 0, 1); hit('taiko', 1, 0.8); hit('taiko', 1.5, 0.9); for (const n of [0, 7]) { put(q.big, 0, 1, this.fit(K, [43, 54]) + n, 0.9); put(q.big, 1.5, 3, this.fit(K, [43, 54]) + n, 0.95); } put(q.low, 0, 4, low, 1); }
    if (kind === 'done') { [0, 2, 3].forEach((n, i) => put(q.bright, i * 0.5, 3, tones[n], 0.7, true)); for (const n of c.over) put(q.hold, 1, 3, this.fit(K, [55, 66]) + n, 0.6); }
    return out;
  }
}
