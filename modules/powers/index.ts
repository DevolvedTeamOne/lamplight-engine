// Powers the player sets off: skills, spells and afflictions, written as data. Not the powers of modules/items, which go off by themselves; loot can set off one of these with `do: 'call'`.
// core.ts holds the rules, data.ts the defaults, turns.ts the same for a fight in turns, cards.ts makes skill cards, look.ts draws. This file carries out what the rules say in the running game. README.md says how to use it.
import type { Game, Module } from '../../src/api';
import { go, step } from '../../src/actors';
import { foeP } from '../../src/humans';
import { clamp, hyp } from '../../src/util';
import { sees } from '../../src/veil';
import { cardsOf } from './cards';
import { check, deeds, holds, mem, meet, plan, struck, weather, type Book, type Combo, type Content, type Deed, type Mem, type P2, type PowerDef, type Stage, type Unit } from './core';
import { bookOf } from './data';
import { Look, type Over } from './look';
export { AILS, bookOf, COMBOS, ELEMENTS, POWERS } from './data';
export { check, describe, SHAPES, AIMS, STEPS, TAGS } from './core';
export type { Ail, Book, Combo, Content, Element, PowerDef, Stage, Step } from './core';

export interface Options { /** false: two ails on one body make nothing of each other */ combos?: boolean; /** false: no pictures over heads */ icons?: boolean; /** false: the names of combos are not written over them */ names?: boolean; /** functions of the game for `do: 'call'` */ acts?: Record<string, (g: any, e: { n: number; x: number; y: number; d?: any; by?: any }) => void> }
export interface CastOptions { /** who does it: the player when left out */ by?: any; /** where to */ at?: P2; /** how strong, 1 as written */ k?: number; /** costs nothing */ free?: boolean }
export type Powers = Module & {
  book: Book; /** false: nothing goes off and nothing combines, as if the module were not there */ on: boolean; options: Options;
  /** Uses a power. False when it cannot be used or paid for, and then nothing has happened */ cast(id: string, o?: CastOptions): boolean; can(id: string, by?: any): boolean;
  /** gives somebody an ail */ ail(who: any, ail: string, secs?: number, from?: P2): void; /** ends one, or all */ cure(who: any, ail?: string): void; /** seconds left of an ail or a condition */ has(who: any, tag: string): number;
  /** for CARDS of game/skills.ts */ cards: Record<string, any>; /** for `acts` of modules/items: each casts the power of that name from whoever was hit */ acts: Record<string, (g: any, e: { n: number; x: number; y: number; d?: any; dmg: number }) => void>;
  /** adds a power, or changes one, while playing. Throws when it has a mistake */ add(id: string, d: PowerDef): void; /** ends everything that is under way */ clear(): void; stage: Stage; /** draws them. A fight in turns uses it for its own pieces */ look: Look; /** for tests and a display */ readonly air: { winds: number; cues: number; bolts: number; ill: number };
};

const BEAT = 0.1, FAR = 44, FLY = 24, /** nearer than this a bolt strikes at once: there is no flight to see */ CLOSE = 2.4, CUES = 24;
/** what somebody was doing before they were frightened */ interface Mood { m?: string; mode?: any; tx?: number; ty?: number; tl?: number; x: number; y: number; a: number; pose?: any }
/** what this module knows of a body: pairs seen, ails the engine has no place for, and what they suffered lately */
interface Rec { m: Mem; st: Record<string, { t: number; p: number }>; hp: number; /** where the fear came from */ x: number; y: number; sum: number; deep: number; deepT: number; hitT: number; heavyT: number; /** when the player last struck them */ mineT: number; /** what they have came from a foe */ foe?: boolean; mood?: Mood; /** which way a foe runs */ way?: number; /** where they are held, and how they stood */ pin?: { x: number; y: number; a: number; pose: any }; /** how far they lie down, 0 to 1 */ nap: number; seen: number }
interface Wind { id: string; def: PowerDef; by: any; to: P2; k: number; t: number; d: number; /** goes where the player points until it goes off */ aims: boolean }
interface Shot { id: string; by: any; from: P2; to: P2; k: number; t: number; /** starts where the last one of its row ended */ row: { end: P2; dir: P2 } | null; on: boolean; if?: string | string[]; /** seconds it has flown, below 0 not yet */ fly: number }

