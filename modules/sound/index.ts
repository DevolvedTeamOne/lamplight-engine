// Sound. `sound` answers play() and loop() for the whole game; the module listens to the bus and runs the soundscape.
// Every sound is made in code until a recording of the same name is packed (README.md says how).
import { hyp } from '../../src/util';
import type { Game, Module, Sound } from '../../src/api';
import { Mixer, type Opt } from './src/mixer'; import { Engine, MOTORS, MOTOR_OF } from './src/engines'; import { Scene } from './src/scene'; import { REC } from './src/manifest.gen.js';
import { late } from '../../src/earshot';
import { ANIMAL_TALK, DOWN_MUSIC, FLOOR, HIT, SWING } from '../../game/sounds';
type Any = any;
const R: Any = REC, rnd = (a: number, b: number) => a + Math.random() * (b - a), hash = (n: number) => ((Math.imul((n | 0) + 7, 2654435761) >>> 0) % 1000) / 1000;
export const mix = new Mixer(), scene = new Scene(mix);
let G: Any = null;
const P = (n: string, o: Opt = {}) => mix.play(n, o);

/** An event and a direct call can describe the same thing. Whoever comes second is dropped. */
const claims: Record<string, number> = {}, claim = (n: string, ms = 70) => { claims[n] = performance.now() + ms; }, claimed = (n: string) => (claims[n] || 0) > performance.now();
const mine = (o: Any) => o === G?.player || o.x === undefined || (G?.player && hyp(o.x - G.player.x, o.y - G.player.y) < 2.6);
/** every foe keeps its own pitch */ const throat = (d: Any) => ((d.look?.build || 1) > 1.15 ? 0.86 : 0.93) + hash(d.id * 3 + 1) * 0.2;

/** when the sound of something at this place gets here: at once within 12 metres */
const arrive = (o: { x?: number; y?: number; z?: number }, f: () => void) => mix.after(o.x === undefined ? 0 : late(Math.hypot(o.x - mix.lx, o.y! - mix.ly, mix.up(o)), mix.speed), f);

