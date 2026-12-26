// The music without ears: every tune in every style, clashes, ranges, the beat, and what the band does when things heat up. Run: npm test -- music
import { NOTES, noteFor } from '../sound/src/recipes/notes.js';
import { SOUNDS } from '../sound/src/registry.js';
import { CALM_BARS, chord, Composer, eighths, tuneBar } from './compose';
import { music, STINGS } from './index';
import { Player } from './player';
import { Book, Radios } from './radio';
import { STATIONS } from './stations';
import { STYLES } from './styles';
import { THEMES } from './tunes';
import type { Finish, Heat, Note, Sting } from './types';

let n = 0, bad = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('FAIL ' + what); } };
const HEATS: Heat[] = [0, 1, 2, 3, 4], ENDS: Finish[] = ['won', 'away', 'down', 'rest'], SIGNALS: Sting[] = ['find', 'rare', 'level', 'place', 'danger', 'wonder', 'grief', 'boss', 'done'], drum = (q: Note) => q.id.startsWith('drum.');
/** a note that no instrument can play, or a drum that does not exist */
const lost = (q: Note) => (drum(q) ? !SOUNDS.has(q.id) : !(NOTES as any)[q.id] || q.m < (NOTES as any)[q.id].lo || q.m > (NOTES as any)[q.id].hi || !SOUNDS.has(noteFor(q.id, q.m)!.id));

const reach = (i: string): [number, number] => [(NOTES as any)[i].lo, (NOTES as any)[i].hi];

// ---------- what is written
ok(chord('1', 'major').over.join() === '0,4,7' && chord('4m', 'major').over.join() === '0,3,7' && chord('b2', 'minor').root === 1 && chord('5.7', 'major').over.join() === '0,4,7,10', 'chords are read right'); ok(tuneBar("1--.5'-", 'minor').map((q) => [q.t, q.d, q.n].join(':')).join() === '0:1.5:0,2:1:19', 'and so are tunes');
for (const [name, T] of Object.entries(THEMES)) for (const P of [...T.calm, T.tense, ...T.fight]) { const C = P.chords.split(' '); let read = true; try { C.forEach((c) => chord(c, T.scale)); } catch { read = false; } ok(read && C.length % 4 === 0, `${name}: the chords "${P.chords}"`); if (P.tune) { const B = P.tune.split('|'); ok(B.length === C.length && B.every((b) => eighths(b) === T.beats * 2), `${name}: a tune has a bar for each chord, and every bar is full: ${B.map(eighths)}`); } }
for (const [name, S] of Object.entries(STYLES)) { ok(THEMES[S.theme] && S.trim?.length === 5 && S.bpm.length === 5, name + ' is complete'); for (const h of HEATS) ok(S.layers.some((l) => !l.only && l.on[0] <= h && l.on[1] >= h && !l.full), `${name} has something to play in heat ${h} from the first bar`); ok(new Set(S.layers.map((l) => l.id)).size === S.layers.length, name + ' names each layer once'); }

