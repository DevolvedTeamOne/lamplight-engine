// Music that follows the game. It watches what happens to the player and decides: silence, a calm piece, something is off, hunted, a fight, a big fight, and a real ending when it is over.
// The band is in player.ts, the notes in compose.ts, the tunes and styles are plain data. Everything can be changed from a game: see README.md.
import { hyp } from '../../src/util';
import type { Game, Module } from '../../src/api';
import { BINDS } from '../../src/binds';
import { Player } from './player';
import { Book, Radios, type Set0, type World } from './radio';
import { Room } from './room';
import { STATIONS } from './stations';
import { STYLES } from './styles';
import { THEMES } from './tunes';
import type { Finish, Heat, Sting, Station, Style, Theme } from './types';
export { STATIONS } from './stations'; export { STYLES } from './styles'; export { THEMES } from './tunes'; export type * from './types';

type Any = any;
/** What the music knows about the moment. The first part comes from the sound module's scene. */
export interface Moment { home: boolean; indoor: boolean; wild: number; night: number; rain: number; snow: number; storm: number; fog: number; level: number; district: string; type: string; hour: number; vehicle: any; aware: number; near: number; crowd: number; /** the side of whoever fights the player, for a theme of their own */ side: string; /** pid of somebody the player talks to */ who: string }
/** the sound module, or something like it */
export interface Desk { mix: Any; scene: Any; play(n: string, o?: Any): void }
export interface Options {
  sound: Desk; /** more styles, or others in place of the ones here */ styles?: Record<string, Style>; themes?: Record<string, Theme>;
  /** the name of the band, or a function that picks one for the place */ style?: string | ((m: Moment, g: Any) => string);
  /** a theme for a place, a person, a faction, a kind of weather. '' or nothing: the style's own */ theme?: (m: Moment, g: Any, heat: Heat) => string | undefined;
  /** another opinion on how hot it is, given the one of the engine */ heat?: (heat: Heat, m: Moment, g: Any) => Heat;
  /** events that play a short signal, over the ones in STINGS. null takes one away */ stings?: Record<string, Sting | ((e: Any, g: Any) => Sting | '' | undefined | null) | null>;
  /** seconds of silence between two calm pieces, from and to */ rest?: [number, number]; /** more words for layers with `only` */ tags?: (m: Moment, g: Any) => string[];
  /** what the radios play. An empty list: no radios */ stations?: Station[]; /** 0 to 1: how many of the radios on the map are on when nobody has touched them */ radios?: number; /** the band on the title screen */ title?: { style?: string; theme?: string } | null;
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a), clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), RARE = new Set(['gold', 'cursed', 'rare', 'epic', 'legendary', 'named', 'relic', 'unique']);

/** which events get a short signal. A game changes them with `stings` */
export const STINGS: Record<string, Sting | ((e: Any, g: Any) => Sting | '' | undefined | null)> = {
  levelUp: 'level', cardFound: (e) => (RARE.has(e.card?.rarity) ? 'rare' : 'find'), weaponFound: (e) => (RARE.has(e.w?.rarity) ? 'rare' : ''), gearFound: (e) => (RARE.has(e.gear?.rarity) ? 'rare' : ''), recipeLearned: 'find',
  namedNear: 'boss', kill: (e) => (e.d?.rank === 'named' ? 'done' : ''), companionJoined: 'done', companionDied: 'grief', placeClaimed: 'done', campClear: 'done', 'story.done': 'done', bodyFound: 'danger', alarm: 'danger',
  'director.event': (e) => (({ danger: 'danger', wonder: 'wonder', grief: 'grief', gift: 'find' }) as Any)[e.tone],
};

export interface Score extends Module {
  /** a band for good, '' goes back to what the game picks */ style(name: string): void; /** a theme for good, or for some seconds */ theme(name: string, secs?: number): void;
  sting(kind: Sting): void; /** at least this hot for some seconds */ push(heat: Heat, secs: number): void; /** silence for some seconds */ quiet(secs: number): void; /** end what plays */ finish(how: Finish): void;
  /** what is going on, for tools and tests */ readonly now: { heat: Heat; playing: boolean; style: string; theme: string; rest: number; silent: number; radio: string }; readonly player: Player | null; readonly radios: Radios | null; readonly room: Room | null;
}

