// Named people with a life of their own: they see what you do, tell each other, make up their minds, travel with you, and die for good.
// The rules are in core.ts. This file puts the people in the world, notices what happens and draws their screens.
import { hyp } from '../../src/util';
import type { Game, Look, Module, Person } from '../../src/api';
import * as pix from '../../src/pix';
import { portrait } from '../../src/rig';
import { menu, Row } from '../../src/menu';
import { makeWeapon, wName, ITEM } from '../../game/data';
import { statText } from '../../game/stats';
import { Deed, Fact, MEMORIAL, People, PersonDef } from './core';
export * from './core';

export interface Resident extends PersonDef {
  look: Look; x: number; y: number; /** the level they live on, 0 if left out */ lv?: number; a?: number; hp?: number;
  /** the weapon they start with, from BASES in game/data.ts */ weapon?: string;
  /** how hard they hit, 1 is as hard as the player's bare weapon */ power?: number;
  /** cannot be killed. The player can still lose them */ immortal?: boolean;
  /** what they say in passing. By stance, or one list for all */ lines?: string[] | Partial<Record<ReturnType<People['stance']>, string[]>>;
}
export interface Options {
  people: Resident[]; deeds?: Record<string, Deed>;
  /** how many may travel with the player, 2 by default */ party?: number;
  /** items that make a gift, and how much trust one brings */ gifts?: Record<string, number>;
  /** A dialogue system goes first. Return true when it took over; it can open the person's screen with open(). */ talk?(g: Game, pid: string): boolean;
  /** what somebody says in passing, when that comes from elsewhere. null: their own lines */ line?(g: Game, pid: string): string | null;
  /** where somebody who lives in the world is now, for daily routines. null: out of sight. Left out: at their own spot */ place?(g: Game, pid: string): { x: number; y: number; lv?: number; a?: number; mode?: Person['mode'] } | null;
  /** more rows for somebody's screen, such as "Trade" */ rows?(g: Game, pid: string): Row[];
  /** a marker from MARKERS in theme.ts over people you have not met */ mark?: string;
}
const NEAR = 80, FAR = 110, SEES = 25;
/** asked for while drawing, since the colours change with the look */ const FEEL = (): Record<string, [string, string]> => ({ hates: ['Hates you', pix.BAD], cold: ['Wary of you', '#d8a070'], neutral: ['No opinion yet', pix.DIM], warm: ['Likes you', '#a8c890'], close: ['Would follow you anywhere', pix.GOOD] });