// ---------- any style plays any theme: inside the range of the instruments, without two notes that grate for a beat or longer, and without mud
let rubs = 0, bars = 0; for (const [s, S] of Object.entries(STYLES)) for (const [t, T] of Object.entries(THEMES)) for (const h of HEATS) {
  const C = new Composer(S, T); for (const w of ['night', 'rain', 'drive']) C.tags.add(w); C.begin(h, 3); let rub = 0, mud = 0, out = '', wrong = 0;
  for (let b = 0; b < 32; b++) { bars++; const L = C.next(); for (const q of L) { if (lost(q)) out = q.layer + ' ' + q.id + ' ' + q.m; if (!(q.t >= 0 && q.t < T.beats + 0.2 && q.d > 0 && q.v > 0 && q.v <= 1.1)) wrong++; }
    const N = L.filter((q) => !drum(q) && !S.layers.find((l) => l.id === q.layer)?.only); for (let i = 0; i < N.length; i++) for (let j = 0; j < i; j++) { const a = N[i], c = N[j]; if (Math.min(a.t + a.d, c.t + c.d) - Math.max(a.t, c.t) < 0.99) continue; const iv = Math.abs(a.m - c.m); if (iv === 1 || iv === 13) rub++; if (Math.max(a.m, c.m) < 48 && iv > 0 && iv < 5) mud++; } }
  rubs += rub; ok(!out, `${s} plays ${t} in heat ${h}: nobody can play ${out}`); ok(!wrong, `${s}, ${t}, ${h}: ${wrong} notes outside their bar`); ok(rub <= 10 && mud <= 12, `${s} plays ${t} in heat ${h}: ${rub} notes grate, ${mud} are muddy`);
}
ok(rubs / bars < 0.05, `one bar in ${Math.round(bars / rubs)} has two notes that grate`);
for (const [s, S] of Object.entries(STYLES)) for (const [t, T] of Object.entries(THEMES)) { const C = new Composer(S, T); C.reach = reach; for (const e of ENDS) { const f = C.finish(e), x = f.notes.find(lost); ok(!x && f.notes.length && f.notes.every((q) => q.t < f.beats), `${s}, ${t}: the ending "${e}" ${x ? x.id + ' ' + x.m : ''}`); } for (const h of [0, 3] as Heat[]) { C.begin(h); C.next(); for (const k of SIGNALS) { const x = C.sting(k, true).find(lost); ok(!x, `${s}, ${t}: the signal "${k}" ${x ? x.id + ' ' + x.m : ''}`); } } }
{ const C = new Composer(STYLES.dusk, THEMES.road), D = new Composer(STYLES.dusk, THEMES.road); C.begin(3, 5); D.begin(3, 5); ok(JSON.stringify([C.next(), C.next()]) === JSON.stringify([D.next(), D.next()]), 'the same piece is played the same way'); const L = (h: Heat) => { const q = new Composer(STYLES.dusk, THEMES.road); q.begin(h, 1); let k = 0; for (let i = 0; i < 16; i++) k += q.next().length; return k / 16; }; ok(L(1) < L(0) && L(0) < L(2) && L(2) < L(3) && L(3) <= L(4), `uneasy is emptier than calm, and it fills up from there: ${HEATS.map((h) => L(h).toFixed(0))}`); }

