// Starting up, the frame loop, saving and loading. A game calls boot() once from game/main.ts with its map and its modules.
import { look } from './style';
import { loadArt, prepareArt } from './tex'; import { Gfx } from './gfx'; import { Inp } from './input'; import { Game } from './game'; import { Ui } from './ui'; import { wire } from './screens'; import { compose } from './draw'; import { resetPopulation } from './actors'; import { lang, tr } from './lang'; import * as pix from './pix'; import { R } from './util';
import { applyOptions, startValues } from './options'; import type { Land, Module } from './api';
import { makeWeapon } from '../game/data'; import { SAVE_KEY, START, TITLE } from '../game/theme';

export interface Setup {
  land: Land;
  /** the map file the land was made from, if it came out of the map editor. `npm run editor` opens it */ doc?: unknown;
  /** every module, in the order they update, draw and save */ mods: Module[];
  /** the modules the engine talks to directly. All but sound may be left out. */
  sound: any; skills?: any; vehicles?: any; atmosphere?: any;
  /** a game without fighting: no health, level or weapon on the screen, no punches, and the menus leave them out too. The module of a game draws what counts instead, in hud() */ peaceful?: boolean;
  /** true while the browser keeps the sound asleep, for the hint on screen */ soundOff?: () => boolean;
  /** runs once for every game object, new or loaded, before anything else */ prepare?(g: Game): void;
  /** saves are kept under this name instead of SAVE_KEY from theme.ts, for a second game or an example built from the same theme. false keeps nothing */ saveKey?: string | false;
  /** Changes a save from an older version of this game, for example after the map grew. Return null if it cannot be used. Set `map` to the size it fits now. */ convert?(d: any): any;
  /** up to how many dots the interface has for each of its pixels, 1 when left out. With 3, a painting drawn at a third of its size shows all of itself: c.imageSmoothingEnabled = true; c.drawImage(painting, x, y, w, h) */ fine?: number;
  /** where the title screen looks, and the weather there */ backdrop?: { x: number; y: number; hour: number; rain?: number; fog?: number };
  /** the new screens in a look of your choice, from src/front: menus([neon]). Left out, a game keeps the screens and colours it had */ menus?: { load(): Promise<unknown>; wire(ui: Ui, g: Game, api: any): void };
  /** stops all sound while nobody can see the page, and lets it go on after that */ hush?(on: boolean): void;
  /** one line about a saved game for the lists, such as who plays it: left out, it is the day and the level */ saveLine?(d: any): string;
  /** runs once when the page is ready, on the title screen: api.newGame() skips it */ begin?(api: any): void;
}
/** Tools such as the editor get to change the setup before the game starts. They are filled by a file that is imported before the game's main.ts. */
export const before: ((s: Setup) => void)[] = [];