function play(name: string, o: Any = {}) {
  if (!mix.ready || !name || claimed(name) || (name.startsWith('step.') && claimed('step'))) return;
  const q: Opt = { x: o.x, y: o.y, z: o.z, vol: o.vol, pitch: o.pitch };
  if (name.startsWith('foe.') && o.id !== undefined) { q.pitch = (o.pitch || 1) * throat(o) * (o.rank === 'named' ? 0.8 : 1); if (name === 'foe.idle' && Math.random() < 0.2) name = 'foe.shuffle'; }
  else if (name.startsWith('man.')) { // a line of its own for every kind of moment: man.spot, man.hurt and so on; man.spot.2 is a second voice if you record one
    const id = String(o.pid ?? o.id ?? ''); let h = 0; for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0; h = Math.abs(h); q.pitch = 0.92 + hash(h) * 0.2; if (R[name + '.' + ((h % 4) + 1)]) name += '.' + ((h % 4) + 1); }
  else if (mine(o)) { const base = String(G?.player?.weapon?.base || 'fists'); if (/^hit\.(blunt|blade|heavy)$/.test(name) && HIT[base]) { if (name === 'hit.heavy') P(name, { ...q, vol: 0.7 }); name = HIT[base]; } else if (/^swing\.(light|heavy)$/.test(name) && SWING[base]) { if (name === 'swing.heavy') { q.pitch = 0.84; q.vol = (q.vol ?? 1) * 1.25; } name = SWING[base]; } }
  if (/^(pistol|shotgun|rifle)$/.test(name)) { P(name, q); arrive(q, () => { scene.bang(45); mix.duck(0.5, 0.7); }); answer(q, name === 'pistol' ? 0.55 : name === 'rifle' ? 1 : 0.85, name === 'shotgun' ? 0.85 : 1); P(name === 'shotgun' ? 'casing.shell' : 'casing', { x: q.x, y: q.y, at: rnd(0.3, 0.5), vol: 0.8 }); return; }
  if (name.startsWith('blast')) { const d = q.x === undefined ? 0 : Math.hypot(q.x - mix.lx, q.y! - mix.ly, mix.up(q)), k = name === 'blast.small' ? 0.6 : name === 'blast.huge' ? 1.25 : 1; P(name, q);
    if (name !== 'blast.far') { // close by it hits the chest and dirt comes down, far off only the rumble arrives
      answer(q, 0.9 * k, 0.55 / Math.sqrt(k)); if (d < 60) { P('blast.chest', { ...q, vol: (q.vol ?? 1) * k, pitch: 1 / Math.sqrt(k), part: true }); if (d < 30) P('blast.debris', { ...q, vol: (q.vol ?? 1) * k, at: 0.35 + d / 60, part: true }); } if (d > 45) P('blast.far', { ...q, vol: (q.vol ?? 1) * k * Math.min(1, (d - 45) / 90), part: true }); } arrive(q, () => { scene.bang(80); mix.duck(Math.max(0.2, 0.75 - d / 90), 2.2); }); if (name !== 'blast.small') scene.rattle(d, late(d, mix.speed)); if (d < 11) { mix.muffle(0.72 - d * 0.03, 0.03); setTimeout(() => mix.muffle(0, 0.9), 900); } return; }
  if (name.startsWith('step.')) { q.vol = (q.vol ?? 1) * 1.5; name = 'step.' + (FLOOR[name.slice(5)] || name.slice(5)); }
  P(name, q);
}
/** the street, the woods or the cellar throws a big noise back */
function answer(q: Opt, vol: number, pitch: number) { P('tail.' + scene.tail, { x: q.x, y: q.y, z: q.z, vol: (q.vol ?? 1) * vol, pitch, at: 0.012, part: true }); }
/** Loops with a class of their own, by name: made with (mixer, name, what the mixer knows of the name), and handed everything the caller passes, every frame */
export const LOOPS: Record<string, new (m: Mixer, name: string, def: Any) => { name: string; set(o: Any): void; stop(tc?: number): void }> = {};
function loop(id: string, name: string, o: Any) {
  if (!o) { mix.loop(id, name, null); return; } if (!mix.ready || /^(rain|wind|crickets)$/.test(name)) return; // weather belongs to the scene
  const own = LOOPS[name]; if (own) { let l: Any = mix.loops.get(id); if (l && l.name !== name) { l.stop(0.3); l = null; } if (!l) mix.loops.set(id, (l = new own(mix, name, mix.def(name)) as Any)); l.set(o); return; }
  const q: Opt = { x: o.x, y: o.y, z: o.z, vol: o.vol, pitch: o.pitch, dop: o.dop };
  if (name !== 'engine.car' && name !== 'engine.moto') { mix.loop(id, name, q); return; }
  const V = o.car || G?.player?.vehicle, M = (MOTORS[V?.motor] ? V.motor : MOTOR_OF[V?.model] || MOTOR_OF[String(V?.uid || '').split('-')[0]]) || (name === 'engine.moto' ? 'cruiser' : 'wagon'); let l: Any = mix.loops.get(id); // engines blend by revs instead of only changing pitch
  if (l && l.name !== M) { l.stop(0.3); l = null; } if (!l) mix.loops.set(id, (l = new Engine(mix, M, M))); l.set(q);
}
let passing = new Map<string, { x: number; y: number; d: number; dop: number }>();
/** the engines and tires of the five nearest cars that somebody else drives. Coming closer raises their pitch a little, going away lowers it */
function traffic(g: Any, dt: number) {
  const C = g.veh, on = new Map<string, any>(); if (C?.fleet && C.live && C.VEHICLES && !g.world?.level) { const L: [number, any][] = []; for (const v of C.fleet()) { if (v.uid === g.player?.vehicle?.uid || v.wrecked) continue; const d = hyp(v.x - mix.lx, v.y - mix.ly); if (d < 85 && (Math.abs(C.live(v).u) > 0.4 || passing.has(v.uid))) L.push([d, v]); }
    for (const [d, v] of L.sort((a, b) => a[0] - b[0]).slice(0, 5)) { const s = C.live(v), kind = C.VEHICLES[v.model]?.kind; if (kind === 'bicycle') continue; const was = passing.get(v.uid), near = was && dt > 0 ? (was.d - d) / dt : 0, dop = (was?.dop ?? 1) + (Math.max(0.86, Math.min(1.16, 1 + (near / 343) * 2.4)) - (was?.dop ?? 1)) * Math.min(1, dt * 7), sp = Math.abs(s.u);
      on.set(v.uid, { x: v.x, y: v.y, d, dop }); loop('car.' + v.uid, kind === 'moto' ? 'engine.moto' : 'engine.car', { x: v.x, y: v.y, vol: 0.4 + (s.throttle || 0) * 0.4, pitch: 0.55 + (s.rpm || 0) * 1.15, dop, car: v }); mix.loop('roll.' + v.uid, 'engine.roll', sp > 3 ? { x: v.x, y: v.y, vol: Math.min(1.1, sp / 14) * (1 + (g.weather?.wet || 0) * 0.5), pitch: 0.75 + sp / 45, dop } : null); } }
  for (const id of passing.keys()) if (!on.has(id)) { mix.loop('car.' + id, '', null); mix.loop('roll.' + id, '', null); } passing = on;
}
export const sound: Sound & { mix: Mixer; /** where the player is and what can be heard there */ scene: Scene; mono(on: boolean): void; /** has sounds made ahead, so that the first of them is not late */ prepare(names: string[]): void; has(n: string): boolean; names(): string[]; debug(): string[] } = {
  play, loop, update(dt: number, g: Game) { G = g; scene.screen = over(g); /* asked for, not only told: the title opens before anything listens */ if (mix.ready) { scene.update(dt, g); traffic(g, dt); } }, start: () => { mix.start(); }, volume: (k: Any, v: number) => mix.volume(k, v), mono: (on: boolean) => mix.mono(on), mix, scene, has: (n) => mix.has(n), prepare: (names) => mix.prepare(names), names: () => mix.names,
  /** what is sounding right now, for tests */ debug: () => [mix.ctx?.state, 'music ' + scene.score.now, 'playing ' + mix.playing, ...[...mix.loops].map(([k, l]) => `${k}=${l.name}`)],
};

