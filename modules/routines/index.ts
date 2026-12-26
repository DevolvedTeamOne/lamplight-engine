// Puts the people of core.ts on the street: who is near gets a body, walks to work, sits down, gets out of the rain and runs from a shot.
import type { Game, Module } from '../../src/api';
import { hyp } from '../../src/util';
import { Act, Census, CLOCK, Goal, Person, Post, SPEED, State, Town, fresh, span } from './core';
import { P2, Ways, along, length } from './ways';
export type { Act, Person, Post, Town } from './core';

export interface Lines { work?: string[]; home?: string[]; sleep?: string[]; out?: string[]; rain?: string[]; scared?: string[]; post?: string[] }
/** a post for anybody, also for people of another module */
export interface Order extends Post { pid: string }
export interface Options {
  town: Town; lines?: Lines; /** bodies at once */ most?: number; /** ground prices for walking, see COST in ways.ts */ price?: Record<number, number>;
  /** People who have to be somewhere, asked twice a second. The factions, a story or an event can move anybody this way, by pid */ posts?(g: Game): Order[];
  /** goes first when the player talks to somebody. True: it is taken care of */ talk?(g: Game, pid: string): boolean; /** a line of its own */ line?(g: Game, p: Person, act: Act): string | null;
  /** false: this person does not feel like going out now (a curfew, a raid) */ out?(g: Game, p: Person): boolean;
}
/** somebody who follows a way */
interface Walk { x: number; y: number; goal: Goal | null; path: P2[] | null; i: number; seek: Generator<null, P2[] | null> | null; /** seconds they have been on their way when it is found */ late: number; stuck: number; bx: number; by: number }
interface Live extends Walk { p: Person; act: Act; scared: number; stare: boolean; there: boolean; body: any; fresh: boolean; seen: number }
const NEAR = 48, SHOW = 28, FAR = 64, LIVE = 130, WHERE: Record<Act, keyof Lines> = { sleep: 'sleep', home: 'home', work: 'work', post: 'post', eat: 'out', shop: 'out', drink: 'out', stroll: 'out', hang: 'out', sit: 'out', hide: 'scared' };
const OUTSIDE = new Set<Act>(['stroll', 'hang', 'sit', 'eat', 'shop', 'drink']);

