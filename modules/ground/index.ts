// Ground that remembers: prints of everybody, bare paths, ruts, bowls of blasts, blood and mud on soles, all of which fade, can be read and can be followed.
// trails.ts keeps the records, prints.ts draws them, src/press.ts puts them into the ground, follow.ts goes after them. This file connects them with the game.
import type { Game } from '../../src/game';
import type { Ground, Module, Prints } from '../../src/api';
import { RISE } from '../../src/gfx';
import { look } from '../../src/humans';
import { touched } from '../../src/marks';
import { OPTIONS } from '../../src/options';
import { Earth, FLAT, PM, PN, PRESS_GLSL, PRESS_MARK, TILE } from '../../src/press';
import { DEEP, MARKS, SOFT, T, TEX } from '../../src/tex';
import { clamp, hyp, yawFrame } from '../../src/util';
import { SURFACES } from '../../game/art';
import { lead, scent } from './follow';
import { Brush, piece, way } from './prints';
import { FEET as FOOTS, JUMP, SOILS, Trails, put, take } from './trails';
import type { Foot, Options, Soil } from './types';
export type { Foot, Options, Soil } from './types';

/** what each kind of animal leaves */
export const FEET: Record<string, Foot> = { dog: 'paw', fox: 'paw', coyote: 'paw', wolf: 'paw', bear: 'paw', cat: 'paw', raccoon: 'paw', lion: 'paw', tiger: 'paw', badger: 'paw', rabbit: 'paw', deer: 'hoof', buck: 'hoof', cow: 'hoof', horse: 'hoof', goat: 'hoof', boar: 'hoof', pig: 'hoof', sheep: 'hoof', moose: 'hoof', elk: 'hoof', bison: 'hoof' };
/** how surfaces take prints: the soil, and how deep a foot sinks. Others go by `soft` and `deep` in SURFACES */
const GIVES: Record<string, [Soil, number]> = { grass: ['grass', .5], moss: ['grass', .62], leaflitter: ['grass', .45], crop: ['grass', .5], gravel: ['gravel', .36], rubble: ['gravel', .3], dirt: ['dirt', .6], mud: ['mud', 1], plow: ['mud', .85], sand: ['sand', .85], ash: ['sand', .9], snow: ['snow', .9], frost: ['snow', .7] };
/** marks that go, and what kind of life they have: see LIFE in trails.ts. Glass, paper and casings stay */
const FADES: Record<string, string> = { redfootprints: 'blood', redspatter: 'blood', reddrops: 'blood', dragtrail: 'blood', redpool: 'pool', scorch: 'scorch', skidmarks: 'skid', wheelmud: 'sole', mudprints: 'sole', boottracks: 'story', pawtracks: 'story', hooftracks: 'story', tiretracks: 'story' };
/** what this module leaves on hard ground, over and over: it makes room for itself, so that it never pushes out what a story or a fight left there */ const OWN = new Set(['mudprints', 'wheelmud', 'reddrops', 'redfootprints', 'skidmarks'].map((k) => MARKS.indexOf(k)));
/** story marks that become prints in the ground: foot, size, and whether two of them lie side by side */
const TAKES: Record<string, Foot> = { boottracks: 'boot', pawtracks: 'paw', hooftracks: 'hoof', tiretracks: 'wheel' };
const NAMES: Record<Foot, [string, string]> = { boot: ['Boot prints, still fresh.', 'Boot prints, some hours old.'], bare: ['Bare footprints, still fresh.', 'Bare footprints, some hours old.'], paw: ['Paw prints, still fresh.', 'Paw prints, some hours old.'], hoof: ['Hoof prints, still fresh.', 'Hoof prints, some hours old.'], wheel: ['Tire tracks, still fresh.', 'Tire tracks, some hours old.'], bike: ['Tire tracks, still fresh.', 'Tire tracks, some hours old.'] };
const HARD = 0, MUD = SOILS.indexOf('mud'), LYING = SOILS.indexOf('lying'), PLAYER = 0, PEOPLE = 1, ANIMALS = 2, FOES = 3, WHEELS = 4, LOOSE = 5, FAR = 46;
/** glow of a trail, from fresh to old */ const FRESH = [1, .72, .26], OLD = [.30, .58, 1];