export function companions(opts: Options) {
  const defs = new Map(opts.people.map((d) => [d.id, d])), people = new People(opts.people, opts.deeds), gifts = opts.gifts || {}; people.party = opts.party ?? 2;
  let G!: Game, slow = 0, said: Record<string, number> = {}, struck: Record<string, number> = {}, spare: { q: any; t: number; saw: string[] }[] = [], faces = new Map<string, HTMLCanvasElement>();
  const st = (pid: string) => people.S.people[pid], /** on any level */ body = (pid: string): any => G.person(pid) || null, /** on the map, whatever the level */ flat = (a: any, b: any) => hyp(a.x - b.x, a.y - b.y), /** endless from one level to another */ dist = (a: any, b: any) => (a.lv || 0) === (b.lv || 0) ? flat(a, b) : Infinity, at = <T>(l: T[], n: number) => l[((n % l.length) + l.length) % l.length];

  // ---------- who sees it ----------
  /** The named people who can see a spot right now. */
  function witnesses(x: number, y: number): string[] { return opts.people.filter((d) => { const o = body(d.id); if (!o || o.dead || o.numb || (o.lv || 0) !== G.world.level) return false; const q = hyp(o.x - x, o.y - y); return q < 3 || (q < SEES && G.world.ray(o.x, o.y, x, y)); }).map((d) => d.id); }
  /** Something the player did. Everybody who sees it remembers it, and it moves their trust. seenBy replaces the people close by. */
  function deed(what: string, o: { about?: string; where?: string; cause?: string; weight?: number; x?: number; y?: number; seenBy?: string[] } = {}): Fact | null {
    const saw = o.seenBy || witnesses(o.x ?? G.player.x, o.y ?? G.player.y); if (o.about && defs.has(o.about) && !saw.includes(o.about) && people.alive(o.about)) saw.push(o.about);
    const was = new Map(saw.map((p) => [p, people.opinion(p).n])), f = people.happened({ what, about: o.about, where: o.where, cause: o.cause, weight: o.weight }, saw); if (!f) return null;
    for (const p of saw) if (people.alive(p)) people.trust.add(p, (people.opinion(p).n - was.get(p)!) * 0.3); refresh(); G.bus.emit('deed', { fact: f, saw }); for (const p of people.with()) if (people.stance(p) === 'hates') part(p, 'hates'); return f;
  }
  const label = (q: any) => (defs.has(q.pid) ? q.pid : q.name || (q.camp?.name ? 'somebody of ' + q.camp.name : 'a stranger'));
  const refresh = () => { (G as any).statC = {}; };

  // ---------- bodies ----------
  function spot(d: Resident): { x: number; y: number; lv?: number; a?: number; mode: Person['mode'] } | null {
    const s = st(d.id); if (s.at === 'dead' || s.at === 'gone') return null; if (s.at === 'with') return { x: G.player.x - Math.cos(G.player.a) * 1.6, y: G.player.y - Math.sin(G.player.a) * 1.6, lv: G.world.level, mode: 'follow' }; if (s.at === 'wait') return { x: s.x!, y: s.y!, lv: s.lv, mode: 'wait' };
    if (s.at === 'home') { const h = (G as any).home(), n = people.at('home').indexOf(d.id), q = G.world.at(h.lv || 0, () => (G.world as any).slide(h.x + Math.cos(n * 2.4) * 2.4, h.y + Math.sin(n * 2.4) * 2.4, 0.3)); return { x: q.x, y: q.y, lv: h.lv, mode: 'stand' }; }
    if (opts.place) { const q = opts.place(G, d.id); return q && { mode: 'stand', ...q }; } return { x: d.x, y: d.y, lv: d.lv, a: d.a, mode: 'stand' };
  }
  function put(d: Resident) {
    const s = st(d.id), q = spot(d); if (!q) return; const max = d.hp || 90; if (s.weapon === undefined) s.weapon = d.weapon ? { ...makeWeapon((window as any).rng, { base: d.weapon }), pre: undefined, suf: undefined, rarity: 'steel' } : null;
    G.spawnPerson({ pid: d.id, name: d.name, look: d.look, x: q.x, y: q.y, lv: q.lv || 0, a: q.a ?? 0, mode: q.mode, weapon: s.weapon, hp: Math.min(max, s.hp ?? max), hpMax: max, power: d.power ?? 0.8, immortal: !!d.immortal, side: 'player' } as any);
  }
  /** Puts people out when the player comes close and takes them away again. The state decides, bodies only show it. */
  function sync() {
    for (const d of opts.people) {
      const o = body(d.id), q = spot(d); if (!q) { if (o && !o.dead) G.removePerson(d.id); continue; } const far = hyp(q.x - G.player.x, q.y - G.player.y), s = st(d.id);
      if (!o) { if (far < NEAR || s.at === 'with') put(d); } else if (s.at !== 'with' && flat(o, G.player) > FAR && far > FAR) { keep(d.id, o); G.removePerson(d.id); } else if ((o.mode === 'follow') !== (s.at === 'with') && o.mode !== 'flee') { o.mode = q.mode; if (s.at === 'home' || s.at === 'world') Object.assign(o, { mode: 'walk', tx: q.x, ty: q.y, tl: q.lv || 0 }); }
      if (opts.mark) { if (!s.met && people.alive(d.id)) G.marks[d.id] = opts.mark; else if (G.marks[d.id] === opts.mark) delete G.marks[d.id]; }
    }
  }
  const keep = (pid: string, o: any) => { const s = st(pid); s.hp = Math.round(o.hp); s.weapon = o.weapon || null; if (s.at === 'wait') { s.x = o.x; s.y = o.y; s.lv = o.lv || 0; } };

  // ---------- what they do ----------
  function say(pid: string, text?: string) {
    const o = body(pid), d = defs.get(pid)!; if (!o) return; if (!text) text = opts.line?.(G, pid) || undefined; if (!text) { const l = Array.isArray(d.lines) ? d.lines : d.lines?.[people.stance(pid)] || d.lines?.neutral; if (!l?.length) return; said[pid] = (said[pid] ?? -1) + 1; text = at(l, said[pid]); }
    o.say = { text, t: 4 }; G.bus.emit('said', { pid, text });
  }
  function join(pid: string): boolean { const why = people.refuses(pid); if (why) { G.ui.toast(why, 'people'); return false; } people.join(pid); refresh(); sync(); G.ui.toast(defs.get(pid)!.name + ' is with you', 'people'); G.sound.play('goal.new'); G.bus.emit('companionJoined', { pid }); return true; }
  function send(pid: string, to: 'with' | 'wait' | 'home' | 'world') { const o = body(pid); people.send(pid, to, o?.x ?? G.player.x, o?.y ?? G.player.y); st(pid).lv = o ? o.lv || 0 : G.world.level; if (o?.mode === 'wait' && to !== 'wait') o.mode = to === 'with' ? 'stand' : 'follow'; /* so that sync() gets them moving */ refresh(); sync(); G.bus.emit('companionSent', { pid, to }); }
  /** They walk out on you. */
  function part(pid: string, why: string) { people.send(pid, 'world'); refresh(); sync(); G.ui.toast(defs.get(pid)!.name + ' has left you', 'people'); G.bus.emit('companionLeft', { pid, why }); }
  function give(pid: string, item: string) {
    const s = st(pid); if (G.has(item) < 1) return; if (s.given?.day !== G.day) s.given = { day: G.day, items: [] }; s.given.items.push(item); G.give(item, -1); people.trust.add(pid, gifts[item]); deed('gift', { about: pid }); say(pid, 'Thank you. I mean that.');
  }
  function patch(pid: string) { const o = body(pid); if (!o || G.has('bandage') < 1) return; G.give('bandage', -1); o.hp = Math.min(o.hpMax, o.hp + 55); G.sound.play('heal'); deed('healed', { about: pid }); }
  function swap(pid: string) { const p = G.player, o = body(pid), w = p.weapon, old = o?.weapon; if (!o || !w) return; G.bus.emit('weaponGiven', { w, pid }); o.weapon = st(pid).weapon = w; if (old) (G as any).equipNew(old); say(pid, 'This will do nicely.'); }
  function meet(pid: string) { const s = st(pid); if (s.met) return; s.met = true; delete G.marks[pid]; people.trust.add(pid, 2); G.bus.emit('personMet', { pid }); }

  // ---------- screens ----------
  function rows(pid: string): Row[] {
    const d = defs.get(pid)!, s = st(pid), o = body(pid), here = !!o && dist(o, G.player) < 6, R: Row[] = []; if (!people.alive(pid)) return R; const close = () => G.ui.close(); if (here && opts.rows) R.push(...opts.rows(G, pid));
    if (s.at === 'with') R.push({ label: 'Wait here', note: 'They hold this spot until you come back', off: here ? undefined : 'Too far away', go: () => { send(pid, 'wait'); close(); } });
    if (s.at === 'wait') R.push({ label: 'Come along', off: here ? undefined : 'Too far away', go: () => { send(pid, 'with'); close(); } });
    if (s.at === 'world' || s.at === 'home') { const why = people.refuses(pid); if (d.joinAt !== undefined) R.push({ label: 'Travel with me', icon: 'people', note: d.perk ? 'With you: ' + perk(d) : undefined, off: here ? why || undefined : 'Too far away', go: () => { if (join(pid)) close(); } }); }
    if (s.at === 'with' || s.at === 'wait') { R.push({ label: 'Stay at my home', icon: 'house', note: d.work ? 'Every morning: ' + Object.entries(d.work).map(([k, n]) => n + ' ' + (ITEM[k]?.name || k).toLowerCase()).join(', ') : 'They wait for you there', go: () => { send(pid, 'home'); close(); } }); R.push({ label: 'Part ways', note: 'They go back to their own place', go: () => { send(pid, 'world'); close(); } }); }
    if (!here) return R; if (o.hp < o.hpMax * 0.9) R.push({ label: 'Patch them up', icon: 'bandage', right: G.has('bandage') + ' left', off: G.has('bandage') ? undefined : 'You have no bandages', go: () => patch(pid) });
    for (const k in gifts) if (s.given?.day !== G.day || !s.given.items.includes(k)) R.push({ label: 'Give ' + (ITEM[k]?.name || k).toLowerCase(), icon: ITEM[k]?.icon, right: G.has(k) + ' left', off: G.has(k) ? undefined : 'You have none', go: () => give(pid, k) });
    if ((s.at === 'with' || s.at === 'wait') && G.player.weapon) R.push({ label: 'Hand over ' + wName(G.player.weapon), note: o.weapon ? 'You get back ' + wName(o.weapon) : 'They fight with bare hands now', rarity: G.player.weapon.rarity, go: () => swap(pid) }); return R;
  }
  const perk = (d: PersonDef, k = 1) => Object.entries(d.perk || {}).map(([s, v]) => statText(s, Math.round(v * k * 10) / 10)).join(', ');
  /** The card of one person: who they are, what they think of you and why. */
  function card(c: CanvasRenderingContext2D, pid: string, x: number, y: number, w: number, h: number, t: number) {
    const d = defs.get(pid)!, s = st(pid), dead = s.at === 'dead'; pix.rect(c, x, y, w, h, 'rgba(20,22,32,.94)'); pix.frame(c, x, y, w, h, dead ? 'cursed' : people.trust.get(pid) >= 60 ? 'gold' : people.trust.get(pid) >= 25 ? 'silver' : 'steel', t);
    let f = faces.get(pid); if (!f) faces.set(pid, (f = portrait(d.look, 54, 62))); c.save(); if (dead) c.filter = 'grayscale(1)'; c.drawImage(f, x + 8, y + 8); c.restore(); const X = x + 70, W = w - 80; pix.text(c, d.name, X, y + 7, { font: 'head', c: pix.CREAM });
    const [word, col] = FEEL()[people.stance(pid)]; pix.text(c, dead ? 'Died on day ' + ((s.day || 0) + 1) : word, X, y + 27, { c: dead ? pix.BAD : col }); if (!dead) { pix.text(c, 'Trust', X, y + 45, { font: 'tiny', c: pix.DIM }); pix.bar(c, X + 28, y + 50, Math.max(20, W - 34), 4, Math.max(0, people.trust.get(pid)) / 100, pix.LAMP); }
    let Y = y + 78; const put = (str: string, col2 = pix.CREAM) => { if (str && Y < y + h - 16) Y += pix.text(c, str, x + 10, Y, { max: w - 20, c: col2 }) + 3; }; put(d.about || ''); if (d.perk && (!dead || people.remembered(pid))) put((dead ? 'Still with you: ' : 'With you: ') + perk(d, dead ? MEMORIAL : 1), pix.LAMP); if (dead) return;
    const why = people.opinion(pid).why.slice(0, 4); if (why.length) { Y += 3; for (const r of why) if (Y < y + h - 18) { pix.icon(c, r.feel > 0 ? 'heart' : 'bolt', x + 10, Y + 3, r.feel > 0 ? pix.GOOD : pix.BAD); Y += pix.text(c, r.text, x + 23, Y, { max: w - 33, c: pix.DIM }) + 2; } }
  }
  /** Opens the screen of one person. A dialogue system can offer it as one of its choices. */
  function open(pid: string) { G.ui.open(menu(G, { id: 'person', title: () => defs.get(pid)!.name, rows: () => rows(pid), text: () => (st(pid).at === 'with' ? 'Travels with you.' : st(pid).at === 'wait' ? 'Waits where you left them.' : st(pid).at === 'home' ? 'Lives at your home.' : ''), aside: (c, x, y, w, h, _r, t) => card(c, pid, x, y, w, h, t), empty: 'There is nothing to say now.' })); }
  /** Everybody the player has met, the living first. */
  function list() { const L = () => opts.people.filter((d) => st(d.id).met || st(d.id).at === 'dead').sort((a, b) => +(st(a.id).at === 'dead') - +(st(b.id).at === 'dead')); const WORD = { with: 'with you', wait: 'waiting', home: 'at your home', world: 'out there', gone: 'gone', dead: 'dead' }; G.ui.open(menu(G, { id: 'people', title: 'People', key: 'KeyP', rows: () => L().map((d) => ({ label: d.name, right: WORD[st(d.id).at], icon: st(d.id).at === 'dead' ? 'skull' : 'people', go: () => open(d.id) })), aside: (c, x, y, w, h, r, t) => { const d = L()[r]; if (d) card(c, d.id, x, y, w, h, t); }, empty: 'You have not met anybody yet.', ok: 'Look closer' })); }
  function talk(pid: string) { const o = body(pid); if (o) o.a = Math.atan2(G.player.y - o.y, G.player.x - o.x); meet(pid); if (opts.talk?.(G, pid)) return; if (people.stance(pid) === 'hates') { const l = defs.get(pid)!.lines; if (!Array.isArray(l) && l?.hates) say(pid); else say(pid, 'Keep walking.'); return; } say(pid); open(pid); }

  const mod: Module = {
    id: 'companions',
    init(g) {
      G = g; slow = 0; said = {}; struck = {}; spare = []; people.day = g.day; people.nameOf = (id) => id; (g as any).ppl = { followStats: (k: string) => people.stat(k), people, deed, open, openPeople: list, join, send, part, say, meet }; const hit: Record<string, number> = {};
      g.bus.on('playerHurt', (e) => { if (e.from?.pid) hit[e.from.pid] = g.t; }); g.bus.on('personHurt', (e) => { const s = st(e.pid); if (s) s.hp = Math.max(1, Math.round(e.hp)); });
      const cause = (q: any) => (q.hostile || g.t - (hit[q.pid] ?? -99) < 30 ? 'defence' : undefined);
      g.bus.on('personStruck', (e) => { if (e.n === 9) { struck[e.pid] = g.t; return; } deed('hurt', { about: label(e.person), cause: cause(e.person), x: e.person.x, y: e.person.y }); if (defs.has(e.pid)) say(e.pid, 'Hey! What was that for?'); });
      g.bus.on('personDead', (e) => {
        const q = e.person, enemy = q.fi && !q.yield && struck[e.pid] !== undefined; if (e.how === 'player' && !enemy) deed(q.yield ? 'executed' : 'murder', { about: label(q), cause: cause(q), x: q.x, y: q.y, seenBy: witnesses(q.x, q.y).filter((p) => p !== e.pid) });
        if (defs.has(e.pid)) { const had = people.with().includes(e.pid); people.die(e.pid, e.how); refresh(); g.ui.toast(defs.get(e.pid)!.name + ' is dead', 'skull'); g.bus.emit('companionDied', { pid: e.pid, how: e.how, had }); g.saveSoon(); }
      });
      g.bus.on('yield', (e) => spare.push({ q: e.o, t: g.t, saw: witnesses(e.o.x, e.o.y) })); g.bus.on('campClear', (e) => { const c: any = g.camps.get(e.camp); deed('cleared', { where: c?.name || e.camp }); });
      g.bus.on('kill', (e) => { if (e.kind === 'person' || e.kind === 'animal') return; for (const d of opts.people) { const o = body(d.id); if (o && dist(o, e.d) < 3.5 && g.t - o.hurtT < 8) { deed('saved', { about: d.id, seenBy: [d.id] }); break; } } });
      (g as any).menuRows.push(() => (opts.people.some((d) => st(d.id).met) ? [['People', 'Who you know, and what they think of you', list]] : [])); sync();
    },
    update(g, dt) {
      if (g.day !== people.day) { const got = people.newDay(g.day); for (const k in got) g.give(k, got[k]); refresh(); } if ((slow -= dt) > 0) return; slow = 0.5; sync();
      spare = spare.filter((s) => { if (s.q.dead) return false; if (g.t - s.t < 20) return true; deed('spared', { about: label(s.q), seenBy: s.saw }); return false; });
    },
    interact(g) { const L: { x: number; y: number; r: number; pr: number; label: string; go: () => void }[] = []; for (const d of opts.people) { const o = body(d.id); if (o && !o.dead && !o.numb && !o.riding && o.mode !== 'flee' && dist(o, g.player) < 2) L.push({ x: o.x, y: o.y, r: 2, pr: -1, label: 'Talk to ' + d.name, go: () => talk(d.id) }); } return L; },
    save() { if (G) for (const d of opts.people) { const o = body(d.id); if (o) keep(d.id, o); } return people.S; }, load(d) { people.load(d); faces = new Map(); },
  };
  return { ...mod, people, deed, witnesses, open, list, join, send, part, talk, say, meet };
}