export function powers(content: Content = {}, options: Options = {}): Powers {
  const book = bookOf(content, options.combos !== false), acts = options.acts || {}, wrong = check(book, acts); if (wrong.length) throw new Error('powers: ' + wrong.join('; '));
  let g!: any, recs = new WeakMap<object, Rec>(), ill = new Set<any>(), winds: Wind[] = [], next: { id: string; o: CastOptions }[] = [], shots: Shot[] = [], seats: { o: any; was: Mood; end: number }[] = [], later: { d: Deed; el: string; by: any; deep: number; t: number }[] = [], acc = 0, mine: any = null, toldT = -9, seed = 1, held: any = null, unitsAt = -1; const me: Record<string, [number, number]> = {}, all: any[] = [], heads: Over[] = [], look = new Look(book);
  const p = () => g.player, isMe = (u: any) => u === g.player, rnd = () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
  const rec = (u: any): Rec => { let r = recs.get(u); if (!r) recs.set(u, (r = { m: mem(), st: {}, hp: u.hp, x: u.x, y: u.y, sum: 0, deep: 0, deepT: -9, hitT: -9, heavyT: -9, mineT: -9, nap: 0, seen: 0 })); return r; };
  /** where the ails of a body are: the engine's own place for them, or ours for townspeople and animals */
  const status = (u: any): Record<string, { t: number; p: number }> => u.status || (recs.get(u)?.st ?? NONE);
  /** the engine lets this run out by itself: only its own six, and only on foes and the armed */ const theirs = (u: any, k: string) => !!(book.ails[k]?.engine && u.status), flees = (S: object) => { for (const k in S) if (book.ails[k]?.flees) return true; return false; };

  // ---------- what a fight can answer ----------
  const stage: Stage = {
    units() { const t = g.t + g.frame * 1e-3; if (t !== unitsAt) { unitsAt = t; all.length = 0; const P = p(); if (!P.down && !(P.vehicle?.fly && P.z > 2)) all.push(P); for (const L of [g.foes, g.people, g.animals]) for (const a of L) if (!a.dead && !a.riding && !a.hidden && Math.abs(a.x - P.x) < FAR && Math.abs(a.y - P.y) < FAR && !((a.z || 0) > 2)) all.push(a); } return all; },
    side(u: any) { if (isMe(u)) return 'us'; if (u.pid) return u.fi ? (u.side === 'player' ? 'us' : foeP(g, u) ? 'them' : 'folk') : u.hostile ? 'them' : u.mode === 'follow' ? 'us' : 'folk'; if (u.kind) return u.ally ? 'us' : u.mad > 0 && u.tgt === p() || u.rage ? 'them' : 'folk'; return 'them'; },
    sees: (a, b) => sees(g, a.x, a.y, b.x, b.y), rnd,
    has(u: any, at, tag) {
      if (book.ails[tag]) return u ? secs(u, tag) : 0; const W = g.weather, w = g.world, R = g.react;
      switch (tag) {
        case 'wet': return u && (R?.of(u).wet || 0) > 0.3 ? 9 : 0; case 'oiled': return u && (R?.of(u).oil || 0) > 0.3 ? 9 : 0; case 'cold': return u && ((R?.of(u).cold || 0) > 0.4 || secs(u, 'chill') || secs(u, 'freeze')) ? 9 : 0;
        case 'hit': return u && g.t - (recs.get(u)?.hitT ?? -9) < 0.15 ? 1 : 0; case 'heavy': return u && g.t - (recs.get(u)?.heavyT ?? -9) < 0.15 ? 1 : 0; case 'hurt': return u && u.hp < u.hpMax / 2 ? 1 : 0; case 'strong': return u && (u.boss || u.rank && u.rank !== 'common') ? 1 : 0;
        case 'rain': return W.rain > 0.15 && !w.indoor(at.x, at.y) ? 1 : 0; case 'storm': return W.rain > 0.7 ? 1 : 0; case 'snow': return (W.snow || 0) > 0.1 && !w.indoor(at.x, at.y) ? 1 : 0; case 'frost': return W.cold > 0.45 ? 1 : 0; case 'night': return g.night > 0.5 ? 1 : 0; case 'day': return g.night <= 0.5 ? 1 : 0; case 'indoor': return w.indoor(at.x, at.y) ? 1 : 0;
        case 'water': return (R?.at(at.x, at.y).stuff.water || 0) > 0.1 ? 1 : 0; case 'live': return R?.at(at.x, at.y).live || 0; case 'fire': return R?.at(at.x, at.y).fire || g.fx.fires.some((f: any) => hyp(f.x - at.x, f.y - at.y) < f.r) ? 1 : 0; case 'metal': return R?.field().ground?.tile?.(Math.floor(at.x), Math.floor(at.y))?.metal ? 1 : 0;
      } return 0;
    },
  };
  /** seconds left of an ail */
  function secs(u: any, ail: string): number { if (isMe(u)) return ail in me ? me[ail][0] : ail === 'burn' || ail === 'chill' || ail === 'poison' ? u[ail] : 0; if (ail === 'stun') return Math.max(u.stag || 0, status(u).stun?.t || 0); const s = status(u)[ail]; return s ? s.t : 0; }

  // ---------- giving and ending ails ----------
  function ail(u: any, name: string, time = 0, from?: P2, deep = 0) {
    const A = book.ails[name]; if (!A || !u || u.dead || u.immortal && A.hurt) return; let t = Math.min(time > 0 ? time : A.secs, A.most ?? 1e9); if ((A.flees || A.holds) && (u.boss || u.rank === 'named' && name !== 'freeze' /* afflict() does that */)) t /= 3; const r = isMe(u) ? null : rec(u); if (r) { r.deep = deep; r.deepT = g.t; r.seen = Math.max(r.seen, run); }
    if (isMe(u)) { // never takes the player's control away: it slows and drains
      if (g.flags.safe || u.inv > 0 || g.cut) return; if (name === 'burn' || name === 'poison' || name === 'chill') u[name] = Math.max(u[name], t); else if (name === 'freeze' || name === 'stun') u.chill = Math.max(u.chill, t); else { me[name] = [Math.max(me[name]?.[0] || 0, t), 1]; weigh(name, me[name][0]); u.stam = Math.max(0, u.stam - (A.holds || A.flees ? 25 : 10)); } told(u, name, t); return;
    }
    if (A.engine && u.status) { if (name === 'freeze') { if (u.pid) u.hurtT = g.t; } g.afflict(u, name, t); if (u.pid && name === 'stun') u.stag = Math.max(u.stag, t); told(u, name, t); if (secs(u, name)) ill.add(u); return; }
    const S = u.status || r!.st, had = S[name]; if (name === 'burn') { delete S.chill; delete S.freeze; } if (name === 'chill' || name === 'freeze') delete S.burn;
    S[name] = { t: (t = Math.max(had?.t || 0, t)), p: 1 }; if (from) { r!.x = from.x; r!.y = from.y; } if (A.echoes && !had) r!.sum = 0; r!.hp = u.hp; ill.add(u); if (A.flees) { frighten(u, r!, t); wrap(); } if (A.holds) { u.hold = false; u.atk = 0; } told(u, name, t);
  }
  /** what an ail does to the player: slower, and short of breath */
  function weigh(name: string, t: number) { const A = book.ails[name], slow = A.slow ?? (A.holds ? 0.5 : A.flees ? 0.2 : 0); if (slow) g.buff('ail.' + name, { speed: -slow * 60, stamRegen: -60 }, t); }
  const light = (name: string) => { delete me[name]; delete g.buffs['ail.' + name]; g.statC = {}; };
  const told = (who: any, ail: string, secs: number) => g.bus.emit('ailed', { who, ail, secs });
  function cure(u: any, name?: string) { for (const k of name ? [name] : Object.keys(book.ails)) { if (isMe(u)) { if (k in me) { light(k); } if (k === 'burn' || k === 'chill' || k === 'poison') u[k] = 0; continue; } const S = status(u); if (S[k]) ended(u, k, S, false); else if (k === 'stun') u.stag = 0; } }
  /** an ail is over. `out`: its time ran out, so an echo comes back */
  function ended(u: any, k: string, S: Record<string, any>, out: boolean) {
    delete S[k]; const A = book.ails[k], r = rec(u); if (r.mood && (A?.flees || k === 'burn') && !flees(S)) calm(u, r); g.bus.emit('ailEnded', { who: u, ail: k });
    if (out && A?.echoes && r.sum > 1 && !u.dead) { const n = r.sum * A.echoes; r.sum = 0; look.ring(u.x, u.y, 1.5, A.element); look.ring(u.x, u.y, 0.9, A.element, 0.08); raw(u, n, u, !r.foe); g.sound.play('power.pull', { x: u.x, y: u.y, vol: 0.8 }); }
  }

  // ---------- fear ----------
  /** somewhere away from what frightens them, along walls when it has to be */
  function away(u: any, r: Rec): number { const a = Math.atan2(u.y - r.y, u.x - r.x); for (const e of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) if (g.world.clearWalk(u.x, u.y, u.x + Math.cos(a + e) * 2.2, u.y + Math.sin(a + e) * 2.2)) return a + e; return a; }
  function flee(u: any, r: Rec, from: P2, t: number) {
    if (u.kind) { u.flee = Math.max(u.flee || 0, t); u.fx = from.x; u.fy = from.y; return; } if (u.immortal && u.mode === 'sit') return;
    if (u.mode === 'flee' && !r.mood) return; // somebody else has them running already, and will want them back
    if (!r.mood) { const i = seats.findIndex((q) => q.o === u); r.mood = i >= 0 ? seats.splice(i, 1)[0].was : { mode: u.mode, tx: u.tx, ty: u.ty, tl: u.tl, x: u.x, y: u.y, a: u.a, pose: r.pin ? r.pin.pose : u.pose }; }
    const a = away(u, r), s = g.world.slide(u.x + Math.cos(a) * 9, u.y + Math.sin(a) * 9, 0.3); u.mode = 'flee'; u.tx = s.x; u.ty = s.y; u.tl = undefined; u.path = null; if (r.pin) r.pin.pose = undefined; else u.pose = undefined;
  }
  function frighten(u: any, r: Rec, t: number) {
    if (u.fi) { if (u.yield || u.m === 'down') return; if (u.m !== 'run') r.mood = { m: u.m, x: u.x, y: u.y, a: u.a }; else if (!r.mood) return; if (u.mode === 'sit') { u.mode = 'stand'; u.pose = undefined; } u.m = 'run'; u.mT = g.t + t + 1; u.fx = r.x; u.fy = r.y; if (!u.say) g.sound.play('man.run', { x: u.x, y: u.y, pitch: u.pitch }); return; }
    if (u.pid || u.kind) { flee(u, r, r, t); return; } r.mood ||= { x: u.x, y: u.y, a: u.a }; u.hold = false; u.atk = 0; g.sound.play('foe.notice', { x: u.x, y: u.y, pitch: 1.35 });
  }
  /** they pull themselves together and go on with what they did */
  function calm(u: any, r: Rec) {
    const w = r.mood; r.mood = undefined; r.way = undefined; if (u.dead || !w) return;
    if (u.fi) { if (u.m === 'run' && !u.quit) { u.m = w.m === 'fight' || w.m === 'sleep' ? 'search' : w.m || 'idle'; u.hx = r.x; u.hy = r.y; u.mT = g.t + 14; } return; } if (!u.pid) { if (u.st !== 'chase') { u.st = 'look'; u.tx = r.x; u.ty = r.y; u.lookT = 6; } return; }
    if (u.mode !== 'flee') return; u.path = null; if (w.mode === 'walk') { u.mode = 'walk'; u.tx = w.tx; u.ty = w.ty; u.tl = w.tl; return; } if (w.mode === 'follow' || w.mode === 'wait' || w.mode === 'flee') { u.mode = w.mode; u.tx = w.tx; u.ty = w.ty; return; }
    u.mode = 'walk'; u.tx = w.x; u.ty = w.y; u.ta = w.a; seats.push({ o: u, was: w, end: g.t + 30 }); // back to their place first, and only there onto the chair or to work
  }
  /** False when there is nothing left to wait for */
  function sit(q: { o: any; was: Mood; end: number }) { const { o, was } = q; if (o.dead || o.tx !== was.x || g.t > q.end + 60) return false; if (o.mode === 'walk') { /* stuck at a corner: they are put back as soon as nobody sees it, and after half a minute more in any case */ if (g.t < q.end || g.t < q.end + 30 && hyp(o.x - p().x, o.y - p().y) < 40 && (stage.sees(p(), o) || stage.sees(p(), was))) return true; o.x = was.x; o.y = was.y; o.a = was.a; o.vx = o.vy = 0; o.path = null; o.mode = 'stand'; } if (o.mode === 'stand' && hyp(o.x - was.x, o.y - was.y) < 0.8) { o.mode = was.mode; o.pose = was.pose; if (was.mode !== 'stand') { o.x = was.x; o.y = was.y; o.a = was.a; o.vx = o.vy = 0; } } return false; }
  /** Foes ask g.minds what to do. This stands in front of whoever answers there, and only speaks up for the frightened and the sleeping. */
  function wrap() {
    if (mine && g.minds === mine) return; const inner = g.minds; mine = {
      inner, get animal() { return inner?.animal; }, get stray() { return inner?.stray; },
      foe(d: any, dt: number, v: number, to: any) {
        const st = d.status; if (!M.on) return inner?.foe?.(d, dt, v, to); if (flees(st) && !still(st)) { const r = rec(d); if (((g.frame + d.id) & 7) === 0 || r.way === undefined) r.way = away(d, r); const a = r.way; d.run = 1; d.gait = 2.3; go(g, d, d.x + Math.cos(a) * 3, d.y + Math.sin(a) * 3, clamp(v * 1.35, 2.6, 4.4), dt, 11); step(g, d, dt); return true; }
        if (still(st)) { d.wx = d.wy = 0; step(g, d, dt, 6); return true; } return inner?.foe?.(d, dt, v, to);
      },
    }; g.minds = mine;
  }
  const still = (st: any) => { for (const k in st) { const A = book.ails[k]; if (A && A.holds && !A.engine) return true; } return false; };

  // ---------- carrying out ----------
  /** damage that has everything in it already */
  function raw(u: any, n: number, from: any, mine = true) { if (u.dead || n <= 0) return; if (isMe(u)) { g.hurtPlayer(n, null, 'power'); return; } const q = mine && g.mul && u.status ? Math.max(0.2, g.mul(u, 'skill', false, false)) : 1; g.hurt(u, n / q, { kind: mine ? 'skill' : 'foe', from: { x: from.x, y: from.y }, crit: false, sneak: false }); const r = recs.get(u); if (r) r.hp = u.hp; }
  function carry(d: Deed, el: string, by: any, deep: number) {
    const u = d.who as any, E = book.elements[el], at = { x: d.x, y: d.y }, foe = !!by && !isMe(by) && stage.side(by) !== 'us'; if (u?.dead) return;
    switch (d.do) {
      case 'hurt': if (isMe(u)) { g.hurtPlayer(d.n, by && !isMe(by) ? by : null, el === 'fire' ? 'fire' : foe ? 'hit' : 'power'); break; } g.hurt(u, d.n, { kind: foe ? 'foe' : 'skill', from: { x: d.fx, y: d.fy }, stagger: 0.25, crit: deep ? false : undefined }); look.struck(g, u, el); break;
      case 'ail': if (by && !isMe(u)) rec(u).foe = foe; ail(u, d.ail!, (d.secs || book.ails[d.ail!].secs * d.k) * (isMe(by) ? 1 + g.stat('ailDur') / 100 : 1), { x: d.fx, y: d.fy }, deep); break; case 'cure': cure(u, d.ail); break;
      case 'heal': if (isMe(u)) g.heal(d.n); else u.hp = Math.min(u.hpMax, u.hp + d.n); g.fx.burst('mote', u.x, u.y, 0.8, 14, { c: E.c, up: 1.6 }); break;
      case 'push': { const a = Math.atan2(u.y - d.fy, u.x - d.fx), l = hyp(u.x - d.fx, u.y - d.fy), n = d.n < 0 ? -Math.min(-d.n, l * 3.2) : d.n, w = u.boss ? 0.3 : u.affix?.includes?.('heavy') ? 0.5 : 1; if (l > 0.05) { u.vx += Math.cos(a) * n * w; u.vy += Math.sin(a) * n * w; } if (!isMe(u) && Math.abs(d.n) >= 4 && u.status) u.stag = Math.max(u.stag || 0, 0.3); break; }
      case 'fire': { const f = g.fx.fire(d.x, d.y, d.r || 0.8, d.secs || 4, 1, foe ? 'world' : 'player'); if (f) f.fuel = d.what || 'oil'; break; } case 'cloud': g.fx.cloud(d.what || 'rot', d.x, d.y, d.r || 2.4, d.secs || 6); break;
      case 'spill': { const n = Math.max(1, Math.round((d.r || 1) * 2.4)); for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt(i / n) * (d.r || 1); if (stage.sees(at, { x: d.x + Math.cos(a) * q, y: d.y + Math.sin(a) * q })) g.bus.emit('spill', { what: d.what, x: d.x + Math.cos(a) * q, y: d.y + Math.sin(a) * q, n: d.n / n, lv: g.world.level, by: 'player' }); } break; }
      case 'live': g.bus.emit('live', { id: 'power.' + ++casts, x: d.x, y: d.y, lv: g.world.level, own: true, secs: d.secs || 0.5, by: 'player' }); break;
      case 'blast': g.blast(d.x, d.y, d.r || 2.5, d.n, { fuel: d.what || 'plain', foe: foe || undefined, status: el === 'fire' ? { burn: 3 } : undefined }); break;
      case 'buff': if (isMe(u)) g.buff('power.' + (d.what || el), d.stats || {}, d.secs || 5); break; case 'call': acts[d.call!]?.(g, { n: d.n, x: d.x, y: d.y, d: u, by }); break;
      case 'zap': look.zap(d.fx, d.fy, d.x, d.y, el); g.sound.play('react.arc', { x: d.x, y: d.y, vol: 0.5 }); break; case 'ring': look.ring(d.x, d.y, d.r, el); g.bus.emit('impact', { x: d.x, y: d.y, z: 0.4, a: 0, r: d.r, dmg: d.n, kind: 'blast', by: isMe(by) ? 'player' : 'world' }); g.fx.shake(0.22); break;
    }
  }
  let casts = 0; const doAll = (L: Deed[], el: string, by: any, deep: number) => { for (const d of L) if (d.wait > 0 && later.length < 96) later.push({ d, el, by, deep, t: d.wait }); else carry(d, el, by, deep); };

  // ---------- casting ----------
  const items = (c: PowerDef['cost']) => Object.entries(c?.items || {});
  function why(id: string, by: any): string { const d = book.powers[id]; if (!d || !M.on || !g || by.dead || by.down) return ' '; if (isMe(by)) { if (by.stam < (d.cost?.stam || 0)) return 'Not enough stamina'; if (by.hp <= (d.cost?.hp || 0)) return 'Not enough health'; if (items(d.cost).some(([i, n]) => g.has(i) < n)) return 'Something is missing for this'; } else if (by.stag > 0 || secs(by, 'freeze') || still(status(by))) return ' '; const own = [d.if || []].flat().filter((t) => /^!?me\./.test(t)); return holds(stage, own, by, by, by) ? '' : 'Not here and not now'; }
  function cast(id: string, o: CastOptions = {}): boolean {
    if (!g) return false; const by = o.by || p(), d = book.powers[id], a = isMe(by) ? g.aim() : { x: by.x + Math.cos(by.a) * 5, y: by.y + Math.sin(by.a) * 5 }, to = o.at || { x: a.x, y: a.y }; let no = o.free ? (d && M.on ? '' : ' ') : why(id, by); if (!no && o.free && winds.some((w) => w.by === by)) { /* it costs nothing and comes from something else, a find or a card: it waits until the hands are free, and there is room for four */ if (next.length < 4) { next.push({ id, o: { ...o, by, at: to } }); return true; } no = 'Not here and not now'; } if (no || winds.some((w) => w.by === by)) { if (isMe(by) && no.trim() && g.t - toldT > 1.2) { toldT = g.t; g.ui.toast(no, 'bolt'); g.sound.play('power.empty'); } return false; }
    if (!o.free && isMe(by)) { by.stam -= d.cost?.stam || 0; by.stamT = g.t; by.hp -= d.cost?.hp || 0; for (const [i, n] of items(d.cost)) g.give(i, -n); } const wind = d.time.wind || 0; if (isMe(by)) by.cast = g.t; else by.a = Math.atan2(to.y - by.y, to.x - by.x);
    g.bus.emit('powerCast', { id, by, x: to.x, y: to.y }); if (wind > 0) { winds.push({ id, def: d, by, to: { ...to }, k: o.k ?? 1, t: 0, d: wind, aims: isMe(by) && !o.at }); if (isMe(by)) g.buff('power.wind', { speed: -45 }, wind); g.sound.play('power.cast', { x: by.x, y: by.y, vol: 0.6 }); } else off(id, by, { ...to }, o.k ?? 1); return true;
  }
  /** the wind-up is over, or there was none */
  function off(id: string, by: any, to: P2, k: number) { const w0 = book.powers[id].time.wind || 0, dir = { x: to.x - by.x, y: to.y - by.y }, l = hyp(dir.x, dir.y) || 1, row = { end: { x: by.x, y: by.y }, dir: { x: dir.x / l, y: dir.y / l } }; g.noise(by.x, by.y, 9, isMe(by) ? 'player' : 'skill'); if (isMe(by)) by.cast = g.t; for (const q of plan(book, id)) if (shots.length < CUES) shots.push({ id: q.id, by, from: { x: by.x, y: by.y }, to, k, t: q.at - w0, row, on: q.on, if: q.if, fly: -1 }); fire(0); }
  /** everything whose moment has come. A power that sets off another one from here joins the row */ let firing = false;
  function fire(dt: number) {
    if (firing) return; firing = true; try { for (const s of shots) {
      if (s.fly < 0) { if ((s.t -= dt) > 1e-6) continue; const d = book.powers[s.id]; if (!d || s.by.dead) { s.t = -1e9; continue; } s.from = s.on ? { ...s.row!.end } : { x: s.by.x, y: s.by.y }; if (s.on) s.to = { x: s.from.x + s.row!.dir.x * Math.max(1, d.reach), y: s.from.y + s.row!.dir.y * Math.max(1, d.reach) }; if (s.if && !holds(stage, s.if, null, s.from, s.by)) { s.t = -1e9; continue; } s.fly = 0; const E = book.elements[d.element]; g.sound.play(E.sound, { x: s.from.x, y: s.from.y, vol: 0.8 }); if (d.shape !== 'bolt') { land(s); continue; } const h = struck(tuned(d, s), s.by, s.from, s.to, stage), far = hyp(h.end.x - s.from.x, h.end.y - s.from.y); if (far < CLOSE) { if (d.element === 'spark') look.zap(s.from.x, s.from.y, h.end.x, h.end.y, d.element); land(s); continue; } look.bolt(s, h.end, d.element); (s as any).far = far; }
      else if (s.t > -1e8) { s.fly += dt; }
      if (s.t > -1e8 && s.fly * FLY >= ((s as any).far || 0)) land(s);
    } } finally { firing = false; }
    let n = 0; for (const s of shots) if (s.t > -1e8) shots[n++] = s; shots.length = n;
  }
  const tuned = (d: PowerDef, s: Shot) => { const w = weather(book.elements[d.element], stage, s.from); return w.reach === 1 ? d : { ...d, reach: d.reach * w.reach }; };
  function land(s: Shot) { const d = tuned(book.powers[s.id], s), h = struck(d, s.by, s.from, s.to, stage); s.t = -1e9; if (s.row) s.row.end = { x: h.end.x, y: h.end.y }; look.goes(g, d, s.from, s.to, h); if (isMe(s.by) && h.who.length) g.fx.rumble(0.3, 0.5, 90); doAll(deeds(d.do, { by: s.by, from: s.from, who: h.who, spots: h.spots, mid: h.mid }, s.k, stage, weather(book.elements[d.element], stage, s.from)), d.element, s.by, 0); }

  // ---------- ten times a second: who has what ----------
  function combo(u: any, c: Combo, r: Rec) {
    const deep = (g.t - r.deepT < 1 ? r.deep : 0) + 1; const S = status(u), el = (book.ails[c.b] || book.ails[c.a]).element, from = { x: r.x === u.x && r.y === u.y ? p().x : r.x, y: r.y === u.y && r.x === u.x ? p().y : r.y }; for (const k of c.spends || []) { if (k === 'stun') u.stag = 0; else if (S[k]) ended(u, k, S, false); }
    if (deep > 3) return; // what set it off is used up, but nothing more comes of it
    if (options.names !== false) look.word(u, c.name, el); look.meet(g, u, c, el); g.bus.emit('combo', { id: c.id, who: u, x: u.x, y: u.y }); doAll(deeds(c.do, { by: null, from, who: [u], spots: [{ x: u.x, y: u.y }] }, 1 + g.stat('comboPow') / 100, stage), el, null, deep);
  }
  let run = 0;
  function body(u: any, dt: number) {
    const S = status(u); let any = u.stag > 0 && ill.has(u); for (const k in S) { any = true; break; } if (!any) { const r = recs.get(u); if (r && r.m.met) r.m.met = 0; drop(u); return; } const r = rec(u); r.seen = run; ill.add(u); if (S.freeze && !u.status && (g.react?.of(u).burn || 0) > 0) ended(u, 'freeze', S, false); // fire thaws townspeople and animals too: for the armed the engine does it
    const lost = Math.max(0, r.hp - u.hp); for (const k in S) { // ails of ours, and those of bodies the engine keeps none for
      const A = book.ails[k], s = S[k]; if (!A) continue; const ours = !theirs(u, k);
      if (lost > 0.4) { if (A.wakes) { ended(u, k, S, false); look.word(u, 'Rude awakening', A.element); look.ring(u.x, u.y, 0.8, 'blade'); raw(u, lost * (A.wakes - 1), p(), g.t - r.mineT < 0.3); continue; } if (A.echoes) r.sum += lost; if (A.binds) for (const o of [...ill]) if (o !== u && !o.dead && status(o)[k]) { look.zap(u.x, u.y, o.x, o.y, A.element, 0.5); raw(o, lost * A.binds, u, g.t - r.mineT < 0.3); } }
      if (!ours) continue; if (A.hurt && !u.status) { g.hurt(u, A.hurt * dt, { kind: 'fire', dot: 1, by: 'player' }); if (k === 'burn' && u.pid && !u.fi) flee(u, r, r, 0.5); if (u.dead) return; } if (A.flees && u.mode === 'flee' && r.mood && hyp(u.tx - u.x, u.ty - u.y) < 1) flee(u, r, r, s.t); if ((s.t -= dt) <= 0) { ended(u, k, S, true); continue; }
      if (A.spreads) for (const o of stage.units()) if (o !== u && !isMe(o) && hyp(o.x - u.x, o.y - u.y) < A.spreads.r && !secs(o, A.spreads.ail) && stage.side(o) === stage.side(u)) ail(o, A.spreads.ail, A.spreads.secs, u, 2);
    }
    r.hp = u.hp; if (!u.dead && book.combos.length) for (const c of meet(book, r.m, (t) => stage.has(u, u, t), g.t)) if (!u.dead) combo(u, c, r);
  }
  function beat(dt: number) {
    run++; const U = stage.units().slice(); for (const u of U) if (!isMe(u) && !u.dead) body(u, dt);
    for (const u of [...ill]) { if (u.dead) { drop(u); continue; } if (rec(u).seen === run) continue; const S = status(u); let any = false; for (const k in S) if (!theirs(u, k)) { any = true; if ((S[k].t -= dt) <= 0) ended(u, k, S, false); } if (!any) drop(u); } // far away or on another level it wears off as well
    if (seats.length) seats = seats.filter(sit);
 for (const k in me) { const A = book.ails[k]; if (A?.hurt) g.hurtPlayer(A.hurt * dt, null, 'power'); if (!me[k]) continue; if ((me[k][0] -= dt) <= 0) { delete me[k]; g.bus.emit('ailEnded', { who: p(), ail: k }); } }
  }
  /** whoever stands goes to the ground, whoever sits sinks into the chair */
  const down = (u: any, k: number) => (u.mode === 'sit' ? { sit: 1, lean: 0.3 * k, head: [0.2 * k, 0.55 * k], hr: [0.2, -0.24, 0.55], hl: [0.2, 0.24, 0.55] } : { fall: k, sit: 0 });
  /** every frame, for the few who have something: slower, or lying down */
  function hold(dt: number) {
    for (const u of ill) {
      const r = rec(u); if (u.dead) { u.nap = r.nap = 0; continue; } if (r.seen < run - 1) { if (r.pin) rise(u, r); continue; } const S = status(u); let slow = 0, held = false, lies = false; for (const k in S) { const A = book.ails[k]; if (!A || theirs(u, k)) continue; if (A.slow) slow = Math.max(slow, A.slow); if (A.holds) { held = true; if (!A.engine) lies = true; } }
      if (slow) { const q = Math.exp(-slow * 9 * dt); u.vx *= q; u.vy *= q; } if (!held) { if (r.pin) rise(u, r); continue; }
      if (!r.pin) { r.pin = { x: u.x, y: u.y, a: u.a, pose: u.pose }; u.numb = true; } const P = r.pin; if (lies) r.nap = Math.min(1, r.nap + dt * 2.4);
      if (u.fi) { u.stag = Math.max(u.stag, 0.12); /* somebody on the ground already lies as they lie */ if (lies && u.m !== 'down') u.pose = down(u, r.nap); } else if (!u.pid && !u.kind) { u.nap = 1; u.napK = r.nap; wrap(); } else { // people and animals do as they like until they are put back. A shove still moves them
        if (hyp(u.vx, u.vy) > 1.5) { const s = g.world.slide(P.x + u.vx * dt, P.y + u.vy * dt, u.r || 0.3); P.x = s.x; P.y = s.y; u.vx *= Math.exp(-6 * dt); u.vy *= Math.exp(-6 * dt); } else u.vx = u.vy = 0; u.x = P.x; u.y = P.y; u.a = P.a; u.amp = u.run = 0; u.atk = Math.max(u.atk || 0, 0.2); u.did = true; if (lies) { if (u.pid) u.pose = down(u, r.nap); else u.sit = r.nap; }
      }
    }
  }
  const drop = (u: any) => { ill.delete(u); const r = recs.get(u); if (r?.pin) rise(u, r); };
  /** nothing holds them any more */
  function rise(u: any, r: Rec) { u.numb = false; if (u.kind) u.sit = 0; else if (u.fi) { if (u.m !== 'down') u.pose = undefined; } else if (u.pid) u.pose = r.pin!.pose; else u.nap = u.napK = 0; r.nap = 0; r.pin = undefined; }

  const act = (id: string) => { M.acts[id] = (_g, e) => { if (M.on) cast(id, { at: { x: e.x, y: e.y }, k: 1, free: true }); }; };
  const M: Powers = {
    id: 'powers', book, on: true, options, stage, look, cast, ail: (u, a, s, from) => { if (M.on) ail(u, a, s, from || p()); }, cure, has: (u, t) => stage.has(u, u, t), can: (id, by = p()) => !why(id, by), cards: {}, acts: {}, get air() { return { winds: winds.length, cues: shots.length, bolts: shots.filter((s) => s.fly >= 0).length, ill: ill.size }; },
    add(id, d) { const was = book.powers[id]; book.powers[id] = d; const no = check(book, acts); if (no.length) { if (was) book.powers[id] = was; else delete book.powers[id]; throw new Error(no.join('; ')); } Object.assign(M.cards, cardsOf(M, [id])); act(id); },
    clear() { winds = []; next = []; shots = []; later = []; for (const u of ill) { const S = status(u), r = rec(u); for (const k in S) if (!theirs(u, k)) ended(u, k, S, false); if (r.pin) rise(u, r); } ill.clear(); look.clear(); if (g) delete g.buffs['power.wind']; for (const k in me) { light(k); } },
    init(G: Game) {
      g = G; if (mine && g.minds === mine) g.minds = mine.inner; g.powers = M; recs = new WeakMap(); ill = new Set(); winds = []; next = []; shots = []; later = []; seats = []; acc = 0; mine = null; unitsAt = -1; look.clear(); for (const k in me) delete me[k]; if (held?.me) for (const k in held.me) { const A = book.ails[k], t = +held.me[k]?.[0]; if (A && t > 0) { me[k] = [Math.min(t, A.most ?? Math.max(A.secs, 60)), 1]; weigh(k, me[k][0]); } } held = null;
      G.bus.on('hit', (e) => { if (!M.on || !e.d) return; const r = recs.get(e.d); if (r) { r.hitT = g.t; if (e.heavy) r.heavyT = g.t; if (e.kind !== 'foe' && e.kind !== 'person' && e.kind !== 'animal') r.mineT = g.t; } });
      G.bus.on('personStruck', (e) => { const r = recs.get(e.person); if (r) r.mineT = g.t; }); G.bus.on('bandage', () => { if (me.bleed) cure(p(), 'bleed'); }); G.bus.on('playerDown', () => cure(p()));
    },
    update(_g, dt) {
      if (!M.on) { if (winds.length || shots.length || later.length || ill.size || Object.keys(me).length) M.clear(); if (seats.length) seats = seats.filter(sit); return; }
      for (const w of winds) { const b = w.by; if (b.dead || b.down || b.stag > 0 || !isMe(b) && (secs(b, 'freeze') || still(status(b))) || isMe(b) && b.anim.k === 'dodge') { w.t = 1e9; look.fizzle(g, b, w.def.element); if (isMe(b)) delete g.buffs['power.wind']; continue; } if (w.aims) { const a = g.aim(); w.to = { x: a.x, y: a.y }; b.a = Math.atan2(a.y - b.y, a.x - b.x); } w.t += dt; if (w.t >= w.d) { w.t = 1e9; off(w.id, b, w.to, w.k); } } if (winds.length) winds = winds.filter((w) => w.t < 1e8);
      if (next.length) { const i = next.findIndex((q) => !winds.some((w) => w.by === q.o.by)), q = i < 0 ? null : next.splice(i, 1)[0]; if (q && !q.o.by.dead && !q.o.by.down) cast(q.id, q.o); }
      if (shots.length) fire(dt); if (later.length) { const L = later; later = []; for (const q of L) if ((q.t -= dt) <= 0) carry(q.d, q.el, q.by, q.deep); else later.push(q); }
      if (ill.size) hold(dt); if ((acc += dt) >= BEAT) { beat(acc); acc = 0; } look.update(dt);
    },
    draw() { if (!g || !M.on) return; look.draw(g, winds, ill, status); },
    hud(c) { if (!M.on || options.icons === false) { look.words(g, c); return; } heads.length = 0; for (const u of ill) if (!u.dead && (u.vis ?? 1) > 0.4 && heads.length < 24) heads.push({ u, st: status(u) }); look.heads(g, c, heads); look.words(g, c); look.own(g, c, me); },
    save: () => ({ v: 1, me: Object.fromEntries(Object.entries(me).map(([k, [t, q]]) => [k, [Math.round(t * 10) / 10, q]])) }), load(d) { held = d && typeof d === 'object' ? d : null; },
  };
  Object.assign(M.cards, cardsOf(M)); for (const id in book.powers) act(id);
  return M;
}
const NONE: Record<string, { t: number; p: number }> = {};