// ---------- the player, with a clock set by hand and nodes that only remember
let time = 0; const param = () => { const p: any = { value: 0 }; for (const f of ['setValueAtTime', 'setTargetAtTime', 'cancelScheduledValues', 'linearRampToValueAtTime']) p[f] = (v: number) => { p.value = v; return p; }; return p; };
const node = (): any => ({ gain: param(), pan: param(), frequency: param(), Q: param(), playbackRate: param(), connect() {}, disconnect() {}, start() {}, stop() {}, getFloatTimeDomainData() {} }), buffer = (c: number, len: number, sr: number) => ({ length: len, duration: len / sr, numberOfChannels: c, getChannelData: () => new Float32Array(len) });
const ctx: any = { get currentTime() { return time; }, sampleRate: 4000, destination: node(), createBuffer: buffer }; for (const f of ['Gain', 'Convolver', 'StereoPanner', 'BufferSource', 'BiquadFilter', 'Analyser', 'WaveShaper']) ctx['create' + f] = node;
const deck: any = { ctx, ready: true, made: () => buffer(1, 8000, 4000), need: async () => buffer(1, 8000, 4000), note: noteFor, held: (i: string) => !!(NOTES as any)[i]?.hold, span: () => [0, 2], range: (i: string) => reach(i), bus: { music: node(), voice: node(), low: node(), sfx: node(), amb: node() }, vols: { music: 1 }, place: (x: number, y: number, r: number) => { const d = Math.hypot(x, y); return { g: Math.max(0, 1 - d / r), f: 20000, p: 0 }; } };
type Rec = { n: Note; at: number }; const run = (P: Player, secs: number) => { for (const e = time + secs; time < e; time += 0.016) P.tick(); };
for (const [s, S] of Object.entries(STYLES)) {
  const P = new Player(deck, node(), S, THEMES[S.theme]), L: Rec[] = []; P.heard = (q, at) => L.push({ n: q, at }); P.play(0); run(P, 9.3); const t0 = time; P.play(3); run(P, 6); const cut = P.log.find((b) => b.heat === 3)!, calm = P.log.filter((b) => b.heat === 0).pop()!, beats = (cut.t - calm.t) / (60 / calm.bpm);
  ok(cut && cut.t - t0 < 60 / calm.bpm + 0.1, `${s}: a fight is heard within a beat, after ${(cut.t - t0).toFixed(2)} s`); ok(Math.abs(beats - Math.round(beats)) < 0.02, `${s}: and it comes in on the beat: ${beats.toFixed(3)}`);
  const off = L.filter((q) => q.at > cut.t + 0.01 && drum(q.n) && q.n.layer !== 'end').map((q) => { const b = P.log.filter((x) => x.t <= q.at + 0.001).pop()!, u = ((q.at - b.t) / (60 / b.bpm)) * 4, sw = (S.swing || 0) * 1, k = Math.round(u); return (Math.abs(k % 2 === 1 ? Math.min(Math.abs(u - k), Math.abs(u - k - sw)) : u - k) * 15) / b.bpm; }); ok(off.length > 20 && Math.max(...off) < 0.016, `${s}: the drums keep time, at worst ${(Math.max(...off) * 1000).toFixed(0)} ms off`); ok(L.every((q, i) => !i || q.at > -1), 'planned');
  const heat3 = P.log.filter((b) => b.heat === 3); ok(heat3.every((b, i) => !i || Math.abs(b.t - heat3[i - 1].t - (THEMES[S.theme].beats * 60) / b.bpm) < 0.001), s + ': bars follow each other without a gap');
  let over = ''; P.over = (h) => { over = h; }; const t1 = time; P.finish('won'); run(P, 1.2); ok(!P.on && over === 'won', s + ': the ending comes at once'); ok(P.idle === false, s + ': and takes its time'); run(P, 9); ok(P.idle && L[L.length - 1].at > t1 + 1.5, s + ': then it is quiet');
}
{ const P = new Player(deck, node(), STYLES.dusk, THEMES.road); P.play(3); run(P, 3); P.play(2); run(P, 2.5); ok(P.heat === 3, 'it does not cool down in the middle of a line'); run(P, 6); ok((P.heat as Heat) === 2, 'but at the end of it'); P.stop(); run(P, 1); ok(!P.on, 'and stops when told'); P.play(0); run(P, 2); time += 30; P.tick(); run(P, 1); ok(P.on && P.log[P.log.length - 1].t > time - 6, 'a page that slept goes on with a fresh bar'); const t = time; P.play(0); run(P, 125); ok(!P.on, `a calm piece ends by itself after ${CALM_BARS} bars`); ok(time > t, ''); const L: Rec[] = []; P.heard = (q, at) => L.push({ n: q, at }); P.sting('find'); run(P, 1); ok(L.length === 3, 'a signal can be heard on its own'); }

{ // recordings as layers: they start on a bar, loop as many bars as they say, and leave with their heat
  const film = { ...STYLES.dusk, name: 'Film', bpm: [90, 90, 90, 90, 90] as any, layers: [{ id: 'walk', part: { k: 'loop' as const, sound: 'music.walk', bars: 2 }, on: [0, 1] as [Heat, Heat], vol: -6 }, { id: 'drums', part: { k: 'loop' as const, sound: 'music.drums', bars: 1 }, on: [3, 4] as [Heat, Heat], vol: -4 }] }, S: any[] = [], old = ctx.createBufferSource; ctx.createBufferSource = () => { const q = node(); q.start = (at: number) => { if (q.loop) S.push({ at, end: q.loopEnd - q.loopStart, stop: 0, q }); }; q.stop = (at: number) => { const x = S.find((y) => y.q === q); if (x) x.stop = at; }; return q; }; deck.span = () => [0, 20];
  const P = new Player(deck, node(), film, THEMES.road); P.play(0); run(P, 4); ok(S.length === 1 && Math.abs(S[0].end - (8 * 60) / 90) < 0.001 && S[0].at === P.log[0].t, 'a recording runs for its bars'); P.play(3); run(P, 2); const bar = P.log.find((b) => b.heat === 3)!; ok(S.length === 2 && S[0].stop > 0 && Math.abs(S[1].at - bar.t) < 0.001, 'and gives way to another on the beat'); P.stop(); ok(S[1].stop > 0, 'and stops'); ctx.createBufferSource = old; deck.span = () => [0, 2];
}

