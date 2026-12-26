// The law in the world: people who saw it call it in, officers come from where they are, look for who was described to them, and can be lost, paid, bought or given up to.
// The rules are in rules.ts, the content in game/law.ts. Officers keep moving on paper while the player is far away, and are only put out where nobody sees it.
import type { Game, Module } from '../../src/api';
import * as pix from '../../src/pix';
import { menu, Row } from '../../src/menu';
import { fit, helpless, spawnFighter } from '../../src/humans';
import { angDiff, clamp, hyp, Rng, TAU } from '../../src/util';
import { ITEM } from '../../game/data';
import { describe, FITS, Law, match, seenLook, SMALL, words } from './rules';
import type { Act, Area, Call, Content, ForceDef, Goal, Hunt, LawDef, Line, Options, Seen, Station } from './types';
export * from './types'; export * from './rules';

const TICK = 0.25, COME = 52, GONE = 78, /** out of the picture */ UNSEEN = 34, RUN = 4.2, REACH = 1.9, /** seconds out of sight until they have to search */ LOST = 3, BORED = 100, NEARFACE = 9;
const SAYS: Record<Line, string[]> = { stop: ['A word, please.', 'You there. Hold on.'], arrest: ['Stop! You are coming with us.', 'Stay where you are!'], shoot: ['Drop it! Now!', 'Last chance!'], lost: ['Where did they go?', 'Lost them.'], found: ['There! That one!', 'That fits. Stop!'], bribed: ['I never saw you.'], honest: ['Did you just try to pay me off?'], desk: ['Yes? What is it?'], body: ['We have a body here.'] };
const CRY = ['Hello? Police? Come quickly!', 'I need an officer here!', 'Yes, I saw it. I can describe them.'], HUSH = ['Please, don’t.', 'All right, all right!'];
/** An officer on the books. There is a body only near the player. */
interface Cop { k: string; st: Station; i: number; squad: boolean; job: 'post' | 'go' | 'home'; x: number; y: number; lv: number; /** 0 to 1: how sure they are that it is you */ eye: number; sight: number; /** they know you, whatever you change in front of them */ lock: boolean; blind: number; leg: number; rest: number; sx: number; sy: number; st2: number; stuck: number; body: boolean; /** stands still and looks at you until this moment, after a warning */ halt?: number; car?: string; ride?: string }
interface Ride { id: string; x: number; y: number; force: string; eye: number; /** how near it came to the place it was sent to, and that place */ best: number; bx: number; by: number; /** seconds it has stood still */ still: number }