// ---------- the bus
function wire(g: Any) {
  const on = (e: string, f: (p: Any) => void) => g.bus.on(e, (p: Any) => { if (mix.ready) try { f(p || {}); } catch (x) { g.oops?.('sound.' + e, x); } }), at = (p: Any): Opt => ({ x: p.x, y: p.y });
  let doors = 0, panes = 0, paneT = 0;
  on('step', (e) => { claim('step', 40); const f = FLOOR[e.mat] || 'road', v = e.crouch ? 0.3 : e.run ? 1.15 : 0.8, snow = !scene.c.indoor && g.atmos?.lying?.snow > 0.4; P('step.' + (snow ? 'snow' : f), { vol: v, pitch: rnd(0.94, 1.06) * (e.run ? 0.95 : 1), lp: e.crouch ? 2400 : undefined });
    if (e.run) P('step.weight', { vol: 0.8, part: true }); if (!e.crouch) P('step.gear', { vol: e.run ? 1.3 : 0.7, part: true }); if (scene.c.level > 0 && f !== 'wood' && Math.random() < 0.12) P('house.creak', { vol: 0.5, part: true }); if (g.weather?.wet > 0.55 && f === 'road' && !scene.c.indoor) P('step.water', { vol: v * 0.4 }); });
  on('swing', ({ w, heavy }) => { for (const x of [w?.pre, w?.suf]) for (const n of ['add.swing.' + x, 'charm.' + x]) if (x && mix.has(n)) P(n, { vol: heavy ? 1.1 : 0.85, at: 0.03 }); });
  on('hit', (e) => { const o = at(e.d || {}); if (e.kind === 'melee' || !e.kind) for (const x of [e.w?.pre, e.w?.suf]) if (x && mix.has('add.hit.' + x)) P('add.hit.' + x, { ...o, at: 0.012 }); if (e.d?.affix?.includes('shielded') && e.kind !== 'fire') P('hit.shield', o); if (e.d?.affix?.includes('frozen')) P('hit.ice', { ...o, vol: 0.7 }); if (e.kind === 'gun') P('hit.gunflesh', o); if (e.crit) P('crit', o); if (e.d?.affix && e.d.hp > 0 && Math.random() < 0.7) P('foe.hurt', { ...o, at: 0.07, pitch: throat(e.d) }); });
  on('kill', (e) => { const o = at(e.d || {}); if (e.kind !== 'fire' && e.kind !== 'skill') P('kill', { ...o, vol: e.heavy || e.crit ? 1.1 : 0.7 }); P('foe.fall', { ...o, at: rnd(0.4, 0.6) }); });
  on('playerHurt', (e) => { claim('hurt'); P('hurt'); if (e.dmg > 18) { mix.muffle(0.4, 0.02); setTimeout(() => mix.muffle(0, 0.4), 220); } });
  on('playerDown', () => { claim('playerdown', 400); P('player.death'); mix.muffle(0.75, 0.5); mix.duck(0.7, 4); scene.score.force(DOWN_MUSIC, 14); }); on('wake', () => mix.muffle(0, 1.4));
  on('door', (e) => { const now = performance.now(); if (now - doors < 30) return; doors = now; claim(e.open ? 'door.open' : 'door.close', 60); P(e.open ? 'door.open' : 'door.close', at(e)); });
  on('glass', (e) => { claim('glass'); const now = performance.now(); panes = now - paneT < 160 ? panes + 1 : 1; paneT = now; if (panes < 4) P('glass', at(e)); scene.bang(14); }); on('noise', (e) => { if (e.r > 24) arrive(e, () => scene.bang(e.r)); });
  on('cardFound', ({ card }) => { claim('card.found', 200); P('card.found'); if (mix.has('rarity.' + card?.rarity)) P('rarity.' + card.rarity, { at: 0.35 }); }); on('cardPinned', () => { claim('card.pin'); P('card.pin'); }); on('cardPlayed', () => P('card.play', { pitch: rnd(0.96, 1.04) }));
  on('nodeBought', ({ school, size }) => { P('node.buy'); if (mix.has('node.' + school)) P('node.' + school); if (size && mix.has('node.' + size)) P('node.' + size, { at: 0.15 }); });
  on('weaponFound', ({ w }) => { claim('weapon.found', 200); P('weapon.found'); if (mix.has('rarity.' + w?.rarity)) P('rarity.' + w.rarity, { at: 0.4, vol: 0.8 }); }); on('weaponChanged', () => P('swap')); on('crafted', () => P('weapon.upgrade'));
  on('vehicleIn', ({ v }) => { if (MOTOR_OF[v?.model] && v.fuel > 0) { claim('car.start', 1500); P('car.start', { ...at(v), pitch: v.model === 'bus' ? 0.8 : 1 }); } }); on('vehicleOut', ({ v }) => { if (MOTOR_OF[v?.model]) P('car.stop', { ...at(v), vol: 0.7 }); }); on('vehicleTrack', () => P('track.full'));
  on('ram', ({ d, speed }) => { P('foe.ram', { ...at(d || {}), vol: Math.min(1.3, 0.5 + (speed || 8) / 18) }); mix.duck(0.3, 0.5); }); on('bandage', () => { claim('bandage', 200); P('heal'); }); on('hordeNear', () => scene.horde());
  on('collapse', (e) => { const d = Math.hypot(e.x - mix.lx, e.y - mix.ly), k = Math.min(1, 0.4 + (e.n || 1) / 40); answer(at(e), 0.7 * k, 0.6); arrive(e, () => { scene.bang(40 + 40 * k); if (d < 45) mix.duck(0.55 * k * (1 - d / 60), 2.4); }); }); // the street throws it back, and the birds hold their breath
  on('lightning', (e) => scene.lightning(e.x, e.y, e.dist ?? 900, !!e.near)); on('screen', ({ id }) => { scene.screen = over(g); if (id === 'web') P('web.open'); }); on('goal', () => { claim('goal'); P('goal.new'); }); on('loaded', () => scene.score.force('')); on('newGame', () => scene.score.force(''));
}
const nextSay = new WeakMap<object, number>();
function animals(g: Any) { const t = mix.now; for (const a of g.animals || []) { const s = ANIMAL_TALK[a.kind]; if (!s || a.dead || a.hp <= 0 || hyp(a.x - mix.lx, a.y - mix.ly) > 70) continue; const n = nextSay.get(a); if (n === undefined || t > n) { nextSay.set(a, t + s[1] * rnd(0.6, 1.6)); if (n !== undefined && scene.hush < 0.6) P(s[0], { x: a.x, y: a.y }); } } }

let slow = 0, ready = false;
/** the screen that lies over the world and holds its sounds back. Behind a live one the world goes on, and so does what is heard of it */
const over = (g: Any): string => { const s = g.ui?.screen; return !s || (s.live && !s.film) ? '' : s.id || ''; };
const mod: Module = { id: 'sound', init(g) { G = g; mix.g = g; mix.reset(); /* thunder of the game before */ scene.screen = ''; const b = g.bus as Any; if (!b.soundWired) { b.soundWired = 1; wire(g); } }, update(g, dt) { if (!mix.ready) return; if (g.breaking && !ready) { ready = true; mix.ahead(mix.names.filter((n) => n.startsWith('wreck.'))); } if ((slow += dt) > 0.3) { slow = 0; animals(g); } } };
// browsers allow sound only after a click, a key or a touch
if (typeof addEventListener !== 'undefined') for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => mix.start(), { passive: true });
export default mod;