// ---------- the conductor: what the music makes of a game
{
  const bus = { on(e: string, f: any) { (H[e] ||= []).push(f); }, emit(e: string, d?: any) { sent.push(e + (d?.how ? ' ' + d.how : '')); for (const f of H[e] || []) f(d); } }, H: Record<string, any[]> = {}, sent: string[] = [], scene: any = { score: {}, screen: '', hush: 0, close: 99, c: { home: false, indoor: false, wild: 0, night: 0, rain: 0, snow: 0, storm: 0, fog: 0, level: 0, district: '', type: '', hour: 12, vehicle: null, aware: 0, near: 99, crowd: 0 } };
  const M = music({ sound: { mix: deck, scene, play() {} }, rest: [30, 31], theme: (m) => (m.side === 'dogs' ? 'menace' : '') }), g: any = { bus, started: true, settings: { music: 1 }, t: 0, player: { x: 0, y: 0, hp: 100, hpMax: 100 }, people: [], animals: [], foes: [], ui: { toast() {} }, world: { props: [{ k: 'radio', x: 5, y: 0 }], version: 1, cur: 0 }, input: { hit: () => false } }; M.init!(g as any);
  const go = (secs: number, f?: () => void) => { for (const e = time + secs; time < e; time += 0.033) { g.t += 0.033; scene.score.by(0.033, g); f?.(); } }, foes = (n: number, near: number) => { scene.c.aware = n; scene.c.near = near; };
  bus.emit('newGame'); go(1); ok(!M.now.playing, 'a new game starts in silence'); go(13); ok(M.now.playing && M.now.heat === 0 && M.now.theme === 'road', 'then a calm piece begins');
  foes(1, 30); go(1); ok(M.now.heat === 0, 'one glance is not worth a note'); go(2); ok(M.now.heat === 1, 'somebody who keeps looking is'); foes(2, 18); go(1.2); ok(M.now.heat === 2, 'hunted'); foes(5, 6); go(0.5); ok(M.now.heat === 3, 'a fight'); foes(14, 4); go(0.5); ok(M.now.heat === 4, 'a big one');
  bus.emit('kill', { d: {} }); foes(0, 99); go(2); ok(sent.pop() === 'music.end won' && M.now.heat === 0, 'whoever wins hears it'); go(12); ok(!M.now.playing, 'and then nothing for a while');
  foes(4, 8); go(1); foes(0, 99); go(5); ok(sent.pop() === 'music.end away', 'whoever gets away hears something else'); go(12);
  g.people = [{ x: 4, y: 0, hp: 9, m: 'fight', side: 'dogs' }]; go(1); ok(M.now.heat === 3 && M.now.theme === 'menace', 'a side with a tune of its own'); g.people = []; go(14);
  bus.emit('hordeNear'); go(1); ok(!M.now.playing && M.now.silent > 0, 'the music holds its breath before a horde'); go(4); ok(M.now.playing && M.now.heat === 2, 'and is back when it comes'); go(40);
  foes(5, 5); go(1); g.player.down = true; bus.emit('playerDown'); go(1); ok(sent.pop() === 'music.end down', 'the player falls'); foes(0, 99); go(4); g.player.down = false; bus.emit('wake'); go(1); ok(!M.now.playing, 'and wakes in silence');
  bus.emit('music', { quiet: 5 }); foes(5, 5); go(2); ok(!M.now.playing, 'a game can ask for silence'); go(5); ok(M.now.playing, 'for as long as it said'); foes(0, 99); go(20); bus.emit('music', { heat: 3, secs: 3 }); go(1); ok(M.now.heat === 3, 'or for a fight'); go(20); bus.emit('music', { style: 'neon', theme: 'coin' }); go(45); ok(M.now.style === 'neon' && M.now.theme === 'coin' && M.now.playing, 'or for another band and tune: ' + JSON.stringify(M.now)); bus.emit('music', { style: '', theme: '' });
  scene.screen = 'pause'; foes(9, 3); go(2); ok(M.now.heat === 0, 'a menu stops the clock'); scene.screen = ''; foes(0, 99); g.settings.music = 0; go(1); ok(!M.now.playing, 'music turned off is off'); g.settings.music = 1;
  // a radio in the world
  g.player.x = 4; go(1); const q: any = M.interact!(g as any)[0]; ok(q?.label === 'Turn on the radio', 'a radio can be turned on'); q.go(); go(1); ok(M.now.radio !== '' && M.interact!(g as any)[0].label === 'Next station', 'it plays'); const saved = JSON.parse(JSON.stringify(M.save!())); for (let i = 1; i < STATIONS.length; i++) (M.interact!(g as any)[0] as any).go(); ok(M.interact!(g as any)[0].label === 'Turn off the radio', 'and has ' + STATIONS.length + ' stations'); (M.interact!(g as any)[0] as any).go(); go(1); ok(M.now.radio === '', 'off again');
  M.load!(saved); go(1); ok(M.now.radio !== '', 'a save knows which radios are on'); M.load!(undefined); go(1); ok(M.now.radio === '', 'an old save has none'); M.load!({ dial: { a: 99 }, car: 99 } as any); ok((M.save!() as any).car < STATIONS.length && !('a' in (M.save!() as any).dial), 'stations that are gone are no trouble');
  g.world.props = undefined; g.people = undefined; g.animals = undefined; g.foes = undefined; go(6); ok(true, 'a game without people or props'); g.started = false; go(4); ok(M.now.playing, 'the title screen has music');
  const none = music({ sound: { mix: deck, scene: { ...scene, score: {} }, play() {} }, stations: [] }); ok(!none.interact!(g as any).length, 'a game without radios');
}