export interface GroundModule extends Module, Ground {
  trails: Trails; sheet: Earth; options: Options;
  /** false: as if the module were not there, to compare. The records stay */ on: boolean;
  /** hours of dry weather go by at once */ later(hours: number): void;
}
export function ground(options: Options = {}): GroundModule {
  const t = new Trails(options.life), sheet = new Earth(), brush = new Brush(sheet), O = options; let G: any = null, on = true, fresh = true, last = 0, frame = 0, fadeT = 0, pageAt = 0, tileT = 0, tileAt = 0, snowy = false, scanT = 0, blood = true, sums = new Int32Array(sheet.due.length), wild: any[] = [];
  const soils = new Uint8Array(256), deep = new Float32Array(256), wheels = new WeakMap<object, any>(), skids: number[] = [];
  /** beside every page of World.marks: when each mark was made, on the wear clock, and how strong it was */ let ages: Record<string, number[]> = {}; let strong = 1, /** the soot of a blast lies thin over the bowl it left */ thinner = 1, drawn: Record<string, number> = {}; const lives = MARKS.map((m) => (FADES[m] ? 1 : 0));
  TEX.forEach((n, i) => { const like = SURFACES[i]?.[2], g = GIVES[n] || (SOFT.has(i) ? (like && GIVES[like]) || ['dirt', DEEP.has(i) ? .8 : .4] : null); soils[i] = g && SOFT.has(i) ? SOILS.indexOf(g[0]) : HARD; deep[i] = O.soft?.[n] ?? (g && SOFT.has(i) ? g[1] : 0); if (O.soft?.[n] === 0) soils[i] = HARD; });
  if (!OPTIONS.some((o) => o.key === 'tracks')) OPTIONS.splice(OPTIONS.findIndex((o) => o.key === 'fx') + 1, 0, { page: 'Picture', key: 'tracks', name: 'Tracks on the ground', note: 'Feet and wheels press dents into soft ground. Simple only colors them. Others can follow your tracks either way.', start: 2, choices: ['Off', 'Simple', 'Full'], when: (g: any) => !!g.ground });

  const w = () => G.world, shown = () => on && G.settings.tracks !== 0;
  /** what lies here: a number of SOILS, or -1 for water and places where nothing can be left */
  const soilAt = (x: number, y: number) => { const W = w(), X = Math.floor(x), Y = Math.floor(y), sea = G.waters; if (sea && sea.at(x, y).depth > .2) return -1; if (W.level || W.indoor(X, Y)) return HARD; const m = W.material(X, Y); if (m === T.water) return -1; if (G.weather.cover > .3) return LYING; return soils[m] ?? HARD; };
  const sink = (x: number, y: number, s: number) => s === LYING ? .62 : s === HARD ? 0 : (deep[w().material(Math.floor(x), Math.floor(y))] ?? 0) * (s === MUD ? .75 + .25 * clamp(G.weather.wet) : 1 + .3 * clamp(G.weather.wet));
  /** leaves a mark that starts out weaker than usual */
  const mark = (k: string, x: number, y: number, size: number, a: number, left = 1) => { const W = w(), page = Math.floor(x / 32) + ',' + Math.floor(y / 32) + W.tag, L = W.marks[page]; if (L?.length >= 300) for (let i = 0; i < L.length; i += 5) if (OWN.has(L[i])) { L.splice(i, 5); ages[page]?.splice(i / 5 * 2, 2); touched(L); W.markQ.add(page); break; } strong = left; try { w().mark(k, x, y, size, a); } finally { strong = 1; } };
  const lay = (c: number, o: any, x: number, y: number, kind: number, soil: number, k: number, size: number, a: number, smells = false) => {
    const link = o._gn && t.n[o._gi] === o._gn && hyp(x - t.x[o._gi], y - t.y[o._gi]) < JUMP ? o._gi : -1, i = t.lay(c, x, y, w().level, kind, soil, k, c === PLAYER ? 0 : o.id || 0, size, link, a, smells); o._gi = i; o._gn = t.n[i];
    if (soil !== HARD && soil !== LYING) { if (!w().level && sheet.has(x * PM, y * PM, 48)) way(t, i, brush.whole()); if (O.paths !== false && k > 0) { const was = t.bald(x, y); t.tread(x, y, kind === 4 ? 5 : kind > 1 && kind < 4 ? 2.2 : 3.4); const q = ((Math.floor(y * PM) & (PN - 1)) >> 6) * sheet.tt + ((Math.floor(x * PM) & (PN - 1)) >> 6); wornT[q] = 1; if (t.bald(x, y) !== was) thin.add(Math.floor(x / 32) + ',' + Math.floor(y / 32)); } } return i;
  };
  /** pages where the grass that stands has to be built anew, one in a while */ const thin = new Set<string>(); let thinT = 0;
  /** no grass grows in a bowl or on a bare path. Asked when a page is built, on top of what modules/nature says */
  const bald = () => { const W = w(), was = W.groundLook; W.groundLook = (x: number, y: number) => { const o = was?.(x, y), b = on ? t.bald(x, y) : 0; return b ? { ...o, h: b > 1 ? 0 : (o?.h ?? .8) * .45, bloom: 0, flower: undefined } : o; }; regrown(); };
  const regrown = () => { const W = w(), all = new Set<string>(); for (const b of t.bowls) for (const e of [-1, 1]) for (const i of [-1, 1]) all.add(Math.floor((b.x + e * b.r) / 32) + ',' + Math.floor((b.y + i * b.r) / 32)); for (const q of t.pages.values()) if (q.d.some((v) => v > 60)) all.add(q.cx + ',' + q.cy); for (const k of all) { const [x, y] = k.split(',').map(Number); if (!W.level) W.redraw(x * 32, y * 32, true); } };
  /** pieces whose paths have grown */ const wornT = new Uint8Array(sheet.due.length);
  /** somebody on foot. stride: metres from one print to the next */
  function step(c: number, o: any, stride: number, kind: number, size: number) {
    const x = o.x, y = o.y; if (o._gx === undefined) { o._gx = x; o._gy = y; return; } const dx = x - o._gx, dy = y - o._gy, d2 = dx * dx + dy * dy; if (d2 < stride * stride) return; o._gx = x; o._gy = y; if (d2 > JUMP * JUMP) { o._gn = 0; return; }
    const s = soilAt(x, y), a = Math.atan2(dy, dx); if (s < 0) { o._gn = 0; o._gm = 0; return; } const k = sink(x, y, s);
    if (s !== HARD || c === PLAYER) lay(c, o, x, y, kind, s, k, size, a, c === PLAYER); else o._gn = 0;
    // mud comes along on the soles
    if (kind < 2 && s !== LYING) { if (s === MUD || s !== HARD && G.weather.wet > .55 && k > .5) o._gm = s === MUD ? 9 : 5; else if (s === HARD && o._gm > 0) { const e = (o._gf = -(o._gf || 1)) * .13; mark('mudprints', x - Math.sin(a) * e, y + Math.cos(a) * e, .46 * size, a + Math.PI / 2, o._gm / 9); o._gm--; } else if (s !== HARD && o._gm > 0) o._gm--; }
    if (c === PLAYER && s === HARD) { if (w().marksNear(x, y, .6).some((q: any) => q.k === 'redpool')) o._gr = 7; else if (o._gr > 0) { o._gr--; mark('redfootprints', x, y, .6, a + Math.PI / 2, .3 + o._gr / 10); } }
  }
  function bleeds(o: any, c: number) { return o.status?.bleed || c !== FOES && o.hp < o.hpMax * .35 && o.hp > 0; }
  function drip(o: any, c: number) { if (!bleeds(o, c)) { if (o._gb) o._gb = 0; return; } const X = o._bx ?? (o._bx = o.x), Y = o._by ?? (o._by = o.y), d = hyp(o.x - X, o.y - Y); if (d < 1.3) return; o._bx = o.x; o._by = o.y; if (d < JUMP && soilAt(o.x, o.y) >= 0) mark('reddrops', o.x + ((frame * 7) % 5 - 2) * .06, o.y + ((frame * 3) % 5 - 2) * .06, .62, frame % 6, .6 + .4 * clamp(1 - o.hp / o.hpMax)); }
  /** cars, bikes, everything on wheels */
  function roll(v: any, x: number, y: number, a: number, W: number, back: number, kind: number) {
    let s = wheels.get(v); if (!s) wheels.set(v, s = { id: [...String(v.uid || '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 8191, 7), _gx: 1e9, _gy: 0 }); x -= Math.cos(a) * back; y -= Math.sin(a) * back; const dx = x - s._gx, dy = y - s._gy, d2 = dx * dx + dy * dy; if (d2 < .16) return; const turn = Math.abs(Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a))); if (d2 < 2.56 && !(turn > .12)) return; s._gx = x; s._gy = y; s.a = a; if (d2 > 25) { s._gn = 0; return; }
    const g = soilAt(x, y); if (g < 0 || w().level) { s._gn = 0; s._gm = 0; return; } if (g !== HARD) { lay(WHEELS, s, x, y, kind, g, g === LYING ? .74 : Math.min(1, sink(x, y, g) * 1.25), kind === 4 ? W * .42 : 1, a); s._gm = g === MUD ? 14 : g !== LYING && G.weather.wet > .5 ? 8 : Math.max(0, (s._gm || 0) - 1); } else { s._gn = 0; if (s._gm > 0) { for (const e of kind === 4 ? [-1, 1] : [0]) mark('wheelmud', x - Math.sin(a) * e * W * .42, y + Math.cos(a) * e * W * .42, 1.7, a + Math.PI / 2, s._gm / 14); s._gm--; } }
  }

  /** Time goes on: what the clock says since it last looked, also when somebody slept. A cutscene that plays at another hour takes none. Gives the hours back */
  function pass(least: number) { const S: any = G.weather, now = G.day * 24 + G.hour, gone = Math.max(least, G.cut ? 0 : Math.min(24 * 60, now - last)); if (!G.cut) last = now; t.tick(gone, clamp(S.rain || 0), (.0004 + (S.snow || 0) * .009) / G.hourRate, O.rain ?? 7); return gone; }
  /** a flood washes away what it stands over: earth in seconds, blood and soot in a minute or two */
  function wash() { const sea = G.waters, p = G.player; if (!sea?.at || w().level) return; const D = sheet.due; t.each(p.x - 40, p.y - 40, p.x + 40, p.y + 40, 0, (i) => { if (t.soil[i] !== LYING && sea.at(t.x[i], t.y[i]).depth > .12) { t.born[i] -= 2; const j = ((Math.floor(t.y[i] * PM) & (PN - 1)) >> 6) * sheet.tt + ((Math.floor(t.x[i] * PM) & (PN - 1)) >> 6); if (sheet.has(t.x[i] * PM, t.y[i] * PM, 48)) D[j] = 1; } });
    for (const page of w().markMeshes.keys()) { const L = w().marks[page]; if (!L || page.includes('@')) continue; const A = agesOf(page, L.length / 5), [cx, cy] = page.split(',').map(Number); for (let i = 0; i < L.length; i += 5) if (lives[L[i]] && sea.at(cx * 32 + L[i + 1] / 16, cy * 32 + L[i + 2] / 16).depth > .12) A[i / 5 * 2] -= t.life[FADES[MARKS[L[i]]]] / 80; } }

  // ---------- marks on hard ground, which fade
  const prints: Prints = {
    take(k, x, y, size, a, lv) {
      thinner = 1; if (k === 'scorch' && !lv && size > 3 && soilAt(x, y) > HARD) thinner = .5; if (lv || w().indoor(x, y)) return false; if (k !== 'crater' && !TAKES[k]) return false; const s = soilAt(x, y); if (s <= HARD || s === LYING) return false; if (k === 'crater') { self.bowl(x, y, size * .66); return true; }
      const kind = TAKES[k], n = FOOTS.indexOf(kind), dir = a - Math.PI / 2, i = t.lay(LOOSE, x, y, 0, n, s, Math.max(.45, sink(x, y, s)), 0, kind === 'wheel' ? clamp(size * .4, .3, .9) : clamp(size / .62, .6, 2), -1, dir); if (sheet.has(x * PM, y * PM, 48)) way(t, i, brush.whole()); return true;
    },
    made(page) { const n = (w().marks[page]?.length || 5) / 5 - 1, L = agesOf(page, n); L[n * 2] = t.wear; L[n * 2 + 1] = strong * thinner; drawn[page] = -1; },
    lost(page, n) { ages[page]?.splice(0, n * 2); },
    left(page, i) { const L = w().marks[page], q = (L[i] as number) | 0; if (!lives[q]) return 1; const A = agesOf(page, L.length / 5), j = i / 5 * 2, life = t.life[FADES[MARKS[q]]]; return clamp(A[j + 1] * (1 - (t.wear - A[j]) / life)); },
  };
  /** marks from before the module was there count as made today */ const agesOf = (page: string, n: number) => { const L = ages[page] ||= []; while (L.length < n * 2) L.push(t.wear, 1); return L; };
  /** one page a second gets drawn again, when an eighth of something on it has gone, and what is gone altogether leaves the list */
  function fade() { const W = w(), K = [...W.markMeshes.keys()] as string[]; if (!K.length) return; for (let n = 0; n < K.length; n++) { const page = K[pageAt++ % K.length], L = W.marks[page]; if (!L) continue; let sum = 0, gone = false; for (let i = 0; i < L.length; i += 5) if (lives[L[i]]) { const v = Math.ceil(prints.left(page, i) * 8); sum = Math.imul(sum, 31) + v | 0; if (!v) gone = true; } if (drawn[page] === sum) continue; const first = drawn[page] === undefined; if (gone) { const A = ages[page], B: number[] = []; let m = 0; for (let i = 0; i < L.length; i += 5) if (!lives[L[i]] || prints.left(page, i) > 0) { for (let j = 0; j < 5; j++) L[m + j] = L[i + j]; m += 5; B.push(A?.[i / 5 * 2] ?? t.wear, A?.[i / 5 * 2 + 1] ?? 1); } L.length = m; ages[page] = B; touched(L); } drawn[page] = sum; if (gone || !first) { W.markQ.add(page); return; } } }
  const keep = (k: string, x: number, y: number, _s: number, a: number) => { if (k === 'track') return soilAt(x, y) > HARD; if (k !== 'skid' || w().indoor(x, y)) return false; for (let i = 0; i < skids.length; i += 2) if (hyp(skids[i] - x, skids[i + 1] - y) < .62) return true; skids.push(x, y); if (skids.length > 24) skids.splice(0, 2); mark('skidmarks', x, y, 1.05, a + Math.PI / 2); return true; };

  // ---------- the picture
  const plug = () => G.gfx?.plug?.({ def: 'PRESS', low: true, ground: PRESS_GLSL(), staticFS: PRESS_MARK, bind(pass: string, u: any, gfx: any) { if (pass !== 'ground') return; const gl = gfx.gl; sheet.send(gl); gl.uniform1i(u.uPress, 23); const v = shown() && !G.world.level; gl.uniform4f(u.uPressAt, sheet.cx / PM, sheet.cy / PM, v ? 1 : 0, G.settings.tracks === 1 ? 1 : 0); } });
  const checksum = (i: number) => { const x = (i % sheet.tt) * TILE, y = (i / sheet.tt | 0) * TILE, d = sheet.d; let s = 1; for (let j = y; j < y + TILE; j += 1) for (let o = (j * PN + x) * 2, e = o + TILE * 2; o < e; o += 2) s = Math.imul(s, 31) + d[o] + d[o + 1] * 7 | 0; return s; };
  function paint(i: number) { const tt = sheet.tt, M = tt - 1, mx = sheet.cx / TILE - tt / 2, my = sheet.cy / TILE - tt / 2, X = mx + (((i % tt) - mx) & M), Y = my + (((i / tt | 0) - my) & M), had = sheet.sent[i], was = sums[i], fresh = sheet.due[i]; wornT[i] = 0; const any = piece(t, brush, X * TILE, Y * TILE); sums[i] = any ? checksum(i) : 0; if (!fresh && had === (any ? 1 : 0) && was === sums[i]) sheet.tile[i] = 0; }
  function picture(dt: number) {
    const P = G.player, c = G.cam, up = P.vehicle?.fly && G.ht < 14 ? Math.max(0, c.z - .8) * RISE : -1, p = up < 0 ? P : { x: c.x - up, y: c.y - up }; /* for one who flies far below the camera, the ground in the middle of the picture */ if (w().level) return; const jump = Math.abs(p.x * PM - sheet.cx) > 640 || Math.abs(p.y * PM - sheet.cy) > 640; sheet.follow(p.x, p.y); const tt = sheet.tt, M = tt - 1, mx = sheet.cx >> 6, my = sheet.cy >> 6; let n = jump ? 999 : 2; if (jump) sums.fill(0);
    if (sheet.due.indexOf(1) >= 0) for (let r = 0; r <= tt / 2 && n > 0; r++) for (let y = -r; y <= r && n > 0; y++) for (let x = -r; x <= r && n > 0; x += Math.abs(y) === r ? 1 : Math.max(1, 2 * r)) { const i = ((my + y) & M) * tt + ((mx + x) & M); if (sheet.due[i]) { paint(i); n--; } }
    if ((tileT += dt) < .1 || n < 2) return; tileT = 0; let i = wornT.indexOf(1); if (i < 0 || frame % 3) for (let j = 0; j < sheet.due.length; j++) { tileAt = (tileAt + 1) % sheet.due.length; if (sheet.some[tileAt]) { i = tileAt; break; } } if (i >= 0) paint(i);
  }

  // ---------- being tracked
  let turn = 0; function notice() {
    const p = G.player, P = G.people as any[]; if (!P.length || p.down || G.flags.safe) return; const o = P[turn++ % P.length]; if (!o.fi || o.dead || o.side === 'player' || o.side === 'folk' || o.m !== 'idle' || o.yield || o.riding || o.camp?.open || (o._gt || 0) > G.t || hyp(o.x - p.x, o.y - p.y) > 60 || !G.isFoe(o)) return;
    const i = t.newest(o.x, o.y, 2.2 * (1 - .45 * G.night), w().level, (q) => t.crowd(q) === PLAYER && t.left(q) > .25 && t.age(q) < 1.5); if (i < 0 || !w().ray(o.x, o.y, t.x[i], t.y[i])) return; o._gt = G.t + 90; look(G, o, t.x[i], t.y[i], .5); if (o.m === 'look') { o.m = 'search'; o.mT = G.t + 12; o.sus = Math.max(o.sus, .3); } }
  function read() { const p = G.player, i = t.newest(p.x, p.y, 2.6, w().level, (q) => t.crowd(q) !== PLAYER && t.left(q) > .06); if (i < 0) return; const kind = FOOTS[t.kind[i]], age = t.age(i); G.ui.toast(NAMES[kind][age < 1.5 ? 0 : 1]); G.bus.emit('trackRead', { kind, who: t.who[i], age, a: t.a[i] }); }

  const self: GroundModule = {
    id: 'ground', trails: t, sheet, options: O,
    get on() { return on; }, set on(v) { if (on === v) return; on = v; if (G) { hook(); regrown(); } },
    later(h) { t.tick(h, 0, 0); if (G) { sheet.due.fill(1); } },
    init(g: any) {
      G = g; frame = 0; last = g.day * 24 + g.hour; blood = O.blood ?? !g.peaceful; sheet.cx = sheet.cy = 1e9; sums.fill(0); drawn = {}; /* a save may bring prints in snow that is just melting */ snowy = true; skids.length = 0; plug(); hook(); wild = []; thin.clear(); thinT = 0; fresh = true;
      // cars that are driven by others, and everything that throws somebody through the air, come by the world itself; here only what the bus tells
      g.bus.on('loaded', () => { drawn = {}; });
    },
    update(g: any, dt) {
      if (!on) return; if (fresh) { fresh = false; bald(); } const p = g.player, W = g.world, S: any = g.weather, gone = pass(dt * g.hourRate); frame++;
      const cover = S.cover || 0; if (cover > .3) snowy = true; else if (snowy && cover < .05) { snowy = false; t.thaw(); } if (gone > .4) for (let i = 0; i < sheet.due.length; i++) if (sheet.some[i]) sheet.due[i] = 1;
      const V = g.veh, cur = p.vehicle, D = V?.VEHICLES;
      if (!cur) { if (!(p.z > .3)) { step(PLAYER, p, .62 + .34 * (p.run || 0), 0, 1); if (blood) drip(p, PLAYER); } } else { p._gx = undefined; p._gn = 0; if (cur.uid && !cur.afloat && !cur.fly && !D) roll(cur, p.x, p.y, p.a, 1.8, 1.2, cur.kind === 'car' ? 4 : 5); }
      if (!W.level && D && V.fleet) for (const v of V.fleet()) if (Math.abs(v.x - p.x) < 60 && Math.abs(v.y - p.y) < 60) { const d = D[v.model]; if (d) roll(v, v.x, v.y, v.a, d.W, d.wb / 2, d.kind === 'car' ? 4 : 5); }
      if (O.people !== false) for (const o of g.people as any[]) { const u = o.x - p.x, v = o.y - p.y; if (u > FAR || u < -FAR || v > FAR || v < -FAR || o.dead || o.riding) continue; step(PEOPLE, o, .66, 0, .94); if (blood) drip(o, PEOPLE); }
      if (O.animals !== false) for (const o of g.animals as any[]) { const u = o.x - p.x, v = o.y - p.y; if (u > FAR || u < -FAR || v > FAR || v < -FAR || o.dead || o.z > .3) continue; let k = o._gk; if (k === undefined) { const f = O.feet?.[o.kind] ?? FEET[o.kind] ?? ''; k = o._gk = f ? FOOTS.indexOf(f) : -1; } if (k >= 0) { const s = clamp((o.r || .3) * 2.4, .55, 1.5); step(ANIMALS, o, .92 * s, k, s); if (blood) drip(o, ANIMALS); } }
      if (O.foes !== false) { let n = 0; for (const o of g.foes as any[]) { const u = o.x - p.x, v = o.y - p.y; if (u > 30 || u < -30 || v > 30 || v < -30 || o.dead) continue; if (n++ > 40) break; step(FOES, o, .6, 1, 1); if (blood) drip(o, FOES); } }
      if (g.settings.tracks !== 0) picture(dt); if ((fadeT += dt) > 1) { fadeT = 0; wash(); fade(); } if ((thinT += dt) > 8 && thin.size && !W.level) { thinT = 0; const k = thin.values().next().value!, [x, y] = k.split(',').map(Number); thin.delete(k); W.redraw(x * 32, y * 32, true); } if (O.hunt !== false) notice(); if (p.scan > scanT + .5) read(); scanT = p.scan;
    },
    draw(g: any) {
      const p = g.player; if (!on || !(p.scan > 0)) return; const P = g.fx.parts, near = wild; near.length = 0; t.each(p.x - 17, p.y - 17, p.x + 17, p.y + 17, w().level, (i) => { if (t.side[i] && t.crowd(i) !== PLAYER && t.left(i) > .05) near.push(i); }); if (near.length > 60) { near.sort((a, b) => hyp(t.x[a] - p.x, t.y[a] - p.y) - hyp(t.x[b] - p.x, t.y[b] - p.y)); near.length = 60; }
      P.reset(); P.shadow = 0; P.dissolve = clamp(1 - p.scan * 1.6); for (const i of near) { const k = clamp(t.age(i) / 5), run = .75 + .25 * Math.sin(g.t * 5 - (t.x[i] * Math.cos(t.a[i]) + t.y[i] * Math.sin(t.a[i])) * 1.3), c = FRESH.map((v, j) => (v + (OLD[j] - v) * k) * run); for (const e of [-1, 1]) { const a = t.a[i], F = yawFrame(t.x[i] - Math.sin(a) * e * .085, t.y[i] + Math.cos(a) * e * .085, .035, a - e * .72); P.box(F, 0, 0, 0, .27, .075, .02, c, .95); } } P.reset();
    },
    // ---------- for others
    depth(x, y) { return sheet.has(x * PM, y * PM) && !G?.world.level ? Math.max(0, sheet.d[((Math.floor(y * PM) & (PN - 1)) * PN + (Math.floor(x * PM) & (PN - 1))) * 2] - FLAT) / 127 : 0; }, worn: (x, y) => (t.bald(x, y) > 1 ? 1 : t.worn(x, y)),
    newest(x, y, r, kind) { const i = t.newest(x, y, r, w().level, (q) => t.left(q) > .05 && (!kind || FOOTS[t.kind[q]] === kind)); return i < 0 ? null : { kind: FOOTS[t.kind[i]], who: t.who[i], age: t.age(i), a: t.a[i], x: t.x[i], y: t.y[i] }; },
    lead(o, sense = 'eyes') { if (!on || O.hunt === false) return false; const had = o._gl, r = lead(t, o, w().level, G.t, sense, sense === 'nose' ? 0 : clamp(G.night)); if (r && !had) { o._gl = 1; G.bus.emit('trailFound', { o, x: o.hx, y: o.hy }); } else if (!r && had) { o._gl = 0; G.bus.emit('trailLost', { o }); } return r; },
    scent: (x, y) => (on && O.hunt !== false && G && !G.player.vehicle ? scent(t, x, y, w().level, G.player) : 0),
    press(x, y, r, k) { t.bowl(x, y, r, t.wear - (1 - clamp(k)) * t.life.bowl * .9); dirty(x, y, r * 1.8); }, bowl(x, y, r) { t.bowl(x, y, r); dirty(x, y, r * 1.8 + .5); if (G && !w().level) for (const a of [-r, r]) for (const b of [-r, r]) w().redraw(x + a, y + b); }, wipe(x, y, r) { t.wipe(x, y, r); dirty(x, y, r + 1); },
    snow(s, x0, y0, x1, y1) { t.each(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 0, (i) => { if (t.soil[i] !== LYING) return; const k = t.left(i); if (k < .05) return; const x = t.x[i], y = t.y[i], a = t.a[i], c = Math.cos(a), n = Math.sin(a), q = t.before(i); if (t.kind[i] > 3) { const h = t.kind[i] === 4 ? t.size[i] : 0, X = q < 0 ? x : t.x[q], Y = q < 0 ? y : t.y[q], m = Math.ceil(hyp(x - X, y - Y) / .11) || 1; for (let j = 1; j <= m; j++) for (const e of h ? [-h, h] : [0]) s.stamp(X + (x - X) * j / m - n * e, Y + (y - Y) * j / m + c * e, h ? .13 : .08, k); return; } const e = (t.side[i] ? .13 : -.13) * t.size[i], r = t.kind[i] === 0 ? .1 : .09 * t.size[i]; s.stamp(x - n * e, y + c * e, r, k); s.stamp(x - n * e - c * r * 1.3, y + c * e - n * r * 1.3, r, k * .9); }); },
    get grass() { return on && O.paths !== false ? 600 : 90; },
    save() { if (G?.started && on) pass(0); const d: any = t.save(), A: Record<string, string> = {}; for (const k in ages) { const L = G?.world.marks[k]; if (!L) continue; let out = '', some = false; for (let i = 0; i < L.length / 5; i++) { const on = lives[L[i * 5]]; if (on) some = true; out += on ? put((t.wear - (ages[k][i * 2] ?? t.wear)) * 10, 2) + put((ages[k][i * 2 + 1] ?? 1) * 90, 1) : '###'; } if (some) A[k] = out; } d.ages = A; return d; },
    load(d) { t.load(d); ages = {}; drawn = {}; if (d?.ages && typeof d.ages === 'object') for (const k in d.ages) { const s = d.ages[k]; if (typeof s !== 'string') continue; const L: number[] = []; for (let i = 0; i + 2 < s.length; i += 3) { const h = take(s, i, 2), v = take(s, i + 2, 1); L.push(h < 0 ? t.wear : t.wear - h / 10, v < 0 ? 1 : Math.min(1, v / 90)); } ages[k] = L; } sheet.cx = sheet.cy = 1e9; },
  };
  const dirty = (x: number, y: number, r: number) => { for (let Y = Math.floor((y - r) / 4); Y <= (y + r) / 4; Y++) for (let X = Math.floor((x - r) / 4); X <= (x + r) / 4; X++) { if (!sheet.has(X * TILE + 32, Y * TILE + 32, 32)) continue; const i = (Y & (sheet.tt - 1)) * sheet.tt + (X & (sheet.tt - 1)); sheet.due[i] = 1; } };
  /** gives itself to the engine, or takes itself away */
  const hook = () => { const W = G.world; G.ground = on ? self : null; W.prints = on ? prints : null; G.fx.keep = on ? keep : null; for (const k of W.markMeshes.keys()) W.markQ.add(k); };
  return self;
}