export function law(C: Content, opts: Options = {}) {
  const W = new Law(C, new Rng(Math.random())), R = new Rng(Math.random()), drive = () => opts.drive; let G!: any, slow = 0, stale = true, /** seconds in which anybody may simply be there: right after loading and after an arrest */ settle = 1, slower = 0, nextId = 1, downBy: string | null = null, /** on the way to the station, nothing else happens */ led = false;
  const cops = new Map<string, Cop>(), rides = new Map<string, Ride>(), done = new Set<number>(), timer = new Map<string, number>(), camps = new Map<string, any>();
  const S = () => W.S, now = () => G.day * 24 + G.hour, pl = () => G.player, coin = () => (ITEM[C.pay]?.name || C.pay).toLowerCase(), have = () => G.has(C.pay), charm = () => clamp(opts.charm?.(G) ?? 0), force = (id: string) => W.forces.get(id)!, side = (id: string) => 'law:' + id;
  const pidOf = (c: Cop) => `law:${c.st.id}:${c.i}:${S().gen[c.k] || 0}`, body = (c: Cop): any => (c.body ? G.person(pidOf(c)) : null), flat = (a: any, b: any) => hyp(a.x - b.x, a.y - b.y), level = (o: any) => o?.lv || 0, up = (o: any) => !!o && !o.dead && !o.yield && o.m !== 'down' && o.m !== 'run' && o.m !== 'sleep' && !helpless(o);
  const say = (o: any, f: ForceDef, what: Line, t = 3) => { if (!o || o.say) return; o.say = { text: R.pick(f.says?.[what] || SAYS[what]), t }; G.sound.play(what === 'shoot' || what === 'arrest' || what === 'found' ? 'man.spot' : 'man.chat', { x: o.x, y: o.y, pitch: o.pitch }); };

  // ---------- where, and who answers there ----------
  function areaAt(x: number, y: number): Area | null {
    const a = W.area(x, y, G.world.land.districtAt(x, y)?.id), f = opts.force?.(G, x, y); if (f === undefined) return a; if (!f) return null; return a?.force === f ? a : W.areasOf(f).find((q) => q.at && hyp(q.at.x - x, q.at.y - y) < q.at.r) || W.areasOf(f)[0] || null;
  }
  const here = () => areaAt(pl().x, pl().y);

  // ---------- how the player looks, and who sees it ----------
  const armed = () => { const p = pl(); return !!p.weapon && p.ready > 0.5; };
  function looks(d: number, f?: string, knows = false): Seen { const p = pl(), g = G.flags, l = g.guise && g.guiseLook ? { ...p.look, ...g.guiseLook } : p.look, v = p.vehicle; return { ...seenLook(l), armed: armed(), masked: !!opts.masked?.(l), near: d < NEARFACE || knows, guise: !!f && g.guise === side(f), ...(v ? { closed: !!v.closed, car: { uid: v.uid, kind: v.kind, name: v.name } } : {}) }; }
  const light = () => clamp(1 - G.night * 0.68 * (1 - G.litK * 0.9)) * (1 - G.weather.fog * 0.45) * (1 - G.weather.rain * 0.15);
  /** 0 to 1: how clearly this person can see the player */
  function clear(o: any, wide = 1.15): number {
    const p = pl(); if (!up(o) || level(o) !== level(p) || p.down || p.unseen > 0) return 0; const d = flat(o, p), far = (p.vehicle ? 34 : 24) * light() * (p.crouch ? 0.62 : 1) * (1 - clamp(G.stat('unseen') / 100, 0, 0.6)); if (d > far) return 0; if (d > 2 && Math.abs(angDiff(o.a, Math.atan2(p.y - o.y, p.x - o.x))) > wide) return 0;
    if (!G.world.ray(o.x, o.y, p.x, p.y) || (G.atmos && G.atmos.clear(o.x, o.y, p.x, p.y) < clamp(0.2 + d * 0.02))) return 0; return clamp(1.15 - d / far, 0.15, 1);
  }
  const copOf = (o: any): Cop | undefined => (typeof o?.law === 'string' ? cops.get(o.law) : undefined);
  /** Who sees a spot now. Officers are always asked, the rest can come from the game. */
  function saw(x: number, y: number, loud = false): string[] {
    const ok = (o: any) => { const d = hyp(o.x - x, o.y - y); return up(o) && level(o) === G.world.level && (d < 3.5 || (d < 24 * light() && (loud || Math.abs(angDiff(o.a, Math.atan2(y - o.y, x - o.x))) < 1.9) && G.world.ray(o.x, o.y, x, y))); }, L = (G.people as any[]).filter((o) => (copOf(o) || (!opts.witnesses && o.mode !== 'follow' && !o.hostile && !o.mad && (!o.fi || !o.side || (o.side === 'player' && !o.order) || o.side === 'folk' || paid(o.side)))) && ok(o)).map((o) => o.pid);
    return opts.witnesses ? [...new Set([...L, ...opts.witnesses(G, x, y)])] : L;
  }
  /** a group's people only call the law when it is theirs */
  const paid = (s?: string) => !!s && Object.values(S().bought).some((b) => W.buyer(b.by)?.side === s);

  // ---------- crimes and calls ----------
  /** The player did something. Whoever sees it may report it; nobody else ever knows. Returns the witnesses. */
  function commit(crime: string, o: { x?: number; y?: number; against?: string; loud?: boolean; seenBy?: string[] } = {}): string[] {
    const x = o.x ?? pl().x, y = o.y ?? pl().y, a = areaAt(x, y), def = W.crimes.get(crime); if (!def) return []; G.bus.emit('law.crime', { crime, x, y, area: a?.id }); if (!a?.force || (W.mine(a.force) && def.weight < SMALL)) return [];
    const id = nextId++; if (!W.has('witnesses')) { book([{ id, crime, against: o.against }], a, x, y, level(pl()), W.has('descriptions') ? describe(looks(20, a.force)) : null, false); return []; }
    const L = o.seenBy || saw(x, y, o.loud), out: string[] = [];
    for (const pid of L) {
      const w: any = G.person(pid), cop = copOf(w); if (!w || (cop && cop.st.force !== a.force)) continue; const knows = !cop && !!opts.knows?.(G, pid), d = w ? flat(w, pl()) : 5, desc = describe(looks(d, a.force, knows)); if (cop) { cop.eye = 1; cop.lock = true; }
      const old = S().calls.find((c) => c.pid === pid); if (old) { old.crimes.push({ id, crime, against: o.against }); old.desc = { ...old.desc, ...desc }; old.x = x; old.y = y; out.push(pid); continue; }
      if (!cop && (opts.tells?.(G, pid) === false || !R.ch((opts.calls?.(G, pid) ?? 1) * (1 - charm() * 0.4)))) continue; const run = !cop && C.call === 'foot', to = run ? nearestHelp(w, a.force) : null;
      S().calls.push({ pid, crimes: [{ id, crime, against: o.against }], area: a.id, x, y, lv: level(pl()), desc, t: cop ? 0 : -1.2, need: cop ? 0.8 : to ? clamp(flat(w, to) / 3.6, 4, 60) : C.secs ?? 6, cop: !!cop }); out.push(pid);
      if (to) { w.lawMode = w.mode; Object.assign(w, { mode: 'flee', tx: to.x, ty: to.y }); }
    }
    if (out.length) G.bus.emit('law.seen', { crime, by: out }); return out;
  }
  function nearestHelp(o: any, f: string) { const L: any[] = [...C.stations.filter((s) => s.force === f && !s.from).map((s) => ({ x: s.x + (s.out?.x ?? 0), y: s.y + (s.out?.y ?? 0) })), ...[...cops.values()].filter((c) => c.st.force === f && !c.squad && !S().out[c.k])]; return L.sort((a, b) => flat(a, o) - flat(b, o))[0] || null; }
  /** a crime reaches the books, and somebody sets out */
  function book(L: Call['crimes'], a: Area, x: number, y: number, lv: number, desc: any, cop: boolean, cold = false) {
    const f = a.force!, h = now(); let any = false; for (const e of L) if (!done.has(e.id)) { done.add(e.id); if (W.book(a.id, e.crime, h, desc, { against: e.against })) { any = true; G.bus.emit('law.report', { crime: e.crime, area: a.id, desc }); } } if (desc) W.learn(a.id, desc);
    if (cold) { if (!S().hunt) begin(a, x, y, lv, true); return; } if (any && !cop) { G.ui.toast(`${force(f).name} know${W.has('descriptions') && desc ? ': ' + words(desc) : ' about it'}`, 'phone'); G.sound.play('man.chat', { x, y }); } if (!any && L.length) return; if (W.tier(f, W.heat(a.id)) < 0) return;
    const H = S().hunt; if (!H || H.cold) begin(a, x, y, lv); else if (H.force === f && H.phase !== 'chase') Object.assign(H, { x, y, lv, vx: 0, vy: 0, phase: 'go', there: false, gone: 0, left: search(H) });
  }
  const search = (H: { force: string }) => W.tierDef(H.force, W.worst(H.force).heat)?.search ?? 30;
  function begin(a: Area, x: number, y: number, lv: number, cold = false) { const H: Hunt = { area: a.id, force: a.force!, phase: 'go', x, y, lv, vx: 0, vy: 0, gone: 0, left: 0, ran: 0, cold }; H.left = cold ? 30 : search(H); S().hunt = H; S().met[a.force!] = 1; G.bus.emit('law.chase', { force: a.force, area: a.id, cold }); }
  /** Somebody is on the phone, or on their way. */
  function calls(d: number) {
    const L = S().calls; for (const c of [...L]) {
      const o: any = G.person(c.pid), cop = copOf(o), p = pl(); if (o && !up(o)) { drop(c, 'stopped'); continue; } const a = C.areas.find((q) => q.id === c.area); if (!a) { drop(c, 'stopped'); continue; }
      if (o && !cop) { if (G.t - (o.hurtT ?? -99) < 0.6) { c.t = Math.min(c.t, 0); continue; } if (p.ready > 0.5 && p.weapon && level(o) === level(p) && flat(o, p) < 7 && Math.abs(angDiff(p.a, Math.atan2(o.y - p.y, o.x - p.x))) < 0.4 && C.call !== 'foot') { if (!o.say && R.ch(d * 2)) o.say = { text: R.pick(HUSH), t: 2 }; continue; } }
      c.t += d; if (o && !cop && !c.said && c.t > 0) { c.said = true; o.say = { text: R.pick(CRY), t: 3 }; } if (c.t < c.need) continue; drop(c, null); book(c.crimes, a, c.x, c.y, c.lv, W.has('descriptions') ? c.desc : null, c.cop, c.cold); if (!c.crimes.length && !c.cold) { const w = (S().wanted[a.id] ||= { heat: 0, fine: 0, list: [], desc: c.desc, at: now() }); w.heat = Math.max(w.heat, force(a.force!).tiers[0].from); if (!S().hunt) begin(a, c.x, c.y, c.lv); }
    }
  }
  function drop(c: Call, why: string | null) { const L = S().calls, i = L.indexOf(c); if (i >= 0) L.splice(i, 1); const o: any = G.person(c.pid); if (o?.lawMode !== undefined) { if (o.mode === 'flee') o.mode = o.lawMode; delete o.lawMode; } if (why) G.bus.emit('law.silenced', { pid: c.pid, how: why }); }
  const hush = (c: Call) => Math.max(3, Math.ceil(c.crimes.reduce((n, e) => n + (W.crimes.get(e.crime)?.fine || 0), 0) * 0.4));

  // ---------- laws ----------
  function laws(d: number) {
    const a = here(); if (!a?.force || !W.has('laws')) return; for (const l of C.laws || []) { if (!l.when || !W.stands(l, a.id) || S().hunt) { timer.delete(l.id); continue; } if (!l.when(G)) { const t = (timer.get(l.id) || 0) - d; if (t > 0) timer.set(l.id, t); else timer.delete(l.id); continue; }
      const c = [...cops.values()].find((q) => q.st.force === a.force && clear(body(q)) > 0); if (!c) continue; const t = (timer.get(l.id) || 0) + d; timer.set(l.id, t); c.halt = G.t + 0.6; const o = body(c); if (t === d) { o.say = { text: l.warn || l.name + '. You know the rule.', t: 3.5 }; G.sound.play('man.chat', o); } o.a = Math.atan2(pl().y - o.y, pl().x - o.x); if (t > (l.grace ?? 4)) { timer.delete(l.id); commit(l.crime, { seenBy: [pidOf(c)] }); } }
  }

  // ---------- officers ----------
  const post = (c: Cop) => { const s = c.st, L = s.posts, q = L?.length ? L[c.i % L.length] : { x: Math.cos(c.i * 2.4) * 2.5, y: Math.sin(c.i * 2.4) * 2.5 }; return { x: s.x + q.x, y: s.y + q.y, a: (q as any).a ?? c.i * 2.4 }; }, beat = (c: Cop) => (W.has('beats') && !c.squad ? c.st.beats?.[c.i] : undefined);
  function staff() { cops.clear(); rides.clear(); camps.clear(); for (const s of C.stations) for (let i = 0; i < s.staff; i++) { const c: Cop = { k: s.id + ':' + i, st: s, i, squad: s.from !== undefined && s.from > 0, job: 'post', x: 0, y: 0, lv: 0, eye: 0, sight: 0, lock: false, blind: 0, leg: 0, rest: 0, sx: 0, sy: 0, st2: 0, stuck: 0, body: false }, b = beat(c), at = b ? b[(c.leg = (G.day + Math.floor(G.hour)) % b.length)] : post(c); c.x = at.x; c.y = at.y; const w = S().away.find((q) => q.k === c.k); if (w) Object.assign(c, { job: w.job, x: w.x, y: w.y, lv: w.lv }); cops.set(c.k, c); } }
  /** everybody of a force shares one, so the engine lets them stand among people without being strangers to fight */
  const stub = (c: Cop) => { let q = camps.get(c.st.id); if (!q) camps.set(c.st.id, (q = { id: 'law:' + c.st.id, side: side(c.st.force), name: c.st.name, x: c.st.x, y: c.st.y, r: 0, alarms: [], open: true, clear: true, mem: new Set(), mood: 'calm', deaths: 0, choked: 0, n: 0, n0: 0, seen: 0, wary: 0, dark: false, alarmCut: true, quiet: true, bellT: 0, callT: 0, runner: null, knownX: 0, knownY: 0 })); return q; };
  const kitOf = (c: Cop, act?: Act) => { const f = force(c.st.force), L = c.st.kits || (act === 'shoot' && f.armed) || f.kits; return L[c.i % L.length]; };
  const hidden = (x: number, y: number, lv: number) => settle > 0 || lv !== G.world.level || hyp(x - pl().x, y - pl().y) > UNSEEN || !G.world.ray(pl().x, pl().y, x, y);
  function put(c: Cop) {
    const L = c.st.looks || force(c.st.force).looks, o = spawnFighter(G, { pid: pidOf(c), x: c.x, y: c.y, lv: c.lv, side: side(c.st.force), camp: stub(c), look: L[c.i % L.length], kit: kitOf(c, act(c.st.force)), tough: c.st.tough ?? 1.2, nerve: 0.8 }); if (!o) return; o.law = c.k; c.x = o.x; c.y = o.y; c.body = true; if (c.job === 'post') { const q = post(c); o.a = q.a; o.post = beat(c) ? undefined : q; }
  }
  function take(c: Cop) { const o = body(c); if (o) { c.x = o.x; c.y = o.y; c.lv = level(o); G.removePerson(o.pid); } c.body = false; c.sight = 0; }
  /** walk there, over the stairs if need be */
  function send(c: Cop, o: any, x: number, y: number, lv: number, sp: number, r = 0.8) { if (o.m === 'fight' && o.mad) return; if (!o.mad && (o.m === 'look' || o.m === 'search')) { o.m = 'idle'; o.sus = 0; } if (level(o) === G.world.level) { if (o.mode === 'walk') o.mode = 'stand'; o.order = { k: 'go', x, y, lv, sp, r }; } else Object.assign(o, { mode: 'walk', tx: x, ty: y, tl: lv, pace: sp, order: undefined }); }
  const act = (f: string): Act | undefined => { const H = S().hunt; return H && H.force === f && !H.cold ? W.tierDef(f, W.worst(f).heat)?.act : undefined; };
  /** Whom the officers of this force are looking for around here: a description, and how sure they have to be. */
  function wanted(f: string): { desc: any; bounty: boolean } | null { const H = S().hunt, a = here(); if (H && H.force === f && !H.cold) return { desc: S().wanted[H.area]?.desc || S().wanted[a?.id || '']?.desc || null, bounty: false }; if (!a || a.force !== f) return null; const w = S().wanted[a.id]; if (w && W.tier(f, w.heat) >= 0) return { desc: w.desc, bounty: false }; return S().bounty[f] ? { desc: { face: true }, bounty: true } : null; }
  const fits = (d: any, s: Seen) => (W.has('descriptions') ? match(d, s) : 1);
  function watch(c: Cop, o: any, d: number) {
    const H = S().hunt, on = !!H && H.force === c.st.force && c.job === 'go', p = pl(); c.sight = c.blind > 0 ? 0 : clear(o, on ? 1.9 : 1.15); c.blind = Math.max(0, c.blind - d); if (!c.sight) { c.eye = Math.max(0, c.eye - d * 0.3); if (c.eye < 0.15) c.lock = false; return; } if (c.lock) { c.eye = 1; return; }
    const w = wanted(c.st.force); let m = 0; if (w) m = fits(w.desc, looks(flat(o, p), c.st.force)); else if (H?.cold && H.force === c.st.force && hyp(H.x - p.x, H.y - p.y) < 12) m = p.drag ? 1 : armed() ? 0.7 : 0; if (m >= FITS) c.eye = Math.min(1, c.eye + c.sight * m * d * (on ? 2.2 : 0.75) * (p.run > 0.5 ? 1.5 : 1)); else c.eye = Math.max(0, c.eye - d * 0.2); if (c.eye >= 1) c.lock = true; if (!on && m >= FITS && c.eye > 0.2) { c.halt = G.t + 0.8; o.a = Math.atan2(p.y - o.y, p.x - o.x); } // a second look
  }
  /** One officer for a quarter of a second. */
  function cop(c: Cop, d: number) {
    const H = S().hunt, on = c.job === 'go' && !!H && H.force === c.st.force, out = S().out[c.k], p = pl(); if (out) { const o = c.body && G.person(pidOf(c)); if (o && up(o)) delete S().out[c.k]; else { if (!o) c.body = false; return; } }
    let o = body(c); if (!o) c.sight = 0; if (c.body && !o) { if (G.flags.fgone?.[pidOf(c)]) { W.lose(c.k, c.st.force, now(), 8); c.job = 'post'; c.body = false; return; } c.body = false; } if (o?.dead) return; if (o) { if (flat(o, c) < 0.1) c.stuck += d; else c.stuck = 0; c.x = o.x; c.y = o.y; c.lv = level(o); o.camp.provoked = false; }
    if (c.car) { const q = drive()?.at(G, c.car); if (q) { c.x = q.x; c.y = q.y; } return; } if (c.job === 'go' && !on) { c.job = 'home'; c.eye = 0; c.lock = false; }
    // where to
    const b = beat(c); let x: number, y: number, lv = 0, sp = 2.4, r = 0.8;
    // the player drives away, did so when last seen, or is wanted somewhere far off: run back to the car
    const ride = on && c.ride && (H!.phase === 'chase' ? Math.abs(p.vehicle?.speed || 0) > 4 && hyp(p.x - c.x, p.y - c.y) > 25 : hyp(H!.vx, H!.vy) >= 5 || hyp(H!.x - c.x, H!.y - c.y) > 60) ? drive()?.at(G, c.ride) : null;
    if (ride) { x = ride.x; y = ride.y; sp = 4.6; if (o?.mad) calm(o); if (hyp(x - c.x, y - c.y) < 3) { take(c); c.car = c.ride; return; } }
    else if (on) { const known = H!.phase === 'chase' || H!.phase === 'go'; if (known) { const real = c.sight > 0 && c.eye >= 1; x = real ? p.x : H!.x; y = real ? p.y : H!.y; lv = real ? level(p) : H!.lv; sp = H!.phase === 'chase' ? 4.6 : RUN; r = real ? 1.1 : 1.6; if (!real && H!.phase === 'go' && hyp(x - c.x, y - c.y) < 7 && lv === c.lv) { H!.there = true; H!.phase = 'search'; } }
      else { if (!c.st2 || (c.st2 -= d) <= 0 || hyp(c.sx - c.x, c.sy - c.y) < 1.4 || c.stuck > 2.5) { const k = clamp(1 - H!.left / Math.max(1, search(H!))), far = 5 + k * 26, a = c.i * 2.4 + R.r(-1.1, 1.1) + H!.gone * 0.07, w = G.world.at(H!.lv, () => G.world.slide(H!.x + clamp(H!.vx * 2, -9, 9) + Math.cos(a) * far * R.r(0.5, 1), H!.y + clamp(H!.vy * 2, -9, 9) + Math.sin(a) * far * R.r(0.5, 1), 0.35)); c.sx = w.x; c.sy = w.y; c.st2 = 9; c.stuck = 0; } x = c.sx; y = c.sy; lv = H!.lv; sp = 2.9; if (hyp(H!.x - c.x, H!.y - c.y) < 14) H!.there = true; else if (!H!.there) sp = RUN; } }
    else if (c.job === 'home' && c.ride && rides.has(c.ride)) { const q = drive()!.at(G, c.ride); if (!q) { c.ride = undefined; return; } x = q.x; y = q.y; if (hyp(x - c.x, y - c.y) < 3) { take(c); c.car = c.ride; return; } }
    else if (b && !(c.job === 'home' && hyp(b[c.leg].x - c.x, b[c.leg].y - c.y) > 60 && !o)) { if (c.job === 'home') { let m = 1e9; b.forEach((q, i) => { const k = hyp(q.x - c.x, q.y - c.y); if (k < m) { m = k; c.leg = i; } }); c.job = 'post'; } const q = b[c.leg]; if (hyp(q.x - c.x, q.y - c.y) < 1.3 || c.stuck > 6) { c.stuck = 0; c.leg = (c.leg + 1) % b.length; c.rest = R.r(1, 5); } ({ x, y } = b[c.leg]); sp = 1.35; if ((c.rest -= d) > 0) { x = c.x; y = c.y; } }
    else { const q = b ? b[c.leg] : post(c); x = q.x; y = q.y; sp = c.job === 'post' ? 1.6 : 2.6; if (c.job === 'home' && hyp(x - c.x, y - c.y) < 1.5) c.job = 'post'; }
    // on paper, or in the flesh
    if (!o) { const q = hyp(x - c.x, y - c.y), n = Math.min(q, sp * d); if (q > 0.01) { const nx = c.x + ((x - c.x) / q) * n, ny = c.y + ((y - c.y) / q) * n; if (hyp(nx - p.x, ny - p.y) > UNSEEN || hidden(nx, ny, c.lv)) { c.x = nx; c.y = ny; } } if (c.squad && c.job === 'post') return; if (hyp(c.x - p.x, c.y - p.y) < COME && hidden(c.x, c.y, c.lv)) put(c); return; }
    if (flat(o, p) > GONE || (c.squad && c.job === 'post' && hidden(o.x, o.y, c.lv))) { take(c); return; } watch(c, o, d); if (o.mad) { if (!H || H.force !== c.st.force) calm(o); else if (c.job !== 'go') c.job = 'go'; }
    if (c.halt! > G.t && c.job === 'post') { x = c.x; y = c.y; } if (c.job === 'post' && !b) { o.order = undefined; o.post = post(c); if (level(o) !== G.world.level && o.mode === 'walk') o.mode = 'stand'; } else send(c, o, x, y, lv, sp, r);
    if (on && !ride && c.lock && c.sight > 0 && H!.phase === 'chase') reach(c, o, H!);
  }
  const calm = (o: any) => { o.mad = false; o.sus = 0; if (o.m === 'fight' || o.m === 'search') o.m = 'idle'; o.tgt = null; };
  /** An officer who sees the player and knows who it is. */
  function reach(c: Cop, o: any, H: Hunt) {
    const p = pl(), f = force(H.force), a = act(H.force); if (a === 'shoot') { const k = kitOf(c, a); if (o.kit !== k) { o.kit = k; o.weapon = undefined; fit(G, o); } if (!o.mad) { say(o, f, 'shoot'); o.mad = true; o.sus = 1; } return; } if (o.mad && G.t - p.hurtT > 6 && G.t - (o.hurtT ?? -99) > 5) calm(o);
    if (H.ran > 0 || G.ui.screen || p.down || p.anim.k !== 'none' && p.anim.k !== 'idle' || flat(o, p) > REACH + (p.vehicle ? 1.3 : 0) || (p.vehicle && Math.abs(p.vehicle.speed) > 1)) return; stopped(c);
  }

  // ---------- the hunt ----------
  const onIt = (f: string) => [...cops.values()].filter((c) => c.job === 'go' && c.st.force === f);
  function hunt(d: number) {
    const L = [...cops.values()], p = pl(); let H = S().hunt; const a = here(); // somebody knows you
    const see = L.find((c) => c.lock && c.sight > 0 && (!H || H.force === c.st.force)) || [...rides.values()].find((r) => r.eye >= 1 && (!H || H.force === r.force)); const f = see && ('st' in see ? see.st.force : see.force);
    if (see && f && a?.force === f && (H || wanted(f))) { const seen = looks('st' in see ? flat(body(see) || see, p) : 12, f); if (!H) { const w = wanted(f)!; if (w.bounty) { const q = (S().wanted[a.id] ||= { heat: 0, fine: 0, list: [], desc: null, at: now() }); q.heat = Math.max(q.heat, force(f).tiers[0].from); } begin(a, p.x, p.y, level(p)); H = S().hunt!; } if (H!.cold) { H!.cold = false; book([{ id: nextId++, crime: 'murder' }], a, p.x, p.y, level(p), describe(seen), true); H = S().hunt!; }
      if (H!.phase !== 'chase') { H!.phase = 'chase'; H!.left = search(H!); if (H!.gone > 1 || !H!.there) say('st' in see ? body(see) : null, force(f), 'found'); G.bus.emit('law.spotted', { force: f }); } const k = Math.max(0.05, H!.gone + d); H!.vx = clamp((p.x - H!.x) / k, -30, 30); H!.vy = clamp((p.y - H!.y) / k, -30, 30); Object.assign(H!, { x: p.x, y: p.y, lv: level(p), gone: 0, there: true }); W.learn(H!.area, describe(seen)); if (S().wanted[a.id] && a.id !== H!.area) W.learn(a.id, describe(seen)); }
    else if (H) { H.gone += d; if (H.phase === 'chase' && H.gone > LOST) { H.phase = 'search'; H.left = search(H); for (const c of onIt(H.force)) { const o = body(c); c.st2 = 0; c.lock = false; c.eye = 0; if (o) calm(o); } const o = onIt(H.force).map(body).find(up); say(o, force(H.force), 'lost'); G.bus.emit('law.search', { force: H.force, x: H.x, y: H.y }); } if (H.phase === 'go' && H.gone > 90) H.phase = 'search'; if (H.phase === 'search' && (H.there || H.gone > 40)) H.left -= d; if (H.left <= 0 || H.gone > 300) { end('lost'); return; } }
    if (!H) return; H.ran = Math.max(0, H.ran - d);
    // who comes
    const n = H.cold ? 2 : W.tierDef(H.force, W.worst(H.force).heat)?.n || 1, ti = W.tier(H.force, W.worst(H.force).heat), on = onIt(H.force); if (on.length < n) { const free = L.filter((c) => c.st.force === H!.force && c.job !== 'go' && !S().out[c.k] && (!c.squad || ti >= c.st.from!)).sort((q, r) => +r.squad * +(ti >= 0) - +q.squad || flat(q, H!) - flat(r, H!)); const keep = free.find((c) => !c.squad && c.st.desk && !beat(c)); const go = free.filter((c) => c !== keep || free.length === 1).slice(0, n - on.length); for (const c of go) { c.job = 'go'; c.st2 = 0; c.eye = Math.max(c.eye, 0); } if (go.length && drive()) motor(go, H, ti); }
  }
  /** The chase is over. how: lost, paid, bribed, talked, caught, off. */
  function end(how: string) { const H = S().hunt; if (!H) return; S().hunt = null; for (const c of cops.values()) { const o = body(c); if (c.st.force !== H.force) continue; c.lock = false; c.eye = 0; if (c.job === 'go') c.job = 'home'; if (o) calm(o); if (how !== 'lost') c.blind = how === 'off' ? 0 : 20; } G.bus.emit('law.lost', { force: H.force, how }); if (how === 'lost' && !H.cold) { const w = S().wanted[H.area]; G.ui.toast(w ? 'They gave up. They still look for: ' + (words(w.desc) || 'you') : 'They gave up', 'eye'); } }

  // ---------- by car, when the game has a module for it ----------
  function motor(L: Cop[], H: Hunt, tier: number) { const far = L.filter((c) => hyp(c.x - H.x, c.y - H.y) > 60 && !c.body && !c.ride); while (far.length) { const g = far.splice(0, 4), c = g[0], id = `law:${c.st.id}:car${nextId++}`; const f = force(c.st.force); if (!drive()!.send(G, { id, force: f.id, tier: Math.max(0, tier), seats: g.length, x: c.x, y: c.y, car: f.car }, goal(H, 'go', false, false))) return; const q = drive()!.at(G, id); rides.set(id, { id, x: q?.x ?? c.x, y: q?.y ?? c.y, force: f.id, eye: 0, best: 1e9, bx: H.x, by: H.y, still: 0 }); /* home is the spot on the street it left from: the station itself can stand far from the road */ for (const q of g) q.car = q.ride = id; } }
  const goal = (H: Hunt, mode: Goal['mode'], lead: boolean, contact: boolean): Goal => ({ mode, x: H.x, y: H.y, vx: H.vx, vy: H.vy, lead, contact });
  function cars(d: number) {
    const D = drive(); if (!D) return; const H = S().hunt, p = pl(); let first = true; for (const r of [...rides.values()]) {
      for (const c of cops.values()) if (c.ride === r.id) { if (S().out[c.k] || (c.job === 'post' && !c.car)) c.car = c.ride = undefined; else if (c.job === 'post') c.job = 'home'; } // nobody waits for the dead, or for somebody who walks a round again
      const q = D.at(G, r.id), crew = [...cops.values()].filter((c) => c.ride === r.id), inside = crew.filter((c) => c.car === r.id); if (q && !crew.length && hyp(q.x - p.x, q.y - p.y) < 100) { D.steer(G, r.id, { mode: 'wait', x: q.x, y: q.y, vx: 0, vy: 0, lead: false, contact: false }); continue; } // no driver left: it stays where it is until nobody looks
      if (!q || !crew.length) { if (q) D.recall(G, r.id); for (const c of crew) { c.car = c.ride = undefined; } rides.delete(r.id); continue; }
      const on = !!H && H.force === r.force, s = on && inside.length ? clamp(D.sees?.(G, r.id) ?? 0) : 0, m = s ? fits(wanted(r.force)?.desc, looks(s > 0.7 ? 5 : 14, r.force)) : 0; if (s && (r.eye >= 1 || m >= FITS)) r.eye = Math.min(1, r.eye + s * d * 2.2); else if (!s) r.eye = Math.max(0, r.eye - d / LOST);
      const gap = hyp(q.x - p.x, q.y - p.y), slowP = !p.vehicle || Math.abs(p.vehicle.speed) < 1.5; const off = on ? hyp(q.x - H!.x, q.y - H!.y) : 0, foot = on && (H!.phase === 'chase' ? slowP : hyp(H!.vx, H!.vy) < 5); r.still = q.stopped ? r.still + d : 0; if (on && hyp(H!.x - r.bx, H!.y - r.by) > 12) Object.assign(r, { best: 1e9, bx: H!.x, by: H!.y }); r.best = Math.min(r.best, off || 1e9);
      // the road does not go there: stop where it comes closest and walk the rest
      const here = foot && inside.length > 0 && off > 11 && off < 45 && (r.still > 1.5 || off > r.best + 2);
      if (on && inside.length && q.stopped && ((H!.phase === 'chase' && gap < 24 && slowP) || (q.boxed || 0) > 1.5 || (H!.phase === 'search' && off < 24 && foot) || here)) { if (H!.phase === 'go' && off < 24) { H!.there = true; H!.phase = 'search'; } inside.forEach((c, i) => { c.car = undefined; const h = q.a || 0, a = h + (Math.cos(h) * (H!.y - q.y) - Math.sin(h) * (H!.x - q.x) > 0 ? 1.57 : -1.57), l = 1.2 - i * 0.9, w = G.world.at(0, () => G.world.slide(q.x + Math.cos(a) * 1.7 + Math.cos(h) * l, q.y + Math.sin(a) * 1.7 + Math.sin(h) * l, 0.3)); /* on the side they have to go, or the car is in their way */ Object.assign(c, { x: w.x, y: w.y, lv: 0, st2: 0 }); if (hyp(c.x - p.x, c.y - p.y) < COME) put(c); if (r.eye >= 1) { c.eye = 1; c.lock = true; } }); continue; }
      if (on && !inside.length && H!.phase === 'chase' && p.vehicle && !slowP && gap > 25) for (const c of crew) { const o = body(c); if (hyp(c.x - q.x, c.y - q.y) < 9 && !o?.mad) { take(c); c.car = r.id; } }
      if (on && inside.length && H!.phase === 'go' && r.eye < 1 && q.stopped && off < 24) { H!.there = true; H!.phase = 'search'; } // nobody is where the call came from
      const slow = on && (H!.phase === 'chase' || !foot) && inside.length > 0 && crew.some((c) => !c.car && hyp(c.x - q.x, c.y - q.y) < 12); // the others are still running to the doors
      const full = crew.filter((c) => c.car === r.id).length; if (!on && full === crew.length && q.stopped && hyp(q.x - r.x, q.y - r.y) < 14) { D.recall(G, r.id); rides.delete(r.id); for (const c of crew) { c.car = c.ride = undefined; c.job = 'home'; } continue; }
      D.steer(G, r.id, on && full && !here && !slow ? goal(H!, H!.phase, first, r.eye >= 1 && s > 0) : !on && full === crew.length ? { mode: 'home', x: r.x, y: r.y, vx: 0, vy: 0, lead: false, contact: false } : { mode: 'wait', x: q.x, y: q.y, vx: 0, vy: 0, lead: false, contact: false }); first = false;
    }
  }

  // ---------- bodies nobody saw fall ----------
  function find() { const p = pl(); if (!W.has('bodies') || S().hunt) return; for (const b of G.bodies as any[]) { if (!b.lawful || b.lawSeen || b.hid || hyp(b.x - p.x, b.y - p.y) > 70) continue; const a = areaAt(b.x, b.y); if (!a?.force) continue; for (const o of G.people as any[]) { const c = copOf(o); if (!up(o) || (!c && (o.mode === 'follow' || o.hostile || (o.fi && o.side !== 'player' && o.side !== 'folk') || opts.tells?.(G, o.pid) === false)) || flat(o, b) > 9 || !G.world.ray(o.x, o.y, b.x, b.y)) continue; b.lawSeen = 1; if (c) { say(o, force(a.force), 'body'); begin(a, b.x, b.y, level(b), true); } else S().calls.push({ pid: o.pid, crimes: [], area: a.id, x: b.x, y: b.y, lv: level(b), desc: {}, t: -1, need: C.secs ?? 6, cop: false, cold: true }); G.bus.emit('law.body', { pid: b.pid, by: o.pid }); return; } } }
  /** With money on your head everybody is an officer, for a moment. */
  function headhunt() { const a = here(), p = pl(); if (!a?.force || !W.has('bounties') || !S().bounty[a.force] || S().hunt || S().calls.length || p.vehicle?.closed || opts.masked?.(p.look)) return; for (const pid of saw(p.x, p.y)) { const o: any = G.person(pid); if (copOf(o) || flat(o, p) > 7 || opts.tells?.(G, pid) === false || !R.ch(0.12)) continue; S().calls.push({ pid, crimes: [], area: a.id, x: p.x, y: p.y, lv: level(p), desc: describe(looks(5, a.force)), t: -0.5, need: C.secs ?? 6, cop: false }); return; } }

  // ---------- ways out ----------
  const pay = (n: number) => { G.give(C.pay, -n); G.sound.play('ui.ok'); }, price = (n: number) => `${n}`, poor = () => 'Not enough ' + coin();
  function settleUp(f: string) { const n = W.fine(f, charm()); if (have() < n) return false; pay(n); W.clear(f); end('paid'); G.ui.toast(`Settled with ${force(f).name}`, 'coin'); G.bus.emit('law.paid', { force: f, n }); return true; }
  /** The screen when they have you. */
  function stopped(c: Cop | null, gaveUp = false) {
    const H = S().hunt!, f = H.force, F = force(f), w = () => S().wanted[H.area], a = act(f), o = c && body(c); let did = false, bribed = false; for (const q of onIt(f)) { const b = body(q); if (b) calm(b); } say(o, F, a === 'stop' ? 'stop' : 'arrest'); const over = (then: () => void) => { did = true; G.ui.close(); then(); };
    const what = () => (w()?.list || []).map((e) => (W.crimes.get(e.id)?.name || e.id) + (e.n > 1 ? ' x' + e.n : '')).join(', ') || (S().bounty[f] ? 'There is money on your head' : 'You fit a description'), straight = c ? W.straight(f, c.i + c.st.id.length * 5) : false;
    const rows = (): Row[] => { const n = W.fine(f, charm()), b = W.bribe(f, charm()), L: Row[] = []; if (W.payable(f)) L.push({ label: 'Pay the fine', note: 'Settles it with all of them', icon: 'coin', right: price(n), off: have() < n ? poor() : undefined, go: () => over(() => settleUp(f)) });
      if (W.has('arrest') && (a !== 'stop' || have() < n)) L.push({ label: 'Go along quietly', note: jailNote(f), icon: 'lock', go: () => over(() => arrest(f)) });
      if (W.has('bribes')) L.push({ label: 'Slip them something', note: bribed ? 'Not this one' : straight ? 'This one stands very straight' : 'This one looks at your pockets', icon: 'people', right: price(b), off: bribed ? 'They will not take it' : have() < b ? poor() : undefined, go: () => { if (straight) { bribed = true; W.book(H.area, 'bribery', now(), null); if (o) o.say = undefined; say(o, F, 'honest'); G.sound.play('ui.no'); return; } over(() => { pay(b); delete S().wanted[H.area]; say(o, F, 'bribed'); end('bribed'); G.bus.emit('law.bribe', { force: f, n: b }); }); } });
      if (W.has('talking') && opts.charm && !gaveUp) { const k = clamp(charm() * (1.1 - (w()?.heat || 0) / 90)); L.push({ label: 'Talk your way out', note: k > 0.6 ? 'They want to believe you' : k > 0.25 ? 'It might work' : 'You would need a miracle', icon: 'eye', off: H.tried ? 'They have heard enough' : undefined, go: () => { H.tried = true; if (R.ch(k)) over(() => { const q = w(); if (q) { q.heat = 0.01; q.desc = null; } end('talked'); G.bus.emit('law.talked', { force: f }); }); else G.ui.toast('They are not convinced', 'eye'); } }); }
      L.push({ label: gaveUp ? 'Changed your mind' : 'Run for it', note: 'They will like you less', icon: 'boot', go: () => over(run) }); return L; };
    const run = () => { W.book(H.area, 'resist', now(), null); H.ran = 4; const T = W.tierDef(f, W.worst(f).heat); if (T) say(o, F, T.act); G.bus.emit('law.resist', { force: f }); }; G.ui.open(menu(G, { id: 'law.stop', title: F.name, purse: () => have() + ' ' + coin(), text: () => what() + '.', rows, back: 'Run', aside: (x, X, Y, w2, h2) => file(x, f, X, Y, w2, h2), closed: () => { if (!did) { did = true; run(); } } }));
  }
  const jailNote = (f: string) => { const n = W.fine(f, charm()), J = C.jail || {}; return `${J.hours ?? 2} hours gone` + (have() >= n ? ', and the fine' : J.takes === 'never' ? ', and all your money' : ', your money, and your weapons stay here') ; };
  /** They have you. The hours are gone in a blink, and you walk out of the station. */
  function arrest(f: string, down = false) {
    led = true; const go = () => { led = false; const p = pl(), J = C.jail || {}, st = station(f), out = { x: st.x + (st.out?.x ?? 0), y: st.y + (st.out?.y ?? 3) }; if (p.vehicle) G.bus.emit('getOut'); if (!down) { G.hour += J.hours ?? 2; while (G.hour >= 24) { G.hour -= 24; G.day++; G.newDay?.(); } }
      const n = W.fine(f, charm()), paid = Math.min(have(), n), due = n - paid; if (paid) G.give(C.pay, -paid); const L = [...p.weps, ...p.bag].filter(Boolean); if (W.has('locker') && L.length && (J.takes === 'always' || (due > 0 && J.takes !== 'never'))) { S().locker = { station: st.id, due: (S().locker?.due || 0) + due, weps: [...(S().locker?.weps || []), ...L] }; p.weps = [null, null]; p.bag = []; p.slot = 0; G.weaponDirty(); }
      if (G.world.level) G.goLevel(0, out.x, out.y); const e = G.world.slide(out.x, out.y, 0.4); p.x = e.x; p.y = e.y; p.vx = p.vy = 0; p.a = Math.PI / 2; G.cam.x = p.x; G.cam.y = p.y; G.world.focus(p.x, p.y); p.hp = Math.max(p.hp, p.hpMax * 0.5); if (G.flags.guise) G.flags.guise = null; W.clear(f); S().calls = S().calls.filter((c) => C.areas.find((q) => q.id === c.area)?.force !== f); end('caught'); home(f); settle = 1; W.news(now(), 'You spent some time at ' + st.name + '.'); G.ui.toast(S().locker ? `Your things are in the locker at ${st.name}` : 'You are free to go', 'lock'); G.bus.emit('law.arrest', { force: f, paid, due, hours: J.hours ?? 2, down }); G.save(); };
    if (down) go(); else G.ui.fade(1, 0.5, () => { go(); G.ui.fade(0, 0.8); });
  }
  const station = (f: string) => { const L = C.stations.filter((s) => s.force === f && !s.from); return [...L].sort((a, b) => flat(a, pl()) - flat(b, pl()))[0] || L[0]; };
  function home(f: string) { for (const c of cops.values()) if (c.st.force === f) { take(c); c.car = c.ride = undefined; c.job = 'post'; const q = beat(c)?.[c.leg] || post(c); c.x = q.x; c.y = q.y; c.lv = 0; } for (const r of [...rides.values()]) if (r.force === f) { drive()?.recall(G, r.id); rides.delete(r.id); } }
  const back = () => { const L = S().locker; if (!L) return; S().locker = null; for (const w of L.weps) G.equipNew(w); G.weaponDirty(); };

  // ---------- screens ----------
  const said2 = (h: number) => { const d = Math.floor(now() - h); return d < 1 ? 'Just now' : d < 24 ? d + (d === 1 ? ' hour ago' : ' hours ago') : Math.floor(d / 24) + (d < 48 ? ' day ago' : ' days ago'); };
  /** what a force has on the player */
  function file(c: CanvasRenderingContext2D, f: string, x: number, y: number, w: number, h: number) {
    const F = force(f), q = W.worst(f), t = W.tier(f, q.heat), d = S().wanted[q.area]?.desc, by = S().bought[f], bo = S().bounty[f]; pix.rect(c, x, y, w, h, 'rgba(20,22,32,.94)'); pix.frame(c, x, y, w, h, 'steel', 0); pix.rect(c, x + 10, y + 11, 14, 14, F.color); pix.icon(c, 'badge', x + 13, y + 13, pix.INK); pix.text(c, F.name, x + 30, y + 8, { font: 'head', c: pix.CREAM }); let Y = y + 30; const put = (s: string, k = pix.CREAM) => { if (s && Y < y + h - 12) Y += pix.text(c, s, x + 10, Y, { max: w - 20, c: k }) + 4; };
    put(t < 0 ? (q.heat > 0 ? 'They have your name, but nobody is looking.' : 'They have nothing on you.') : F.tiers[t].name, t < 0 ? pix.GOOD : pix.BAD); for (const a of W.areasOf(f)) if (S().wanted[a.id]) { pix.text(c, a.name, x + 10, Y, { font: 'tiny', c: pix.DIM }); pix.bar(c, x + 84, Y + 4, w - 96, 4, W.heat(a.id) / 100, '#c8503c'); Y += 12; } if (q.heat > 0) { put(W.has('descriptions') ? (d ? 'They look for: ' + words(d) + '.' : 'They do not know what you look like.') : ''); if (d?.face) put('Changing clothes only helps from a distance.', pix.DIM); } if (bo) put(`${W.buyer(bo.by)?.name || 'Somebody'} put ${bo.n} ${coin()} on your head.`, '#d8a070'); if (by) put(by.by === 'player' ? `Their captain is yours for ${Math.max(1, Math.ceil((by.until - now()) / 24))} more days.` : `${W.buyer(by.by)?.name || 'Somebody'} pay their captain.`, by.by === 'player' ? pix.GOOD : '#d8a070');
  }
  function lawRows(f: string, change: boolean): Row[] { return (W.has('laws') ? C.laws || [] : []).filter((l) => !l.areas || l.areas.some((a) => C.areas.find((q) => q.id === a)?.force === f)).map((l) => { const on = !!S().laws[l.id]; return { label: l.name, note: l.about, icon: on ? 'lock' : undefined, right: !change || l.price === undefined ? (on ? 'the law' : 'no law') : `${on ? 'repeal' : 'pass'} ${l.price}`, off: !change ? undefined : l.price === undefined ? 'No money changes this one' : have() < l.price ? poor() : undefined, go: () => { if (!change || l.price === undefined) return; pay(l.price); W.pass(l.id, !on, 'player', now()); } }; }); }
  /** At the front desk of a station. */
  function desk(st: Station) {
    const f = st.force, F = force(f); S().met[f] = 1; const near = [...cops.values()].find((c) => c.st === st && up(body(c)) && hyp(c.x - st.x - (st.desk?.x || 0), c.y - st.y - (st.desk?.y || 0)) < 6); if (near) say(body(near), F, 'desk');
    const rows = (): Row[] => { const n = W.fine(f, charm()), L: Row[] = [], k = S().locker, c = W.price(f), by = S().bought[f]; if (n) L.push(W.payable(f) ? { label: 'Pay what you owe', note: 'Settles it with all of them', icon: 'coin', right: price(n), off: have() < n ? poor() : undefined, go: () => { settleUp(f); } } : { label: 'Give yourself up', note: 'This is past paying. ' + jailNote(f), icon: 'lock', go: () => { G.ui.close(); arrest(f); } }); if (k?.station === st.id) L.push({ label: 'Collect your things', note: k.weps.length + (k.weps.length === 1 ? ' weapon' : ' weapons') + ' in the locker', icon: 'lock', right: price(k.due), off: have() < k.due ? poor() : undefined, go: () => { if (k.due) pay(k.due); back(); } });
      if (c !== null) L.push(by?.by === 'player' ? { label: 'The captain is yours', note: 'Small things are overlooked, and fewer of them come', icon: 'star', go() {} } : { label: 'A word with the captain', note: `${F.days || 5} days of looking away` + (by ? `. ${W.buyer(by.by)?.name} pay now, so it costs double` : ''), icon: 'people', right: price(c), off: have() < c ? poor() : undefined, go: () => { pay(c); W.buy(f, 'player', now()); G.ui.toast('The captain is yours', 'star'); } }); return L; };
    const s: any = menu(G, { id: 'law.desk', title: st.name, purse: () => have() + ' ' + coin(), tabs: W.has('laws') && C.laws?.length ? ['The desk', 'The laws'] : undefined, empty: 'There is nothing to settle.', rows: () => (s.tab ? lawRows(f, W.has('buying')) : rows()), aside: (c, x, y, w, h) => file(c, f, x, y, w, h) }); G.ui.open(s);
  }
  /** What the player knows of the law, from the pause menu. */
  function book2() {
    const fs = () => C.forces.filter((f) => S().met[f.id] || W.worst(f.id).heat > 0 || S().bounty[f.id]), N = () => [...S().news].reverse(), first = () => fs()[0] || C.forces.find((f) => f.id === here()?.force) || C.forces[0];
    const s: any = menu(G, { id: 'law', title: 'The law', tabs: ['Wanted', 'Laws', 'News'], empty: 'Nothing yet.', rows: () => (s.tab === 0 ? (fs().length ? fs() : [first()]).map((f) => ({ label: f.name, note: W.areasOf(f.id).map((a) => a.name).join(', '), icon: 'badge', right: W.fine(f.id, charm()) ? price(W.fine(f.id, charm())) : '', go() {} })) : s.tab === 1 ? lawRows(first().id, false) : N().map((n) => ({ label: n.text, note: said2(n.h), go() {} }))), aside: (c, x, y, w, h, r) => { if (s.tab === 0) file(c, (fs()[r] || first()).id, x, y, w, h); else if (s.tab === 1 && C.laws?.[r]) { pix.rect(c, x, y, w, 90, 'rgba(20,22,32,.94)'); pix.text(c, C.laws[r].about, x + 10, y + 10, { max: w - 20, c: pix.CREAM }); } else if (N()[r]) { pix.rect(c, x, y, w, 90, 'rgba(20,22,32,.94)'); pix.text(c, N()[r].text, x + 10, y + 10, { max: w - 20, c: pix.CREAM }); } } }); G.ui.open(s);
  }

  // ---------- the module ----------
  const mod: Module = {
    id: 'law',
    init(g) {
      G = g; G.law = api; stale = true; led = false; settle = 1; downBy = null; done.clear(); timer.clear(); G.hunted.push(() => !!S().hunt && !S().hunt!.cold); if (C.forces.length) G.menuRows.push(() => { const H = S().hunt, q = here(); return [['The law', H ? 'They are looking for you' : q?.force ? `${force(q.force).name}: ` + (W.tier(q.force, W.heat(q.id)) >= 0 ? 'wanted' : 'nothing on you') : 'Nobody’s ground', book2]]; });
      const on = (e: string, f: (p: any) => void) => g.bus.on(e, f), group = (s?: string) => (s?.startsWith('law:') ? undefined : s && s !== 'player' && s !== 'folk' ? s : undefined);
      on('personStruck', (e) => { const o = e.person; if (!o || e.kind === 'poison') return; if (copOf(o)) { if (!(o.lawT > G.t)) { o.lawT = G.t + 12; commit('officer', { x: o.x, y: o.y, loud: e.kind === 'gun' }); } return; } if (e.n === 9 || (o.fi && group(o.side) && !paid(o.side)) || (e.n === 1 && e.kind === 'melee') || o.lawT > G.t) return; o.lawT = G.t + 20; commit('assault', { x: o.x, y: o.y, against: group(o.side), loud: e.kind === 'gun' }); });
      on('personDead', (e) => { const o = e.person; for (const c of [...S().calls]) if (c.pid === e.pid) drop(c, 'dead'); const c = copOf(o); if (c) { W.lose(c.k, c.st.force, now()); c.body = false; c.job = 'post'; c.lock = false; } if (e.how !== 'player' || !o) return; if (c) commit('officerDead', { x: o.x, y: o.y }); else if (!(o.fi && group(o.side) && !paid(o.side))) { o.lawful = 1; if (commit('murder', { x: o.x, y: o.y, against: group(o.side) }).length) o.lawSeen = 1; } });
      on('fighterDown', (e) => { const c = copOf(e.o); if (!c || e.how !== 'choked') return; S().out[c.k] = { until: Math.floor(now() + 3), gen: S().gen[c.k] || 0 }; c.lock = false; c.eye = 0; if (e.by === 'player') commit('officer', { x: e.o.x, y: e.o.y, seenBy: saw(e.o.x, e.o.y).filter((p) => p !== e.o.pid) }); });
      on('playerDown', (e) => { const c = copOf(e.from); downBy = c ? c.st.force : null; }); on('wake', () => { const f = downBy; downBy = null; S().calls = []; if (f && W.has('arrest')) arrest(f, true); else if (S().hunt) { const q = S().hunt!.force; end('off'); home(q); } settle = 1; });
      on('loot', (e) => { if (!e.items?.length) return; const c = opts.owned?.(G, e.spot); if (c) commit(c, { x: e.spot.x, y: e.spot.y }); }); on('vehicleIn', (e) => { const v = e.v; if (!v || v.uid === undefined || S().rides.includes(v.uid)) return; S().rides.push(v.uid); if (S().rides.length > 200) S().rides.shift(); if (opts.theirs?.(G, v)) commit('carTheft', { x: v.x, y: v.y }); }); on('carjack', (e) => { if (e.v?.uid !== undefined) S().rides.push(e.v.uid); commit('carTheft', { x: e.v?.x, y: e.v?.y, loud: true }); });
      on('provoked', (e) => { const c = copOf(e.o); if (c && !S().hunt) { const a = areaAt(c.x, c.y); if (a?.force) { c.eye = 1; c.lock = true; } } }); on('drive.wrecked', (e) => { const r = rides.get(e.id); if (!r) return; for (const c of cops.values()) if (c.car === r.id) { c.car = c.ride = undefined; if (e.taken) { c.job = 'go'; c.eye = 1; c.lock = true; const w = G.world.slide(c.x + Math.cos(c.i * 2.4) * 2.2, c.y + Math.sin(c.i * 2.4) * 2.2, 0.3); c.x = w.x; c.y = w.y; put(c); } else { W.lose(c.k, c.st.force, now()); c.job = 'post'; } } }); on('gearChanged', () => { G.bus.emit('law.look', {}); });
      for (const l of C.laws || []) if (l.event) on(l.event, (e) => { if (!W.has('laws')) return; const a = here(); if (a && W.stands(l, a.id) && (!l.test || l.test(G, e)) && !((timer.get('!' + l.id) || 0) > G.t)) { timer.set('!' + l.id, G.t + 8); commit(l.crime, { loud: true }); } });
      W.on = (what, o) => { if (what === 'bounty') G.ui.toast(`${W.buyer(o.by)?.name} put ${o.n} ${coin()} on your head`, 'skull'); if (what === 'law') G.ui.toast(`${o.on ? 'New law' : 'No longer a law'}: ${C.laws!.find((l) => l.id === o.id)!.name}`, 'badge'); if (what === 'lapsed') G.ui.toast(`Your days with ${force(o.force).name} are up`, 'badge'); G.bus.emit('law.' + what, o); };
    },
    update(g, dt) {
      if (stale) { stale = false; staff(); } if ((g as any).cut || led) return; if ((slow += dt) < TICK) return; const d = slow; slow = 0; W.run(now(), { feels: opts.feels && ((id) => opts.feels!(G, id)), alive: opts.alive && ((id) => opts.alive!(G, id)), busy: S().hunt?.force }); if (g.player.hp <= 0) return; calls(d); laws(d); for (const c of cops.values()) cop(c, d); cars(d); hunt(d); settle = Math.max(0, settle - d); if ((slower += d) > 1) { slower = 0; find(); headhunt(); }
    },
    hud(c, W2, _H, g) {
      const H = S().hunt, a = here(), scr = (o: any, z: number) => G.ui.scr(o.x, o.y, z) as number[]; for (const q of S().calls) { const o: any = g.person(q.pid); if (!o || q.cop || level(o) !== G.world.level || o.vis < 0.2) continue; const s = scr(o, 1.5), x = s[0] + 19, y = s[1]; pix.rect(c, x - 8, y - 14, 16, 13, 'rgba(14,16,24,.85)'); pix.icon(c, 'phone', x - 4, y - 12, Math.sin(g.t * 9) > 0 ? pix.BAD : pix.CREAM); pix.bar(c, x - 8, y + 1, 16, 2, clamp(q.t / q.need), pix.BAD); }
      for (const q of cops.values()) { const o = q.eye > 0.04 && body(q); if (!o || !up(o) || o.vis < 0.2 || level(o) !== G.world.level || o.mad) continue; const [x, y] = scr(o, 2.35); pix.icon(c, 'eye', x - 4, y - 11, q.lock ? pix.BAD : pix.LAMP); pix.bar(c, x - 8, y, 16, 2, q.eye, q.lock ? pix.BAD : pix.LAMP); }
      if (!a?.force && !H) return; const f = H?.force || a!.force!, F = force(f), heat = H ? W.worst(f).heat : W.heat(a!.id), t = W.tier(f, heat); if (t < 0 && !H) return; const x = W2 - 10; let y = 31; F.tiers.forEach((_q, i) => pix.icon(c, 'badge', x - (F.tiers.length - i) * 11 + 2, y, i <= t ? (H && H.phase === 'chase' && Math.sin(g.t * 8) > 0 ? '#ffffff' : F.color) : '#3a4050')); y += 12;
      const line = (s: string, k: string) => { pix.rect(c, x - pix.width(s, 'tiny') - 3, y, pix.width(s, 'tiny') + 6, 9, 'rgba(14,16,24,.62)'); pix.text(c, s, x, y, { font: 'tiny', align: 'right', c: k, shadow: '#0c0e14' }); y += 9; }; line(!H ? 'Wanted here' : H.cold ? 'They found a body' : H.phase === 'chase' ? 'They see you' : H.phase === 'go' ? 'On their way' : 'Searching', H?.phase === 'chase' ? pix.BAD : pix.CREAM); if (H?.phase === 'search' && !H.cold) { pix.bar(c, x - 60, y + 3, 60, 3, clamp(H.left / search(H)), pix.LAMP); y += 9; } const d = S().wanted[H?.area || a!.id]?.desc; if (W.has('descriptions') && !H?.cold) for (const s of pix.wrap(words(d) || 'no description', 150, 'tiny').slice(0, 3)) line(s, pix.DIM);
    },
    interact(g) {
      const L: any[] = [], p: any = g.player, H = S().hunt; if (p.vehicle) return L; const at = (s: Station, q: { x: number; y: number }) => ({ x: s.x + q.x, y: s.y + q.y }); if (!g.world.level) for (const s of C.stations) { if (hyp(s.x - p.x, s.y - p.y) > 25) continue; if (s.desk && H?.phase !== 'chase') { const q = at(s, s.desk); if (hyp(q.x - p.x, q.y - p.y) < 1.9 && [...cops.values()].some((c) => c.st === s && up(body(c)) && hyp(c.x - q.x, c.y - q.y) < 9)) L.push({ ...q, r: 1.9, h: 1.2, label: 'Talk to the desk', go: () => desk(s) }); } if (s.locker && S().locker?.station === s.id) { const q = at(s, s.locker); if (hyp(q.x - p.x, q.y - p.y) < 1.7) L.push({ ...q, r: 1.7, h: 1.4, pr: -1, label: 'Take your things back', hold: true, go: () => { commit('stole', q); back(); g.sound.play('loot'); G.ui.toast('Yours again', 'lock'); } }); } }
      if (W.has('bribes')) for (const c of S().calls) { const o: any = g.person(c.pid); if (!o || c.cop || c.cold || level(o) !== level(p) || flat(o, p) > 1.9) continue; const n = hush(c); if (have() >= n) L.push({ x: o.x, y: o.y, r: 1.9, h: 1.7, pr: -1, label: `Pay ${n} to forget it`, go: () => { pay(n); drop(c, 'paid'); o.say = { text: 'Saw what?', t: 2.5 }; } }); }
      if (H && H.phase === 'chase' && !H.cold && W.has('arrest') && !p.down && p.anim.k !== 'dodge' && hyp(g.input.lx, g.input.ly) < 0.15 /* what the player does, not where blows push them */ && [...cops.values()].some((c) => c.lock && body(c)?.mad)) L.push({ x: p.x + Math.cos(p.a) * 0.4, y: p.y + Math.sin(p.a) * 0.4, r: 2, h: 1.2, pr: 1.5, label: 'Give yourself up', hold: true, go: () => stopped([...cops.values()].filter((c) => up(body(c)) && c.lock).sort((q, r) => flat(q, p) - flat(r, p))[0] || null, true) }); return L;
    },
    save() { S().away = [...cops.values()].filter((c) => c.job !== 'post' && !S().out[c.k]).map((c) => ({ k: c.k, job: c.job, x: Math.round(c.x * 10) / 10, y: Math.round(c.y * 10) / 10, lv: c.lv })); return S(); }, load(d) { W.load(d); stale = true; led = false; settle = 1; },
  };
  const mapPins = () => { const L: any[] = C.stations.filter((s) => !s.from).map((s) => ({ x: s.x, y: s.y, icon: 'badge', c: force(s.force).color, label: s.name })), H = S().hunt; if (H && !H.cold) L.push({ x: H.x, y: H.y, icon: 'eye', c: '#ff8a7a', label: 'They look for you here' }); return L; };
  const api = {
    law: W, /** what the game passed in. A module that is made later can still add its drive here */ options: opts, commit, arrest, desk, areaAt, book: book2, /** who sees a spot */ saw, /** heat, 0 to 100, where the player is or in an area */ heat: (id?: string) => W.heat(id || here()?.id || ''), /** -1: nobody would come */ tier: (id?: string) => { const a = id ? C.areas.find((q) => q.id === id) : here(); return a?.force ? W.tier(a.force, W.heat(a.id)) : -1; },
    /** everybody forgets */ clear: (f?: string) => { for (const q of C.forces) if (!f || q.id === f) { W.clear(q.id); if (S().hunt?.force === q.id) end('off'); } S().calls = []; }, bounty: (f: string, n: number, by = '') => { S().bounty[f] = { n, by }; }, /** officers, for tests and other modules */ officers: () => [...cops.values()],
  };
  return { ...mod, mapPins, ...api, law: W };
}