// ---------- storage: the browser's large store, with the small one as a fallback ----------
/** PAST are games that a new one took the place of, OVER is there from a last death until the next game is saved, SPARE is the save from some minutes ago, OLD the last one that opened or the game before this one, BAD one that did not open */ let NAME = SAVE_KEY, KEY = NAME + '.save', SPARE = NAME + '.spare', OLD = NAME + '.old', BAD = NAME + '.bad', SET = NAME + '.settings', PAST: string[] = [], TAB = NAME + '.tab', OVER = NAME + '.over'; const mem: Record<string, string> = {}; let db: IDBDatabase | null = null; /** the large store has opened in this page at least once */ let met = false, /** how often this page wrote or deleted something */ writes = 0;
const small = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k: string) { try { localStorage.removeItem(k); } catch { /* private window */ } } };
const wait = <T>(r: IDBRequest<T>) => new Promise<T | null>((ok) => { r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
/** a is newer than b, or the only one that can be read. By the clock on the wall, because a new game has played for less time than the one it takes the place of. Saves without that count by time played */ const newer = (a: string, b: string) => { const [p, q] = [parse(a), parse(b)]; return !q || !!p && ((p.at || 0) !== (q.at || 0) ? (p.at || 0) > (q.at || 0) : (p.t || 0) >= (q.t || 0)); };
/** not Math.random(): tests that fix that one would get another game out of it */ const someId = () => crypto.getRandomValues(new Uint32Array(2)).join('');
/** which tab the running game belongs to: the last one that opened or began it. Only that one saves */ const ME = someId();
/** A deletion in the large store is lost when the page closes a moment later, and the dead one would be back. So the small store, which is sure to finish, remembers it until it is done: a number, and the marks of what was stored there since. Anything else found there is a ghost */
const GONE = '.gone', gone: Record<string, string> = {}, done = (k: string, was: string) => { if (gone[k] === was) { delete gone[k]; small.del(k + GONE); } }; let deletions = 0;
/** in there as well: deleted by a page that never got to see the large store. What lies in it may be another game, one that nobody was shown */ const LATE = 'late';
const mark = (v: string) => { let h = 2166136261; for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619); return v.length + '.' + (h >>> 0); };
/** two games, not two saves of one */ const other = (a: string, b: string) => { const p = parse(a)?.run, q = parse(b)?.run; return !!p && !!q && p !== q; };
/** what a deletion that was remembered says about v, which is still there: 'keep' it, it was stored later, a 'ghost', or a 'stray': not wanted in this place, but no one decided to throw it away */
const judge = (was: string, v: string) => { const L = was.split(' '), i = L.lastIndexOf(LATE), m = mark(v); if (L.includes(m, i + 1)) return 'keep'; return i < 0 || L[0].includes('-') && !L.slice(0, i).includes(m) ? 'ghost' : 'stray'; };
const store = {
  /** games that turned up in the large store where another one belongs. start() finds them a place in PAST, then drop() clears the old one */ strays: [] as { s: string; drop(): void }[],
  /** the games that ended for good, by run, and by the mark of their save for old ones that have none. The small store knows them, so it holds even when the large one could not be asked */
  buried: () => (small.get(NAME + '.dead') || '').split(' ').filter(Boolean), bury(L: string[]) { small.set(NAME + '.dead', [...this.buried().filter((q) => !L.includes(q)), ...L].slice(-60).join(' ')); }, unbury(L: string[]) { const D = this.buried(), n = D.filter((q) => !L.includes(q)); if (n.length < D.length) small.set(NAME + '.dead', n.join(' ')); },
  dead(v: string) { const D = this.buried(); return !!D.length && (D.includes(parse(v)?.run) || D.includes(mark(v))); },
  get: (k: string) => mem[k] ?? null, /** nothing could be written: the storage is full, or the browser keeps nothing */ failed: false,
  /** last: the page is closing, and only the small store is sure to finish in time. During play it is left alone, because writing to it stops the game for a moment */
  set(k: string, v: string, last = false): Promise<boolean> {
    writes++; mem[k] = v; let kept = false; if (db) gone[k] ||= small.get(k + GONE) || ''; /* left by another tab: without the mark of this one, the next start would take it for the ghost. What only the small store gets needs none */ if (db && gone[k] && !small.set(k + GONE, (gone[k] += ' ' + mark(v)))) small.del(k + GONE); /* no room for the mark: better a ghost than this one taken for one */ const ghost = gone[k]; const big = new Promise<boolean>((ok) => { if (!db) ok(false); else try { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => { if (mem[k] === v) this.failed = false; if (ghost) done(k, ghost); ok(true); }; t.onabort = () => { const kept = mem[k] === v && small.set(k, v); if (mem[k] === v && !kept) this.failed = true; ok(kept); }; } catch { db = null; ok(false); } });
    if (!db || last || v.length < 2e5) { if ((kept = small.set(k, v))) { if (!db) this.failed = false; } else if (db) small.del(k); /* never leave an older copy behind, unless it is the only one */ else this.failed = true; } else small.del(k); return kept ? Promise.resolve(true) : big; // true once it is really kept
  },
  del(k: string) {
    writes++; delete mem[k]; small.del(k); if (!db && k !== OVER) { const was = small.get(k + GONE); if (k !== BAD && !was?.endsWith(LATE)) small.set(k + GONE, was ? was + ' ' + LATE : LATE); return; }
    const ghost = ME + '-' + ++deletions; if (k !== BAD && small.set(k + GONE, ghost) && db) gone[k] = ghost; // nobody looks at that one at the start
    if (!db) return;
    try { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => done(k, ghost); } catch { /* the next start does it */ }
  },
  /** Back at the title: another tab may have played on, so what lies in the stores now takes the place of what this page remembers. It only looks: the other one may be in the middle of a change. False if the large store has not been open yet, then open() has to do it */
  async look(): Promise<boolean> {
    if (!db) return false; const all = [KEY, SPARE, OLD, SET, OVER, ...PAST], n = writes; try {
      const t = db.transaction('kv').objectStore('kv'), L = (await Promise.all(all.map((k) => wait(t.get(k))))) as (string | null)[]; if (n !== writes) return true; // the player was quicker, and began something here
      all.forEach((k, i) => { const v = L[i], was = small.get(k + GONE), now = small.get(k) /* where it has one, that is the last */ || (v && !(k !== SET && k !== OVER && this.dead(v)) && (!was || judge(was, v) === 'keep') ? v : null); if (this.failed && mem[k] && !(now && newer(now, mem[k]))) return; /* no room was left for it, so this page has the only copy */ if (now) mem[k] = now; else delete mem[k]; });
    } catch { /* it shut: what is remembered stays */ } return true;
  },
  /** at the start, and again at the title for as long as the large store did not open in time */ async open() {
    const all = [KEY, SPARE, OLD, SET, OVER, ...PAST]; for (const k of all) { const v = small.get(k); if (!met && !this.failed) { if (v) mem[k] = v; else delete mem[k]; } else if (v && (!mem[k] || k === SET || PAST.includes(k) || newer(v, mem[k]))) mem[k] = v; }
    try {
      if (!db) { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); db = await Promise.race([wait(r), new Promise<null>((ok) => setTimeout(() => ok(null), 2500))]); }
      if (db) met = true; if (db) for (const k of all) {
        const v = (await wait(db.transaction('kv').objectStore('kv').get(k))) as string | null, was = gone[k] ? null : small.get(k + GONE); // one of this page is still on its way, and comes before this look
        const game = k !== SET && k !== OVER, clear = () => { const s = mem[k]; if (s) { if (was) gone[k] = was; this.set(k, s); } else this.del(k); };
        if (v && game && v !== mem[k] && this.dead(v)) { clear(); continue; }
        if (was) { const fate = v ? judge(was, v) : 'keep'; if (fate === 'ghost') { clear(); continue; } if (fate === 'stray') { this.strays.push({ s: v!, drop: clear }); continue; } small.del(k + GONE); }
        if (v && game && mem[k] && other(v, mem[k])) { const s = mem[k], late = newer(v, s); if (late) mem[k] = v; this.strays.push({ s: late ? s : v, drop: clear }); continue; }
        if (v && (!mem[k] || k !== SET && newer(v, mem[k]))) mem[k] = v; // settings have no time on them: the small store has the last ones, unless it had no room
      }
    } catch { db = null; }
    if (!db) { this.failed = !small.set(NAME + '.try', '1'); small.del(NAME + '.try'); }
    try { navigator.storage?.persist?.().catch(() => {}); } catch { /* not offered */ }
  },
};
const parse = (s: string | null) => { try { return JSON.parse(s || 'null'); } catch { return null; } };
/** seconds of play between two spares */ const SPARE_SECS = 600;
const copy = (v: any) => JSON.parse(JSON.stringify(v));