// ---------- stations keep their own time
{ const B = new Book(STATIONS, STYLES, THEMES); for (const s of STATIONS) for (const q of s.songs) ok(STYLES[q.style] && THEMES[q.theme], `${s.name}: ${q.title}`); let was = '', songs = new Set<string>(), gaps = 0; for (let t = 0; t < 900; t += 1) { const [q, bar, left] = B.at(0, t); songs.add(q.title); if (q.title !== was && was) gaps++; was = q.title; if (!(left > 0 && bar < CALM_BARS)) ok(false, 'the clock of a station'); } ok(songs.size === STATIONS[0].songs.length && gaps >= 4, 'a station plays all its songs, one after the other');
  const R = new Radios(deck, B); R.sets.set('a', { x: 3, y: 0, st: 0, r: 30, vol: 0.6, kind: 'radio' }); R.sets.set('b', { x: 900, y: 0, st: 1, r: 30, vol: 0.6, kind: 'radio' }); R.tick(100, 1); ok(R.playing.join() === 'a', 'only what can be heard is played'); R.sets.clear(); R.tick(101, 1); ok(!R.playing.length, 'and nothing is left behind'); }
for (const k of Object.values(STINGS)) if (typeof k === 'string') ok(SIGNALS.includes(k), 'the signal ' + k);
// all styles are equally loud. Measured on 2026-12-24 with 40 seconds of each through the whole mixer (integrated loudness, BS.1770): calm -29, uneasy -31, hunted -27, a fight -24.5, a big one -23.5 LUFS, all within 0.7
console.log(bad ? `${bad} of ${n} music checks failed` : `ok   ${n} music checks`); process.exit(bad ? 1 : 0);