export function routines(opt: Options) {
  let G: any, census: Census, live = new Map<string, Live>(), orders = new Map<string, Order>(), others = new Map<string, Walk>(), queue: Walk[] = [], tick = 0, slow = 0, lx = 1e9, ly = 1e9, clock = -1, saved: State | null = null, crowd = 0, born = 0;
  const most = opt.most ?? 40, now = () => G.day * 24 + G.hour, rate = () => (CLOCK.rate = G.hourRate || 1 / 75), pace = (p: Person) => SPEED * (p.age > 65 ? .8 : .92 + p.brave * .2);
  const flat = (a: P2, b: P2) => hyp(a.x - b.x, a.y - b.y), pick = (l: string[]) => l[Math.floor(Math.random() * l.length)];
  const walker = (x: number, y: number): Walk => ({ x, y, goal: null, path: null, i: 0, seek: null, late: 0, stuck: 0, bx: x, by: y });
  const drop = (l: Live) => { if (l.body && !l.body.dead) G.removePerson(l.p.pid); l.body = null; };
  const from: ((g: Game) => Order[])[] = opt.posts ? [opt.posts] : [], ordered = () => from.flatMap((f) => f(G) || []);
  /** the post somebody holds at this hour */
  function order(pid: string): Order | null { const o = orders.get(pid); return o && span(G.hour, o.from ?? 0, o.to ?? 24) ? o : null; }
  const goalOf = (o: Order): Goal => ({ x: o.x, y: o.y, a: o.a, lv: o.lv, b: 0, key: 'p' + o.x.toFixed(1) + ',' + o.y.toFixed(1) + ',' + (o.lv || 0) });

  /** what somebody wants to do now, and since how many game hours */
  function wants(l: Live): { act: Act; goal: Goal; since: number; was: Goal } {
    const o = order(l.p.pid), { seg, was, day } = census.now(l.p, G.day, G.hour), since = now() - (day * 24 + seg.t); if (o) return { act: 'post', goal: goalOf(o), since: 9, was: was.g };
    if (OUTSIDE.has(seg.act) && (seg.g.b === 0 && G.weather.rain > .35 || census.afraid(seg.g.x, seg.g.y, now()) || opt.out && !opt.out(G, l.p))) return { act: 'home', goal: census.homeOf(l.p, G.day), since: 9, was: seg.g };
    return { act: seg.act, goal: seg.g, since, was: was.g };
  }
  function head(w: Walk, goal: Goal, late = 0) { w.goal = goal; w.path = null; w.i = 0; w.late = late; w.stuck = 0; w.seek = census.ways.search(w.x, w.y, goal.x, goal.y); if (!queue.includes(w)) queue.push(w); }
  /** looks for ways, the nearest walkers first, a slice per frame */
  function think() {
    if (!queue.length) return; const p = G.player; let w = queue[0]; if (queue.length > 1) { let d = 1e9; for (const q of queue) { const k = flat(q, p) + (q.i ? 0 : .1); if (k < d) { d = k; w = q; } } }
    for (let n = 0; n < (G.t - born < 3 ? 8 : 2) && w.seek; n++) { const r = w.seek.next(); if (!r.done) continue; w.seek = null; queue.splice(queue.indexOf(w), 1); const path = r.value || [{ x: w.goal!.x, y: w.goal!.y }]; w.path = path; w.i = 0; if (w.late > 0) { const l = length(path, w.x, w.y); const d = Math.min(w.late * SPEED, l), q = along(path, w.x, w.y, d); let k = 0, s = 0, x = w.x, y = w.y; while (k < path.length - 1 && (s += hyp(path[k].x - x, path[k].y - y)) < d) { x = path[k].x; y = path[k].y; k++; } w.x = q.x; w.y = q.y; w.i = k; w.late = 0; } }
  }
  /** moves one walker without a body; true when there */
  function glide(w: Walk, dt: number, sp: number): boolean { if (!w.path) return !w.goal; let d = sp * dt; while (w.i < w.path.length) { const q = w.path[w.i], k = flat(q, w); if (k > d) { w.x += (q.x - w.x) * d / k; w.y += (q.y - w.y) * d / k; return false; } d -= k; w.x = q.x; w.y = q.y; w.i++; } return true; }
  /** steers a body along its way; true when there */
  function steer(w: Walk, o: any, dt: number, sp: number): boolean {
    w.x = o.x; w.y = o.y; if (!w.path) return !w.goal; while (w.i < w.path.length && hyp(w.path[w.i].x - o.x, w.path[w.i].y - o.y) < (w.i === w.path.length - 1 ? .55 : .8)) w.i++;
    const lv = w.goal?.lv || 0; if (w.i >= w.path.length) { if ((o.lv || 0) !== lv) { Object.assign(o, { mode: 'walk', tx: w.goal!.x, ty: w.goal!.y, tl: lv, pace: sp }); return false; } return true; }
    const q = w.path[w.i]; if (o.mode !== 'walk' || o.tx !== q.x || o.ty !== q.y) Object.assign(o, { mode: 'walk', tx: q.x, ty: q.y, tl: 0, ta: undefined, pace: sp, pose: undefined, z: 0 });
    if ((w.stuck += dt) > 2.5) { if (hyp(o.x - w.bx, o.y - w.by) < .5) { const e = w.path[w.path.length - 1]; if (w.late-- < -2 && hyp(e.x - G.player.x, e.y - G.player.y) > SHOW) { o.x = e.x; o.y = e.y; w.i = w.path.length; w.late = 0; } else if (w.late % 2) { /* first a step around whatever it is, a hydrant for one, on either side */ const a = Math.atan2(q.y - o.y, q.x - o.x) + (w.late % 4 === -1 ? 1 : -1) * 1.4, s = G.world.slide(o.x + Math.cos(a) * 1.3, o.y + Math.sin(a) * 1.3, .3); w.path.splice(w.i, 0, { x: s.x, y: s.y }); } else { const g = w.goal!, l = w.late; head(w, g); w.late = Math.min(0, l); } } w.stuck = 0; w.bx = o.x; w.by = o.y; } return false;
  }
  const wake = (l: Live) => { const o = l.body; if (!l.there) return; l.there = false; if (o && l.goal?.on && (o.mode === 'sit' || o.pose)) { o.mode = 'stand'; o.pose = undefined; o.z = 0; o.x = l.goal.x; o.y = l.goal.y; } l.x = l.goal?.x ?? l.x; l.y = l.goal?.y ?? l.y; };
  /** they have arrived: sit, lie down, work, or just stand */
  function settle(l: Live) {
    const o = l.body, g = l.goal!; l.there = true; if (!o) { l.x = g.x; l.y = g.y; return; } o.tx = undefined; o.pose = undefined; o.z = 0; const on = g.on && !G.people.some((q: any) => q !== o && hyp(q.x - g.on!.x, q.y - g.on!.y) < .35) ? g.on : null;
    if (on) Object.assign(o, { x: on.x, y: on.y, a: on.a, z: on.z, mode: 'sit', pose: on.lie ? { fall: 1, sit: 0 } : { sit: 1 } }); else if (l.act === 'sleep') Object.assign(o, { mode: 'sit', pose: { fall: 1, sit: 0 } }); else { o.mode = l.act === 'work' ? 'work' : 'stand'; if (g.a !== undefined) o.a = g.a; o.noLook = l.act === 'work'; }
  }
  function body(l: Live) { const p = l.p, g = l.goal, lv = l.there ? g?.lv || 0 : 0; l.body = G.spawnPerson({ pid: p.pid, name: p.name, look: p.look, x: l.x, y: l.y, lv, a: Math.random() * 6.28, mode: 'stand', calm: true, resident: true }); l.bx = l.x; l.by = l.y; if (l.there) settle(l); }
  /** Something bad happened. Whoever is near runs, or stares. */
  function fright(x: number, y: number, r: number, hours: number, bad: boolean) {
    if (!census) return; census.scare(x, y, now() + hours); let said = 0;
    for (const l of live.values()) { const o = l.body; if (!o || o.dead || (o.lv || 0) !== G.world.level) continue; const d = hyp(o.x - x, o.y - y); if (d > r) continue; const in_ = G.world.building(o.x, o.y)?.id, hide = in_ && in_ !== G.world.building(x, y)?.id; wake(l); l.stare = !!hide || !bad && l.p.brave > .72 && d > 5; o.crouch = hide ? .8 : 0; l.scared = Math.max(l.scared, G.t + (l.stare ? 5 : 11) + Math.random() * 6); l.seek = null; queue = queue.filter((q) => q !== l); l.path = null; l.goal = null; o.noLook = false; o.pose = undefined; o.z = 0;
      if (l.stare) { o.mode = 'stand'; o.tx = undefined; o.a = Math.atan2(y - o.y, x - o.x); o.noLook = true; } else { const a = Math.atan2(o.y - y, o.x - x) + (Math.random() - .5) * .9, h = l.p.home, home = hyp(h.x - o.x, h.y - o.y) < 45 && hyp(h.x - x, h.y - y) > hyp(o.x - x, o.y - y) ? census.homeOf(l.p, G.day) : null, s = home || G.world.slide(o.x + Math.cos(a) * 34, o.y + Math.sin(a) * 34, .3); Object.assign(o, { mode: 'flee', tx: s.x, ty: s.y, tl: undefined }); }
      if (said < 2 && opt.lines?.scared && Math.random() < .5) { said++; o.say = { text: pick(opt.lines.scared), t: 2.2 }; } }
  }
  function reset() { for (const l of live.values()) drop(l); live.clear(); others.clear(); queue = []; lx = 1e9; born = G.t; }

  function census_() { // who is around, and who is close enough for a body
    const p = G.player; if (hyp(p.x - lx, p.y - ly) > 24) { lx = p.x; ly = p.y; const all = census.near(p.x, p.y, LIVE), had = new Set<string>(); for (const q of all) { had.add(q.pid); if (live.has(q.pid)) continue; const l: Live = { ...walker(q.home.x, q.home.y), p: q, act: 'home', scared: 0, stare: false, there: false, body: null, fresh: true, seen: 0 }; live.set(q.pid, l); } for (const [pid, l] of live) if (!had.has(pid) && !l.body) { live.delete(pid); if (l.seek) queue = queue.filter((k) => k !== l); } }
    const start = G.t - born < 2.5, L: { l: Live; d: number }[] = []; let n = 0;
    for (const l of live.values()) { const o = l.body, d = flat(l, p); if (o) { if (o.dead) continue; if (d > FAR) { drop(l); continue; } n++; if (start) continue; } else if (d < NEAR && (l.path || l.there) && !l.seek) L.push({ l, d }); }
    L.sort((a, b) => a.d - b.d); const mine = p.lv === 0 ? G.world.building(p.x, p.y)?.id : 0;
    for (const { l, d } of L) { if (n >= most) break; const b = G.world.level === 0 ? G.world.building(l.x, l.y)?.id : -1; if (!start && d < SHOW && (b ? b === mine : G.world.level === 0 && G.world.ray(p.x, p.y, l.x, l.y))) continue; if (G.person(l.p.pid)) continue; body(l); n++; }
    crowd = 0; for (const l of live.values()) if (l.body && l.act !== 'sleep' && l.act !== 'home' && flat(l.body, p) < 32) crowd++;
  }
  function mind(l: Live) { // what to do next
    const o = l.body; if (l.scared) { if (G.t < l.scared) return; l.scared = 0; l.goal = null; if (o) { l.x = o.x; l.y = o.y; o.noLook = false; o.crouch = 0; o.tx = undefined; } }
    if (o) { if (G.t - l.seen > 1 && G.world.level === (o.lv || 0)) { l.seen = G.t; for (const d of G.foes) if (!d.dead && hyp(d.x - o.x, d.y - o.y) < (d.st === 'chase' ? 9 : 5)) { fright(d.x, d.y, 9, 1, true); return; } } }
    const w = wants(l); l.act = w.act; if (l.goal && l.goal.key === w.goal.key) return; const first = l.fresh && !o; if (o) wake(l); else if (l.there && l.goal) { l.x = l.goal.x; l.y = l.goal.y; } l.fresh = false; l.there = false;
    if (first) { const s = w.since / rate(), far = Math.abs(w.was.x - w.goal.x) + Math.abs(w.was.y - w.goal.y); if (s * SPEED > far * 1.5 + 12 || hyp(w.was.x - w.goal.x, w.was.y - w.goal.y) < 1) { l.x = w.goal.x; l.y = w.goal.y; l.goal = w.goal; l.path = []; l.i = 0; settle(l); return; } l.x = w.was.x; l.y = w.was.y; head(l, w.goal, s); return; }
    if (flat(l, w.goal) < .6 && (o?.lv || 0) === (w.goal.lv || 0)) { l.goal = w.goal; l.path = []; l.i = 0; settle(l); return; } if (o && !l.scared) { o.mode = 'stand'; o.pose = undefined; } head(l, w.goal);
  }
  /** people of other modules who have a post */
  function lead(dt: number, think_: boolean) {
    if (think_) { orders.clear(); for (const o of ordered()) orders.set(o.pid, o); for (const pid of others.keys()) if (!orders.has(pid)) others.delete(pid); }
    for (const [pid, o] of orders) { if (live.has(pid)) continue; const q = G.person(pid); if (!q || q.dead || !order(pid) || q.mode === 'follow' || q.mode === 'wait' || q.mode === 'flee' || q.riding) { others.delete(pid); continue; }
      if (q.fi) { if (q.post?.x !== o.x || q.post?.y !== o.y) q.post = { x: o.x, y: o.y, a: o.a ?? q.a }; continue; } let w = others.get(pid); if (!w) others.set(pid, (w = walker(q.x, q.y))); const g = goalOf(o); if (w.goal?.key !== g.key) { w.x = q.x; w.y = q.y; if (flat(q, g) < .7 && (q.lv || 0) === (g.lv || 0)) { w.goal = g; w.path = []; } else head(w, g); } if (!w.path) continue; const walking = w.i < w.path.length || q.mode === 'walk'; if (walking && steer(w, q, dt, SPEED)) { q.mode = 'stand'; q.tx = undefined; if (o.a !== undefined) q.a = o.a; } }
  }
  function talk(l: Live) {
    const o = l.body, p = l.p; if (opt.talk?.(G, p.pid)) return; const S = opt.lines || {}, k: keyof Lines = l.scared ? 'scared' : l.act === 'sleep' ? 'sleep' : WHERE[l.act] === 'out' && G.weather.rain > .35 && S.rain ? 'rain' : WHERE[l.act]; const text = opt.line?.(G, p, l.act) || pick(S[k] || S.out || ['Hello.']);
    if (o.mode === 'stand') { o.a = Math.atan2(G.player.y - o.y, G.player.x - o.x); } o.say = { text, t: 3 }; if (!census.S.met.includes(p.pid)) census.S.met.push(p.pid); G.bus.emit('residentTalk', { pid: p.pid, name: p.name, act: l.act });
  }

  const mod: Module = {
    id: 'routines',
    init(g) {
      G = g; census = new Census(new Ways(g.world.land, opt.price), opt.town); census.S = saved || fresh(); live = new Map(); others = new Map(); orders = new Map(); queue = []; clock = -1; tick = slow = 0; lx = 1e9; born = G.t; (g as any).folk = api;
      g.bus.on('personDead', (e) => { const l = live.get(e.pid); if (!census.find(e.pid)) { if (e.person) fright(e.person.x, e.person.y, 18, 4, true); return; } census.knock(e.pid, G.day); if (l) { live.delete(e.pid); queue = queue.filter((q) => q !== l); } if (e.person) fright(e.person.x, e.person.y, 20, 8, true); G.bus.emit('residentDead', { pid: e.pid, how: e.how }); });
      g.bus.on('personHurt', (e) => { const o = G.person(e.pid); if (o) fright(o.x, o.y, 14, 2, true); });
      g.bus.on('noise', (e) => { if (e.r > 17 && /^(gun|ally|blast|guard)/.test(e.src || '')) fright(e.x, e.y, Math.min(e.r, 34), 2, e.r > 26); });
    },
    update(g, dt) {
      const t = now(); if (clock < 0 || Math.abs(t - clock) > .3) reset(); clock = t; lead(dt, (slow -= dt) <= 0); if (slow <= 0) slow = .5;
      if ((tick -= dt) <= 0) { tick = .25; for (const l of live.values()) { if (l.body?.dead) continue; mind(l); } census_(); if (G.t - born < .05) { for (const l of live.values()) mind(l); for (let i = 0; i < 40 && queue.length; i++) think(); census_(); } }
      think(); for (const l of live.values()) { if (l.scared || l.there || !l.goal) continue; const o = l.body; if (o ? steer(l, o, dt, pace(l.p)) : glide(l, dt, pace(l.p))) settle(l); }
    },
    interact(g) { const L: any[] = []; for (const l of live.values()) { const o = l.body; if (o && !o.dead && (o.lv || 0) === g.world.level && o.mode !== 'flee' && hyp(o.x - g.player.x, o.y - g.player.y) < 1.8) L.push({ x: o.x, y: o.y, r: 1.8, pr: .55, label: census.S.met.includes(l.p.pid) ? 'Talk to ' + l.p.name.split(' ')[0] : 'Talk', go: () => talk(l) }); } return L; },
    save() { if (!census) return saved || fresh(); const t = now(), S = census.S; for (const k in S.fear) if (S.fear[k] < t) delete S.fear[k]; return S; },
    load(d) { const S = { ...fresh(), ...JSON.parse(JSON.stringify(d || {})) }; saved = S; if (census) { census.forget(); census.S = S; clock = -1; } },
  };
  const api = Object.assign(mod, {
    /** how busy it is around the player, 0 to 1, for sound and music */ crowd: () => Math.min(1, crowd / 14),
    /** everybody who lives around a point */ near: (x: number, y: number, r = 64) => census.near(x, y, r),
    who: (pid: string) => census.find(pid), /** what somebody is doing now, near the player or not */ doing: (pid: string): { act: Act; x: number; y: number; lv: number } | null => { const p = census.find(pid); if (!p || census.S.dead[pid] !== undefined) return null; const l = live.get(pid); if (l && l.goal) return { act: l.act, x: l.body?.x ?? l.x, y: l.body?.y ?? l.y, lv: l.body?.lv || 0 }; const s = census.now(p, G.day, G.hour).seg; return { act: s.act, x: s.g.x, y: s.g.y, lv: s.g.lv || 0 }; },
    /** Gives a resident a post in place of their job, kept in the save. Null takes it away. */ enlist(pid: string, post: Post | null) { census.enlist(pid, post); },
    /** Where somebody with a post should be now, for the `place` option of companions. Null: no post at this hour. */ place(pid: string) { for (const o of ordered()) if (o.pid === pid && span(G.hour, o.from ?? 0, o.to ?? 24)) return { x: o.x, y: o.y, lv: o.lv || 0, a: o.a }; return null; },
    /** More places posts can come from: a module adds a function in its init(). The same as the `posts` option */ postsFrom: from,
    /** something bad happened here: people run, and keep away for some hours */ fright: (x: number, y: number, r = 20, hours = 2) => fright(x, y, r, hours, true),
    /** the rules, and who is followed right now */ census: () => census, live: () => live,
  });
  return api;
}