/** the player's comfort settings, over the light of one frame */
function calm(s: any, o: any) { const f = [0, .3, 1][o.flash ?? 2] ?? 1; s.flash *= f; if (o.mark) s.sat *= .35; return s; }

async function start(setup: Setup) {
  NAME = setup.saveKey === false ? SAVE_KEY + '.none' : setup.saveKey || SAVE_KEY; /* a name of its own, or its New game would throw away the save of the real one */ KEY = NAME + '.save'; SPARE = NAME + '.spare'; OLD = NAME + '.old'; BAD = NAME + '.bad'; SET = NAME + '.settings'; TAB = NAME + '.tab'; OVER = NAME + '.over'; PAST = [1, 2, 3, 4, 5, 6].map((n) => NAME + '.past' + n);
  const canvas = document.getElementById('c') as HTMLCanvasElement, w = window as any, { land, mods, sound, atmosphere: atmos } = setup;
  await Promise.all([pix.load(), setup.menus?.load(), store.open(), prepareArt()]); // the art comes before the renderer, whose shaders use its sizes
  const over = document.createElement('canvas'), gfx = new Gfx(canvas, over), /** what the interface is drawn with, in its own pixels however fine it is */ pen = () => { const c = over.getContext('2d')!; c.setTransform(gfx.UD, 0, 0, gfx.UD, 0, 0); c.imageSmoothingEnabled = false; return c; }, inp = new Inp(canvas), ui = new Ui(); gfx.uiFine = setup.fine || 1; loadArt((n, d) => gfx.setTexture(n, d));
  if (setup.soundOff) ui.soundOff = setup.soundOff;
  let g!: Game, first = true, closing = false, /** game time when the spare was made */ spareT = 0, /** the same for all saves of one game */ run = '', told = -1e9, /** another tab has taken the game over */ away = false; const blank: Record<string, any> = {}; for (const m of mods) if (m.save) blank[m.id] = copy(m.save()); // how each module looks before anything happened, for New game

  const settings = startValues(parse(store.get(SET)));
  const claim = () => { away = false; small.set(TAB, ME); }, mine = () => { const t = small.get(TAB); if (!t || t === ME) return true; aside(); return false; };
  /** two tabs with one game would take turns in throwing away what the other one did */
  const aside = () => { if (away || !g?.started) return; away = true; g.unsaved = false; ui.stack = []; const u = ui as any; if (u.away) u.away(() => location.reload()); else { note(tr('This game goes on in another tab, and only that one is saved. Close it, then open this page again.')); ui.pause?.(); } };
  const full = () => { if (store.failed && g.started && performance.now() - told > 3e5) { told = performance.now(); ui.toast('This browser has no room to keep your game. Copy it to a file: go to the title, then Saved game', 'warn'); } };
  /** keeps a game that another one takes the place of. When there are too many, the one that was played least goes */
  const shelve = (s: string | null, /** leaves the list anyway, so its place is free */ but?: string) => {
    const d = fit(parse(s)); if (!s || !d) return Promise.resolve(true); const L = PAST.map((k) => store.get(k)).filter((q): q is string => !!q && !!fit(parse(q)) && !(d.run && parse(q).run === d.run) && q !== s); L.unshift(s); if (but && L.length > PAST.length) { const i = L.indexOf(but); if (i > 0) L.splice(i, 1); }
    while (L.length > PAST.length) { const t = L.map((q, i) => (i ? parse(q).t || 0 : 1e12)); L.splice(t.indexOf(Math.min(...t)), 1); } PAST.forEach((k, i) => { if (!L[i] && store.get(k)) store.del(k); }); /* the last place first: the page may close in the middle of it, and then a game is there twice rather than not at all */ return Promise.all(PAST.map((k, i) => ({ k, s: L[i] })).reverse().map(({ k, s }) => !s || store.get(k) === s || store.set(k, s))).then((ok) => ok.every(Boolean));
  };
  /** games that turned up late, when a page before this one could not read them: they wait in the list like any other, unless they ended for good or a newer save of them is there */
  const settle = (first = false) => {
    const now = store.get(KEY), d0 = fit(parse(now)); if (first && now && d0) { for (const k of [SPARE, OLD]) { const s = store.get(k); if (s && other(s, now)) store.strays.push({ s, drop() { /* it may lie there as well */ } }); } /* the page closed while a new game took their place */ for (const k of PAST) { const s = store.get(k); if (s && d0.run && parse(s)?.run === d0.run && newer(now, s)) store.del(k); } /* or while this one was taken out of the list */ }
    for (const { s, drop } of store.strays.splice(0).sort((a, b) => (newer(a.s, b.s) ? -1 : 1))) { const d = fit(parse(s)); if (!d) continue; if (store.dead(s) || [KEY, ...PAST].some((k) => { const q = store.get(k); return !!q && (q === s || !!d.run && parse(q)?.run === d.run && newer(q, s)); })) drop(); else shelve(s).then((ok) => { if (ok) drop(); }); }
  };
  /** the newest one that can be read */ const best = () => [KEY, SPARE, OLD].filter(read).map((k) => store.get(k)!)[0] || null;
  const make = () => {
    g?.world.free(); g = new Game(gfx, land, inp, ui, sound, mods); g.settings = settings as any; g.peaceful = !!setup.peaceful; g.skills = setup.skills || null; g.veh = setup.vehicles || null; if (atmos) { g.atmos = g.fx.atmos = atmos; atmos.g = g; }
    ui.g = g; ui.cards = []; ui.toasts = []; ui.goalS = ''; ui.goalAt = null; ui.boss = null; resetPopulation(); wire(ui, g, api); setup.menus?.wire(ui, g, api);
    g.bus.on('save', () => { if (setup.saveKey === false || away || !mine()) return; const s = JSON.stringify({ ...g.serialize(), map: land.N, game: NAME, run, at: Date.now() }), was = store.get(KEY); if (was && !closing && Math.abs(g.t - spareT) > SPARE_SECS) { spareT = g.t; store.set(SPARE, was); } store.set(KEY, s, closing); if (store.get(OVER)) store.del(OVER); setTimeout(full, 400); }); g.bus.on('settings', () => api.settings()); g.wireBus(); g.bus.on('caption', (e) => ui.caption(e.who, e.text, e.secs));
    applyOptions(g); w.g = g; setup.prepare?.(g);
  };
  /** build everything around the player, then start the modules */
  const ready = (fade: number, event: string) => {
    g.world.focus(g.player.x, g.player.y, true); while (g.world.queue.length) g.world.pump(1); for (const m of mods) try { m.init?.(g as any); } catch (e) { g.oops(m.id + '.init', e); }
    first = false; g.started = true; ui.stack = []; ui.screen = null; ui.fadeV = 1; ui.fade(0, fade); inp.eat(); g.bus.emit(event);
  };
  /** a save, or null if it is not one or belongs to another map */ const fit = (d: any) => { if (!d?.p || !d.mods || d.game && d.game !== NAME) return null; try { d = setup.convert ? setup.convert(d) : d; } catch (e) { console.error(e); return null; } return d && d.map === land.N ? d : null; };
  const seen: Record<string, { s: string | null; d: any }> = {}, read = (k: string) => { const s = store.get(k); if (seen[k]?.s !== s || !seen[k]) seen[k] = { s, d: fit(parse(s)) }; return seen[k].d; };
  const open = (d: any, strict = true) => { run = d.run || someId(); try { make(); for (const m of mods) if (m.load && blank[m.id] !== undefined && !d.mods[m.id]) m.load(copy(blank[m.id])); g.restore(copy(d), strict); Object.assign(g.settings, parse(store.get(SET))); ready(1, 'loaded'); claim(); return true; } catch (e) { console.warn('save', e); return false; } };
  const api = {
    newGame() {
      const old = [KEY, SPARE, OLD], safe = shelve(best()); old.forEach((k) => delete mem[k]); /* what is stored goes once the old game is safe in its new place, and stays if there is no room for that */ safe.then((ok) => { if (ok) for (const k of old) if (mem[k] === undefined) store.del(k); }); run = someId(); claim(); spareT = 0;
      make(); if (!first) for (const m of mods) if (m.load && blank[m.id] !== undefined) try { m.load(copy(blank[m.id])); } catch (e) { g.oops(m.id + '.reset', e); }
      const p = g.player; START.weapons.forEach((o, i) => { const made = makeWeapon(R, o); if (!o.pre) Object.assign(made, { pre: undefined, suf: undefined, rarity: 'steel' }); if (i < 2) p.weps[i] = made; else p.bag.push(made); }); g.day = 0; g.hour = START.hour; ready(1.6, 'newGame'); setTimeout(full, 9000);
    },
    /** Opens the save. If it is damaged, the one before it. If both fail, the newest without the part that is broken. */
    load() {
      if (g.started && g.unsaved) g.save(); const now = read(KEY); if (now && open(now)) { spareT = g.t; store.set(OLD, store.get(KEY)!); store.del(SPARE); /* what just opened is newer */ return true; } if (store.get(KEY)) store.set(BAD, store.get(KEY)!);
      for (const k of [SPARE, OLD]) { const d = read(k); if (d && open(d)) { spareT = g.t; store.set(KEY, store.get(k)!); ui.toast('The newest save was damaged. This is the one before it'); return true; } }
      if (now && open(now, false)) return true; if (!store.get(OVER) && api.past()[0]?.go()) return true; /* a new game that never came to a save */ title(); return false;
    },
    older() { return api.hasSave() && store.get(OLD) !== store.get(KEY) ? read(OLD) : null; }, /** and the one from before stands in its place */ loadOlder() { const d = read(OLD), was = store.get(KEY), s = store.get(OLD)!; if (d && open(d)) { store.set(KEY, s); if (was && read(KEY)) store.set(OLD, was); store.del(SPARE); spareT = g.t; return true; } title(); return false; },
    /** games that a new one took the place of, the last one first */ past(): { d: any; go(): boolean }[] { return PAST.map((k) => ({ d: read(k), s: store.get(k)! })).filter((q) => q.d).map(({ d, s }) => ({ d, go() { const was = best(); if (!open(d)) { title(); return false; } if (was) shelve(was, s); for (const k of [SPARE, OLD, OVER]) store.del(k); /* out of the list once it is safe in its new place, unless a new game sent it back there meanwhile */ store.set(KEY, s).then((ok) => { const n = store.get(KEY); if (ok && n && (n === s || !!d.run && parse(n)?.run === d.run)) PAST.forEach((k) => { if (store.get(k) === s) store.del(k); }); }); spareT = g.t; return true; } })); },
    line(d: any): string { try { const s = setup.saveLine?.(d); if (s) return s; } catch { /* an old one without it */ } return 'Day ' + (d.day + 1) + ', level ' + d.p.level; },
    toFile() { const s = [KEY, SPARE, OLD, ...(store.get(OVER) ? [] : PAST)].filter(read).map(store.get)[0]; if (!s) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'application/json' })); a.download = NAME + '-day-' + (parse(s).day + 1) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); },
    /** asks for a file and opens it. Gives back what went wrong, or nothing */ fromFile() { return new Promise<string>((done) => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json'; f.addEventListener('cancel', () => done('Nothing was changed')); f.addEventListener('change', async () => done(api.take(await f.files![0].text()))); f.click(); }); },
    take(s: string) { const d = fit(parse(s)); if (!d) return 'This is not a saved game that fits here'; const was = best(); if (!open(d)) { title(); return 'That save would not open'; } if (was && parse(was).run !== d.run) shelve(was); else if (was) store.set(OLD, was); store.del(SPARE); store.del(OVER); spareT = g.t; store.unbury([d.run, mark(s)]); /* a copy in a file is the player's to open */ store.set(KEY, s); return ''; },
    /** a save only fits a map of the same size. After a last death there is none, or the game before it would look like the dead one come back: that one waits in past() */ hasSave() { return read(KEY) || read(SPARE) || read(OLD) || !store.get(OVER) && api.past()[0]?.d || null; },
    quit() { if (g.started && g.unsaved) g.save(); title(); }, /** the game that is played now is over for good. Those before it stay in past() */ erase() { g.unsaved = false; const last = store.get(KEY); store.bury([run, ...(last ? [mark(last)] : [])]); for (const k of [KEY, SPARE, OLD, BAD, ...PAST.filter((q) => parse(store.get(q))?.run === run)]) store.del(k); store.set(OVER, '1'); }, settings() { store.set(SET, JSON.stringify(g.settings)); },
  };
  const title = () => {
    make(); const b = setup.backdrop || { ...land.start, hour: 18.2 }; g.hour = b.hour; g.weather.rain = b.rain || 0; g.weather.wet = b.rain ? 0.9 : 0.2; if (b.fog !== undefined) g.weather.fog = b.fog;
    g.flags.freezeClock = g.flags.noFoes = true; g.player.x = b.x; g.player.y = b.y; g.world.focus(b.x, b.y, true); g.player.vehicle = {}; g.player.hideIn = true; while (g.world.queue.length) g.world.pump(4); ui.title();
  };
  settle(true); title();

  let last = performance.now(), frames = 0, broken = 0;
  const frame = (now: number, force = 0) => {
    const dt = force || Math.max(0, Math.min(0.05, (now - last) / 1000)); if (!force) atmos?.tick(now - last); last = now; gfx.resize(); gfx.sizeUi(!ui.screen || !!ui.screen.big); if (inp.scale !== gfx.US) { inp.mx *= inp.scale / gfx.US; inp.my *= inp.scale / gfx.US; inp.scale = gfx.US; } inp.mode = (ui.screen && !ui.screen.live) || !g.started ? 'menu' : g.player.vehicle ? 'drive' : 'walk'; inp.poll(dt);
    const live = !ui.screen || !!ui.screen.live; g.paused = !live || !g.started;
    try {
      if (g.started && live) { const d = dt * (settings.pace || 1); g.update(d); atmos?.weather(g, d); if (g.player.down && g.downT > 2.6 && !ui.screen) ui.downScreen(); }
      else if (!g.started) { g.t += dt; g.dt = dt; g.sense(dt); g.fx.update(dt, 1); g.fx.lights = []; } else { g.fx.lights = []; g.dt = 0; }
      ui.update(dt);
    } catch (e) { g.oops('loop', e); if (++broken > 200) throw e; }
    g.world.pump(g.world.queue.length > 6 ? 2 : 1, g.player?.vehicle?.fly ? 2 : undefined); try { sound.update(dt, g); } catch (e) { g.oops('sound', e); }
    const hidden = ui.screen && !ui.screen.live && ui.screen.opaque; if (w.nodraw) { compose(g, live); if (ui.screen && look.now) ui.draw(pen(), gfx.UW, gfx.UH, ui.t); /* the new menus know where things are from drawing them */ } else { const s = hidden ? null : compose(g, live); ui.draw(pen(), gfx.UW, gfx.UH, ui.t); if (s) gfx.render(calm(s, settings)); else gfx.present(1); } frames++;
  };
  const loop = (now: number) => { if (!w.manual && !lost) frame(now); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  const keep = () => { if (g.started && !g.player.down) { closing = true; g.save(); closing = false; } }; addEventListener('pagehide', keep);
  // out of sight the picture stands still, so the sound does as well, and the game waits where it was left
  const rest = () => { if (w.manual && !w.resting || !g.started) return; if (!ui.screen && !g.cut) ui.pause(); }, hush = () => setup.hush?.(document.hidden);
  const back = () => { if (!g.started) { store.look().then((ok) => { if (!ok) store.open().then(() => settle()); }); } else mine(); };
  document.addEventListener('visibilitychange', () => { hush(); if (document.hidden) { keep(); rest(); } else back(); }); addEventListener('blur', rest); addEventListener('focus', back); addEventListener('storage', (e) => { if (e.key === TAB) back(); });
  addEventListener('gamepaddisconnected', () => { if (!inp.pad) return; inp.pad = false; if (!g.started) return; rest(); ui.toast('The controller is gone. Plug it in again, or go on with the keys'); });
  // The graphics card can drop everything it holds: a driver update, a crash of another program, a laptop that wakes up. The game is saved, and starts again as soon as the card is back.
  let lost = false; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (lost) return; lost = true; keep(); note([tr('The graphics card stopped for a moment.'), g.started && tr('Your game is saved.'), tr('Starting again...')].filter(Boolean).join(' ')); }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  const splash = document.getElementById('s'); if (splash) { setTimeout(() => { splash.style.opacity = '0'; }, 250); setTimeout(() => splash.remove(), 900); }
  // For tests and the console: set manual = true, then step(frames, seconds) runs the game by hand. nodraw = true skips the picture and is much faster.
  Object.assign(w, { api, ui, inp, gfx, land, lang, makeWeapon, rng: R, step(n: number, dt = 1 / 60) { for (let i = 0; i < n; i++) frame(performance.now(), dt); return frames; }, ready: true }); setup.begin?.(api);
}
const note = (s: string) => { const d = document.createElement('div'); d.className = 'err'; d.textContent = s; document.body.appendChild(d); };
export function boot(setup: Setup) {
  for (const f of before) f(setup);
  start(setup).catch((e) => { console.error(e); (window as any).err = String(e?.stack || e); note(TITLE.join(' ') + ' could not start: ' + (e?.message || e)); });
}