export function music(o: Options): Score {
  const S = o.sound, styles = { ...STYLES, ...o.styles }, themes = { ...THEMES, ...o.themes }, stings = { ...STINGS, ...o.stings }, stations = o.stations || STATIONS, [r0, r1] = o.rest || [45, 110];
  let G: Any = null, P: Player | null = null, room: Room | null = null, radio: Radios | null = null, wired = new WeakSet<object>(), fixedStyle = '', fixedTheme = '', themeT = 0;
  const M: Moment = { home: false, indoor: false, wild: 0, night: 0, rain: 0, snow: 0, storm: 0, fog: 0, level: 0, district: '', type: '', hour: 12, vehicle: null, aware: 0, near: 99, crowd: 0, side: '', who: '' };
  /** what was heard for how long */ let heat: Heat = 0, hold = 0, lull = 0, rest = 9, silent = 0, look = 0, hot = 0, wins = 0, blows = 0, pushed: Heat = 0, pushT = 0, chase = 0, uneasy = 0, scene = false, was = '', theme = '', style = '', state: 'menu' | 'live' = 'live', stingT = 0, title = false;
  /** radios by place: which station, -1 off. Kept in the save */ let dial: Record<string, number> = {}, carOn = -1, lure = 0, lastTitle = '', sets: { id: string; x: number; y: number; k: string }[] = [], scan = '', scanT = 0;
  const L = S.scene;

  /** how hot is it? Counted from who is after the player */
  function measure(g: Any): Heat {
    const p = g.player, c = L.c, near = (q: Any, r: number) => hyp(q.x - p.x, q.y - p.y) < r; let fight = 0, seek = 0; M.side = '';
    for (const q of g.people || []) { if (q.dead || q.hp <= 0) continue; if (q.m === 'fight' && near(q, 40)) { fight++; M.side ||= q.side || ''; } else if ((q.m === 'search' || q.m === 'look' || q.m === 'bell') && near(q, 45)) seek++; }
    let h = 0; const foes = c.aware, boss = !!g.ui?.boss || (g.foes || []).some((d: Any) => d.rank === 'named' && !d.dead && d.aware > 0.5 && near(d, 26)); for (const a of g.animals || []) if (!a.dead && !a.ally && a.mad > 0 && a.tgt === p && near(a, 26)) seek += 2;
    if (foes + fight * 2 >= 12 || (boss && (blows > 0 || foes)) || fight >= 5) h = 4; else if (fight || (foes >= 3 && c.near < 15) || (blows > 0 && (foes || seek)) || chase >= 3) h = 3; else if ((foes && c.near < 24) || seek > 1 || chase >= 2) h = 2;
    else if (seek || foes || chase || (g.pulse?.tension ?? 0) > 0.42 || p.hp < (p.hpMax || 100) * 0.25 || (p.crouch && c.crowd && L.close < 16)) h = 1; if (pushT > 0) h = Math.max(h, pushed); return (o.heat ? o.heat(h as Heat, M, g) : h) as Heat;
  }
  function see(g: Any) {
    const c = L.c; M.home = c.home; M.indoor = c.indoor; M.wild = c.wild; M.night = c.night; M.rain = c.rain; M.snow = c.snow; M.storm = c.storm; M.fog = c.fog; M.level = c.level || 0; M.district = c.district; M.type = c.type; M.hour = c.hour; M.vehicle = c.vehicle; M.aware = c.aware; M.near = c.near; M.crowd = c.crowd; if (L.screen !== 'talk') M.who = '';
    const T = P!.comp.tags; T.clear(); T.add(M.night > 0.5 ? 'night' : 'day'); if (M.rain > 0.15) T.add('rain'); if (M.storm > 0.3) T.add('storm'); if (M.snow > 0.1) T.add('snow'); if (M.indoor || M.level < 0) T.add('inside'); if (M.vehicle && hyp(g.player.vx || 0, g.player.vy || 0) > 4) T.add('drive'); for (const t of o.tags?.(M, g) || []) T.add(t);
    room!.bright = P!.heat >= 2 ? 1 : 1 - 0.3 * clamp(M.night) - 0.25 * clamp(M.rain) - 0.35 * clamp(M.fog) - (M.level < 0 ? 0.2 : 0);
  }
  /** the band and the tune for this place. Theirs changes only between two pieces, or when a fight starts */
  function pick(g: Any, h: Heat) { const s = fixedStyle || (typeof o.style === 'function' ? o.style(M, g) : o.style) || 'dusk', S0 = styles[s] || STYLES.dusk, t = (themeT > 0 && fixedTheme) || o.theme?.(M, g, h) || (M.home ? 'home' : '') || S0.theme; style = styles[s] ? s : 'dusk'; theme = themes[t] ? t : S0.theme; return [S0, themes[theme] || THEMES.road] as const; }
  const start = (h: Heat, g: Any) => { const [s, t] = pick(g, h); P!.change(s, t); P!.play(h); was = theme; };
  function finish(how: Finish) { P!.finish(how); heat = 0; hot = wins = lull = uneasy = 0; rest = how === 'won' ? rnd(26, 50) : how === 'away' ? rnd(18, 34) : rnd(r0, r1); if (how !== 'rest') G?.bus.emit('music.end', { how }); }
  function sting(k: Sting) { if (!P || silent > 0 && k !== 'danger' || stingT > 0 || scene || G?.settings?.music === 0) return; stingT = k === 'find' ? 1.2 : 2.5; const [s, t] = P.on ? [P.style, P.theme] : pick(G, 0); if (!P.on) P.change(s, t); P.sting(k); if (!P.on) rest = Math.max(rest, 8); }

  /** every frame, from the sound module: also on the title screen and in menus */
  function write(dt: number, g: Any): string {
    const mix = S.mix as Any; if (!mix.ready) return ''; if (!P) { room = new Room(mix); P = new Player(mix, room.in, styles.dusk, themes.road); radio = stations.length ? new Radios(mix as World, new Book(stations, styles, themes)) : null; if (!stations.length) carOn = -1; }
    G = g; dt = Math.min(dt, 0.1); const off = g.settings?.music === 0, screen = (!g.started ? 'title' : L.screen) as string; room!.tick(dt); stingT -= dt; if (off) { if (P.on) P.stop(0.2); radio?.clear(); return ''; }
    if (screen === 'title') { if (!title) { title = true; P.stop(0.5); radio?.clear(); heat = 0; } if (o.title !== null && !P.on && (rest = Math.min(rest, 2) - dt) <= 0) { const [s] = pick(g, 0); P.comp.tags.clear(); style = o.title?.style || style; const s1 = styles[style] || s; theme = o.title?.theme || s1.theme; P.change(s1, themes[theme]); P.play(0, 0.1, 4); rest = 6; } P.tick(); room!.level = 1; room!.bright = 1; return 'title'; }
    if (title) { title = false; P.finish('rest'); rest = 14; }
    if (themeT > 0 && (themeT -= dt) <= 0) fixedTheme = ''; if ((look -= dt) <= 0) { look = 0.2; see(g); if (!screen) { air(g); if (P.idle) { const [s, t] = pick(g, 0); P.change(s, t); P.prepare(); } } }
    room!.level = (scene ? 0.7 : screen === 'talk' ? 0.6 : 1); if (radio) { radio.tick(g.t, P.heat >= 3 && P.on ? 0.4 : 1); } const playing = radio ? radio.loud() : 0;
    if (screen || scene || g.player?.down) { P.tick(); return name(); }

    // ---------- live
    silent -= dt; blows -= dt; pushT -= dt; const h = measure(g), hush = silent > 0; if (g.pulse || g.director) { if (g.director?.phase === 'breathe' && h === 0 && P.on && P.heat === 1) finish('away'); }
    if (hush) { if (P.on) P.stop(0.35); P.tick(); return ''; }
    if (h >= heat) { if (h > heat) { // hotter: a shadow has to last a moment, a fight does not
        lull += dt; if (h >= 3 || lull > (h === 2 ? 0.5 : 2.2)) { const from = heat; heat = h; lull = 0; hold = 0; if (h >= 3 && from < 3) { wins = 0; hot = 0; } if (!(playing > 0.5 && M.vehicle && h < 4)) { const [s, t] = pick(g, h); if (!P.on) { P.change(s, t); P.play(h); } else if (h >= 3 && from < 3 && theme !== was) { P.change(s, t); P.play(h); was = theme; } else P.play(h); was = theme; } } } else lull = 0; hold = 0; }
    else { lull = 0; hold += dt; const clear = heat >= 3 && wins > 0 && !L.c.aware && h < 2; if (heat >= 3 && h <= 1 ? hold > (clear ? 1.1 : 4) : hold > (heat === 4 ? 6 : 5)) { hold = 0; if (heat >= 3 && h <= 1) finish(wins > 0 ? 'won' : 'away'); else if (heat === 2 && h === 0) { if (hot > 7) finish('away'); else { finish('rest'); } } else { heat = h; if (P.on) { if (h === 0) finish('rest'); else P.play(h); } } } }
    if (heat >= 2) hot += dt; if (heat === 1 && P.on && (uneasy += dt) > 55) { P.finish('rest'); uneasy = -rnd(16, 34); } else if (heat === 1 && !P.on && (uneasy += dt) > 0) { start(1, g); uneasy = 0; } // it does not nag: a while of nothing is worse than any chord
    if (heat === 0) { if (P.on && !P.closing) { pick(g, 0); if (theme !== was) { P.finish('rest'); was = theme; rest = 5; } if (playing > 0.25) { P.finish('rest'); rest = 20; } } else if (P.on) { /* the last bars */ } else if (playing > 0.12) rest = Math.max(rest, 12); else if ((rest -= dt * (1 - 0.7 * L.hush)) <= 0) { start(0, g); rest = rnd(r0, r1); } }
    else if (heat >= 2 && !P.on && !(playing > 0.5 && M.vehicle && heat < 4)) start(heat, g);
    P.tick(); return name();
  }
  const name = () => (P?.on ? `${style}.${theme}.${P.heat}` : '');

  // ---------- radios in the world
  const key = (q: Any, lv: number) => `${Math.round(q.x * 4)}_${Math.round(q.y * 4)}_${lv}`, lucky = (id: string) => { let h = 7; for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0; return (Math.abs(h) % 997) / 997; };
  const dialOf = (id: string) => dial[id] ?? (lucky(id) < (o.radios ?? 0.3) ? Math.floor(lucky(id + 's') * stations.length) : -1);
  /** which sets are around */
  function air(g: Any) {
    if (!radio || !g.world?.props) return; const p = g.player, w = g.world, lv = w.cur || 0, now = `${w.version}|${Math.round(p.x / 6)}|${Math.round(p.y / 6)}|${lv}`; if (now !== scan || --scanT <= 0) { scan = now; scanT = 25; sets = []; for (const q of w.props) if ((q.k === 'radio' || q.k === 'jukebox') && Math.abs(q.x - p.x) < 46 && Math.abs(q.y - p.y) < 46) sets.push({ id: key(q, lv), x: q.x, y: q.y, k: q.k }); }
    const S1 = radio.sets; S1.clear(); for (const q of sets) { const st = dialOf(q.id); if (st >= 0 && (g.power !== false || q.k === 'radio' && dial[q.id] !== undefined)) S1.set(q.id, { x: q.x, y: q.y, st, r: q.k === 'jukebox' ? 44 : 30, vol: q.k === 'jukebox' ? 0.95 : 0.6, kind: q.k as Set0['kind'] }); }
    const v = p.vehicle; if (v?.closed && carOn >= 0) S1.set('car', { x: p.x, y: p.y, st: carOn, r: 30, vol: 0.62, near: true, kind: 'car' });
    if ((lure -= 0.2) <= 0) { lure = 4; for (const [id, s] of S1) if (dial[id] >= 0 && s.kind !== 'car') g.noise?.(s.x, s.y, s.kind === 'jukebox' ? 14 : 9, 'lure'); } // whoever turns one on calls for company
    const t = v?.closed && carOn >= 0 ? radio.title('car', g.t) : ''; if (t && t !== lastTitle) g.ui.toast?.(`${stations[carOn].name}: ${t}`); lastTitle = t;
  }
  const turn = (st: number) => (st + 2) % (stations.length + 1) - 1;

  function wire(g: Any) {
    const on = (e: string, f: (p: Any) => void) => g.bus.on(e, (p: Any) => { if (P) try { f(p || {}); } catch (x) { g.oops?.('music.' + e, x); } });
    for (const [e, s] of Object.entries(stings)) if (s) on(e, (p) => { const k = typeof s === 'function' ? s(p, g) : s; if (k) sting(k); });
    on('playerHurt', (e) => { if (e.from) blows = 6; }); on('hit', () => { blows = 6; }); on('kill', () => { if (heat >= 2) wins++; blows = Math.max(blows, 2.5); }); on('fighterDown', (e) => { if (e.by === 'player' || heat >= 3) wins++; }); on('animalDead', (e) => { if (e.mine && heat >= 2) wins++; });
    on('playerDown', () => { silent = 0; heat = 0; P!.finish('down'); hot = wins = 0; rest = 30; G?.bus.emit('music.end', { how: 'down' }); }); on('wake', () => { P!.stop(1); rest = 16; });
    // before the crowd arrives the music holds its breath
    on('hordeNear', () => { if (heat < 3 && silent <= 0) { silent = 3.4; heat = 0; pushed = 2; pushT = 24; } }); on('predator', () => { pushed = 2; pushT = Math.max(pushT, 9); });
    on('chase.start', () => { chase = 3; }); on('chase.spotted', () => { chase = 3; }); on('chase.search', () => { chase = 2; }); on('chase.end', () => { if (chase >= 3) wins++; chase = 0; }); on('law.chase', () => { chase = 3; }); on('law.search', () => { chase = Math.min(chase || 1, 1); }); on('law.lost', () => { chase = 0; }); on('law.arrest', () => { chase = 0; P!.finish('away'); });
    on('scene.start', () => { scene = true; if (P!.on) P!.finish('rest'); }); on('scene.end', () => { scene = false; rest = Math.max(rest, 6); }); on('caption', (e) => room!.speech((e.secs || 2) + 0.3)); on('scene.line', (e) => room!.speech(1.5 + (e.text?.length || 20) / 18)); on('said', () => room!.speech(2.4)); on('story.say', () => room!.speech(2.4)); on('story.line', (e) => { M.who = String(e.who || e.pid || M.who); });
    on('director.event', (e) => { if (e.tone === 'hush') { silent = Math.max(silent, 6); rest = Math.max(rest, 30); } });
    on('music', (e) => { if (e.sting) sting(e.sting); if (e.heat !== undefined) api.push(e.heat, e.secs ?? 10); if (e.quiet) api.quiet(e.quiet); if (e.theme !== undefined) api.theme(e.theme, e.secs); if (e.style !== undefined) api.style(e.style); if (e.finish) finish(e.finish); });
    const fresh = () => { heat = 0; hold = lull = hot = wins = uneasy = chase = pushT = silent = blows = 0; scene = false; scan = ''; P!.stop(0.6); rest = rnd(7, 12); }; on('newGame', fresh); on('loaded', fresh);
  }
  if (stations.length && !BINDS.some((b) => b.id === 'radio')) BINDS.push({ id: 'radio', name: 'Car radio', key: 'KeyN' });

  L.score.by = write;
  const api: Score = {
    id: 'music',
    init(g) { G = g; if (!wired.has(g.bus)) { wired.add(g.bus); wire(g); } },
    update(g) { const G1 = g as Any; if (radio && G1.player.vehicle?.closed && G1.input.hit('KeyN')) { carOn = turn(carOn); lastTitle = ''; S.play('radio.on'); if (carOn < 0) G1.ui.toast('Radio off'); } },
    interact(g) {
      const G1 = g as Any, p = G1.player; if (!radio || p.vehicle) return []; return sets.filter((q) => hyp(q.x - p.x, q.y - p.y) < 1.7).map((q) => { const st = dialOf(q.id), dead = q.k === 'jukebox' && G1.power === false; return { x: q.x, y: q.y, r: 1.5, label: st < 0 ? (q.k === 'jukebox' ? 'Play the jukebox' : 'Turn on the radio') : turn(st) < 0 ? (q.k === 'jukebox' ? 'Stop the jukebox' : 'Turn off the radio') : 'Next station', go: () => { if (dead) { G1.ui.toast('No power'); return; } dial[q.id] = turn(st); S.play('radio.on', { x: q.x, y: q.y }); if (dial[q.id] >= 0) G1.ui.toast(stations[dial[q.id]].name); lure = 0; look = 0; } }; });
    },
    save: () => ({ dial, car: carOn }), load(d) { dial = { ...(d?.dial || {}) }; carOn = Math.min(stations.length - 1, d?.car ?? -1); for (const k in dial) if (!(dial[k] < stations.length)) delete dial[k]; lastTitle = ''; },
    style(n) { fixedStyle = styles[n] ? n : ''; if (P?.on && !P.song) { const h = P.heat; const [s, t] = pick(G, h); if (s !== P.style || t !== P.theme) { P.stop(0.25); P.change(s, t); P.play(h, 0.25); was = theme; } } }, theme(n, secs = 1e9) { fixedTheme = themes[n] ? n : ''; themeT = fixedTheme ? secs : 0; },
    sting, push(h, secs) { pushed = h; pushT = secs; }, quiet(secs) { silent = Math.max(silent, secs); }, finish,
    get now() { return { heat, playing: !!P?.on, style, theme, rest, silent: Math.max(0, silent), radio: radio?.playing.join() || '' }; }, get player() { return P; }, get radios() { return radio; }, get room() { return room; },
  }; return api;
}
