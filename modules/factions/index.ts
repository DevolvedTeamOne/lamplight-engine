// Factions that hold places: they move in, grow, fight each other and remember the player. The rules are in sim.ts, the content in game/factions.ts.
// This file puts their people into the world when the player is near, and draws the flag and the screens.
import type { Game, Module } from '../../src/api';
import * as pix from '../../src/pix';
import { menu, Row } from '../../src/menu';
import { camp, setFeud, spawnFighter } from '../../src/humans';
import { yawFrame, Rng, hyp } from '../../src/util';
import { ITEM } from '../../game/data';
import { World } from './sim';
import type { Content, FactionDef, Held, Raid, Say, Site } from './types';
export * from './types'; export { checkFactions, World } from './sim';

const COME = 85, GONE = 118, SPEAK: Record<Say, string[]> = { hail: ['Evening.'], warn: ['That is close enough. Turn around.'], last: ['Last time. Go.'], toll: ['Passing costs.'], paid: ['Go on, then.'], friend: ['Good to see you.'], raid: ['This is ours now!'] };
/** asked for while drawing, since the colours change with the look */ const FEEL = (): Record<string, [string, string]> => ({ yours: ['Yours', pix.LAMP], friend: ['Friends', pix.GOOD], open: ['Leave you alone', pix.CREAM], toll: ['Want a toll', '#e0c070'], warn: ['Want you gone', '#d8a070'], shoot: ['Shoot on sight', pix.BAD] });
/** what the player promises, gets or gives */
const GIFT = 10, REWARD = 25, GUARD = 15, GUARDS = 4;

export function factions(C: Content) {
  const W = new World(C, new Rng(Math.random())); let G!: Game, slow = 0, /** the winners of a fight stay, so nobody has to be put out */ settling = false; const wars = new Map<string, { r: Raid; pids: string[]; t: number; push: number; helped: number }>(), manner = new Map<string, { t: number; said: number }>();
  const S = () => W.S, now = () => G.day * 24 + G.hour, side = (id: string) => (id === 'player' ? 'player' : 'f:' + id), campId = (at: string, h: Held) => `f:${at}:${h.ep}`, pidOf = (at: string, h: Held, i: number) => `f:${at}:${h.ep}:${i}`, a = () => G as any;
  const level = (s: Site) => s.lv || 0, dist = (s: { x: number; y: number; lv?: number }) => (G.world.level === (s.lv || 0) ? hyp(s.x - G.player.x, s.y - G.player.y) : Infinity), ours = (at: string): any[] => { const h = S().held[at], k = h && `f:${at}:${h.ep}:`; return h ? G.people.filter((o) => o.pid.startsWith(k!)) : []; }, up = (o: any) => o && !o.dead && !o.yield && o.m !== 'run' && o.m !== 'down';
  const pay = (n: number) => (G as any).items[C.pay] -= n, coin = () => (ITEM[C.pay]?.name || C.pay).toLowerCase(), pick = <T>(L: T[]) => L[Math.floor(Math.random() * L.length)];
  function speak(o: any, def: FactionDef | undefined, what: Say, t = 3.5) { if (!o) return; o.say = { text: pick(def?.says?.[what] || SPEAK[what]), t }; G.sound.play('man.chat', { x: o.x, y: o.y, pitch: o.pitch }); }

  // ---------- people ----------
  const spotOf = (s: Site, i: number) => { const L = s.posts, p = L?.[i % L.length]; if (p && i < L!.length) return { x: s.x + p.x, y: s.y + p.y, a: p.a ?? Math.atan2(p.y, p.x), job: p.job, route: p.route?.map((q) => ({ x: s.x + q.x, y: s.y + q.y })) }; const k = i * 2.4 + s.x, r = i === 0 ? 2.5 : 5 + (i % 3) * 3, x = s.x + Math.cos(k) * r, y = s.y + Math.sin(k) * r; if (i % 4 === 3) { const R = (s.r ?? 16) * 0.8; return { x, y, a: k, job: 'patrol', route: [0, 1, 2, 3].map((n) => ({ x: s.x + Math.cos(k + n * 1.57) * R, y: s.y + Math.sin(k + n * 1.57) * R })) }; } return { x, y, a: k, job: i % 4 === 2 ? 'sit' : undefined, route: undefined }; };
  /** Puts everybody of one place at their post. Calling it again only adds who is missing. */
  function garrison(at: string) {
    const h = S().held[at], s = W.sites.get(at)!, def = W.defs.get(h.by), f = S().factions[h.by], gone = a().flags.fgone || {}, mine = h.by === 'player', c = mine ? null : camp(a(), { id: campId(at, h), side: side(h.by), name: s.name, x: s.x, y: s.y, r: s.r ?? 16, alarms: s.alarm ? [s.alarm] : [], power: s.power });
    for (let i = 0; i < h.men; i++) {
      const pid = pidOf(at, h, i); if (gone[pid] && !h.gone.includes(i)) h.gone.push(i); if (h.gone.includes(i) || G.person(pid)) continue; const boss = !!def && i === 0 && f.seat === at && f.leader !== 'dead', p = spotOf(s, i), route = p.route?.map((q: any) => { const e = G.world.slide(q.x, q.y, 0.3); return { x: e.x, y: e.y }; }), e = G.world.slide(p.x, p.y, 0.4), post = { x: e.x, y: e.y, a: p.a };
      const look = !def ? { ...G.player.look, hat: undefined, skin: ['#e0b088', '#8a5a3c', '#c08a60'][i % 3] } : boss && f.leader === 'alive' ? def.leader.look : def.looks[(i + h.ep) % def.looks.length];
      const o = spawnFighter(a(), { pid, x: e.x, y: e.y, lv: level(s), side: side(h.by), camp: c ? c.id : undefined, look, kit: boss ? def!.leader.kit || def!.kits[0] : def ? def.kits[i % def.kits.length] : ['pistol', 'club'][i % 2], name: boss ? W.leader(h.by) : undefined, boss, tough: boss ? 2 : 1, job: p.job, route, post, ...(mine ? { order: { k: 'hold', x: e.x, y: e.y } } : {}) }); if (o) o.faction = h.by;
    }
    if (!mine) mood(at);
  }
  /** Their people see the player the way their faction does. */
  function mood(at: string) {
    const h = S().held[at], c = a().camps.get(campId(at, h)); if (!c) return; const st = W.stance(h.by), L = ours(at); c.open = st === 'open' || st === 'friend'; setFeud(a(), side(h.by), 'player', st === 'shoot');
    if (st !== 'shoot' && (c.provoked || L.some((o) => o.mad)) && !L.some((o) => o.m === 'fight' || o.m === 'search')) { c.provoked = false; for (const o of L) { o.mad = false; o.sus = 0; } }
  }
  /** Strangers are greeted, asked for money or sent away, depending on who they come to. */
  function manners(at: string, dt: number) {
    const h = S().held[at], s = W.sites.get(at)!, def = W.defs.get(h.by)!, f = S().factions[h.by], st = W.stance(h.by), d = dist(s), r = s.r ?? 16, m = manner.get(at) || { t: 0, said: 0 }; manner.set(at, m); if (d > r + 14) { m.t = 0; m.said = 0; return; } if (st === 'shoot' || G.flags.guise === side(h.by) || wars.has(at)) return;
    const o = ours(at).filter((q) => up(q) && q.m === 'idle' && hyp(q.x - G.player.x, q.y - G.player.y) < (G.player.crouch ? 6 : 17) && G.world.ray(q.x, q.y, G.player.x, G.player.y)).sort((p, q) => dist(p) - dist(q))[0]; if (!o) return; f.met = true;
    if (st === 'open' || st === 'friend') { if (!m.said) { m.said = 1; speak(o, def, st === 'friend' ? 'friend' : 'hail'); } return; }
    if (d > r + 5) return; m.t += dt; if (!m.said) { m.said = 1; speak(o, def, st === 'toll' ? 'toll' : 'warn'); G.ui.toast(st === 'toll' ? `${def.name} want ${def.toll} ${coin()}` : `${def.name} want you gone`, 'people'); G.bus.emit('factionWarns', { id: h.by, at }); } else if (m.said === 1 && m.t > (st === 'toll' ? 14 : 7)) { m.said = 2; speak(o, def, 'last'); } else if (m.said === 2 && m.t > (st === 'toll' ? 22 : 12)) { m.said = 3; W.anger(h.by, 5, 3); mood(at); a().provoke(o); }
  }
  /** Everybody of a place that is no longer theirs runs for it. */
  function scatter(at: string, h: Held) { const k = `f:${at}:${h.ep}`, F = a().flags; for (const o of [...G.people] as any[]) if (o.pid.startsWith(k + ':')) { o.camp = null; if (h.by === 'player' || !up(o)) { if (h.by === 'player') G.removePerson(o.pid); } else { o.m = 'run'; o.quit = 1; o.mT = G.t + 8; o.fx = G.player.x; o.fy = G.player.y; } } a().camps.delete(k); if (F.fcamp) delete F.fcamp[k]; for (const p in F.fgone || {}) if (p.startsWith(k + ':')) delete F.fgone[p]; manner.delete(at); }

  // ---------- fights the player can see ----------
  function arrive(r: Raid) {
    const s = W.sites.get(r.at)!, h = S().held[r.at], def = W.defs.get(r.by)!, w = { r, pids: [] as string[], t: 0, push: 0, helped: 0 }, way = Math.atan2(s.y - G.player.y, s.x - G.player.x) + 1.2; wars.set(r.at, w); setFeud(a(), side(r.by), side(h.by), true);
    for (let i = 0; i < r.n; i++) { const k = way + (i - r.n / 2) * 0.12, d = (s.r ?? 16) + 14 + (i % 3) * 2, e = G.world.slide(s.x + Math.cos(k) * d, s.y + Math.sin(k) * d, 0.3), pid = `f:raid:${r.at}:${r.h}:${i}`, o = spawnFighter(a(), { pid, x: e.x, y: e.y, lv: level(s), side: side(r.by), look: def.looks[i % def.looks.length], kit: def.kits[i % def.kits.length], nerve: 0.75, order: { k: 'attack', x: s.x, y: s.y } }); if (o) { o.faction = r.by; w.pids.push(pid); if (!i) speak(o, def, 'raid'); } }
    G.sound.play('man.spot', s); G.ui.toast(h.by === 'player' ? `${def.name} attack ${s.name}!` : `${def.name} attack ${W.the(h.by)}`, 'people'); G.bus.emit('raidArrives', { at: r.at, by: r.by, on: h.by });
  }
  function war(at: string, w: NonNullable<ReturnType<typeof wars.get>>, dt: number) {
    const h = S().held[at], s = W.sites.get(at)!; w.t += dt; if (!h) { end(w); return; } const A = w.pids.map((p) => G.person(p)).filter(up) as any[], D = ours(at).filter(up), d = hyp(s.x - G.player.x, s.y - G.player.y);
    if ((w.push -= dt) < 0) { w.push = 6; for (const [L, T] of [[A, D], [D, A]]) for (const o of L) if (o.m === 'idle' && o.job !== 'sleep' && !(o.boss && L === D)) { const t: any = T.length ? pick(T) : s; o.order = { k: 'attack', x: t.x, y: t.y }; } }
    if (d > GONE + 4 || w.t > 240) { end(w); W.settle(w.r, A.length, D.length); return; } if (w.t < 3) return;
    if (!A.length) { end(w); W.decide(w.r, false); for (const o of D) o.order = h.by === 'player' ? { k: 'hold', x: o.post?.x ?? o.x, y: o.post?.y ?? o.y } : undefined; if (h.by === 'player') { G.ui.toast(`${s.name} held`, 'star'); G.giveXp(120); } else if (w.helped) { W.like(h.by, 6 * w.helped); G.ui.toast(`${W.name(h.by)} saw you help`, 'heart'); } }
    else if (!D.length && (h.by !== 'player' || w.t > 25) && (h.by !== 'player' || dist(s) > (s.r ?? 16) || G.player.hp <= 0)) { end(w, true); settling = true; W.decide(w.r, true); settling = false; const n = S().held[at]; if (n?.by === w.r.by) { n.men = Math.max(2, A.length); const c = camp(a(), { id: campId(at, n), side: side(n.by), name: s.name, x: s.x, y: s.y, r: s.r ?? 16, alarms: s.alarm ? [s.alarm] : [], power: s.power }) as any; A.forEach((o, i) => { o.pid = pidOf(at, n, i); o.camp = c; o.order = undefined; o.post = { x: o.x, y: o.y, a: o.a }; c.mem.add(o.pid); }); c.n0 = Math.max(c.n0, A.length); } } // the ones who won it stay
  }
  function end(w: { r: Raid; pids: string[] }, stay = false) { wars.delete(w.r.at); if (!stay) for (const p of w.pids) { const o: any = G.person(p); if (up(o)) { o.order = undefined; o.m = 'run'; o.quit = 1; o.mT = G.t + 8; o.fx = G.player.x; o.fy = G.player.y; } } const F = a().flags.fgone || {}; for (const p of w.pids) delete F[p]; }

  // ---------- screens ----------
  const said = (h: number) => { const d = Math.floor(now() - h); return d < 1 ? 'Just now' : d < 24 ? d + (d === 1 ? ' hour ago' : ' hours ago') : Math.floor(d / 24) + (d < 48 ? ' day ago' : ' days ago'); };
  function card(c: CanvasRenderingContext2D, id: string, x: number, y: number, w: number, h: number, t: number) {
    const d = W.defs.get(id)!, f = S().factions[id], dead = f.st === 'broken', [word, col] = FEEL()[W.stance(id)]; pix.rect(c, x, y, w, h, 'rgba(20,22,32,.94)'); pix.frame(c, x, y, w, h, dead ? 'cursed' : 'steel', t); pix.rect(c, x + 9, y + 10, 3, 24, '#6a6458'); pix.rect(c, x + 12, y + 10, 18, 12, d.color); pix.text(c, d.name, x + 38, y + 7, { font: 'head', c: pix.CREAM }); pix.text(c, dead ? 'Finished' : word, x + 38, y + 25, { c: dead ? pix.BAD : col }); let Y = y + 44; const put = (s: string, k = pix.CREAM) => { if (s && Y < y + h - 14) Y += pix.text(c, s, x + 10, Y, { max: w - 20, c: k }) + 3; }; put(d.about); if (dead) return;
    const L = W.places(id); put(W.leader(id) + ' leads them.', pix.DIM); put('They hold ' + L.map((k) => W.sites.get(k)!.name).join(', ') + '.', pix.DIM); const E = W.alive().filter((o) => W.feud(o, id)); if (E.length) put('They fight ' + E.map((o) => W.the(o)).join(' and ') + '.', '#d8a070'); if (S().job?.by === id) put(`You promised to empty ${W.sites.get(S().job!.at)!.name}.`, pix.LAMP); pix.text(c, 'Strength', x + 10, y + h - 15, { font: 'tiny', c: pix.DIM }); pix.bar(c, x + 48, y + h - 11, w - 60, 4, f.str / 100, d.color);
  }
  /** Everybody the player has heard of, and the news. */
  function list() {
    const L = () => C.factions.filter((d) => S().factions[d.id].met && S().factions[d.id].st !== 'waiting'), N = () => [...S().news].reverse(), mine = () => W.places('player');
    const s = menu(G, { id: 'factions', title: 'Factions', tabs: ['Who', 'News', 'Yours'], empty: 'Nothing yet.', ok: 'Look closer', rows: () => (s.tab === 0 ? L().map((d) => ({ label: d.name, note: FEEL()[W.stance(d.id)][0], right: S().factions[d.id].st === 'broken' ? 'gone' : W.places(d.id).length + '', icon: 'people', go() {} })) : s.tab === 1 ? N().map((n) => ({ label: n.text, note: said(n.h), go() {} })) : mine().map((k) => ({ label: W.sites.get(k)!.name, note: 'Every morning: ' + (Object.entries(W.sites.get(k)!.gives || {}).map(([i, n]) => n + ' ' + (ITEM[i]?.name || i).toLowerCase()).join(', ') || 'nothing'), right: W.standing(S().held[k]) + ' guards', icon: 'house', go() {} }))),
      aside: (c, x, y, w, h, r, t) => { if (s.tab === 0 && L()[r]) card(c, L()[r].id, x, y, w, h, t); else if (s.tab === 1 && N()[r]) { pix.rect(c, x, y, w, 90, 'rgba(20,22,32,.94)'); pix.text(c, said(N()[r].h), x + 10, y + 8, { font: 'tiny', c: pix.DIM }); pix.text(c, N()[r].text, x + 10, y + 22, { max: w - 20, c: pix.CREAM }); } } }); G.ui.open(s);
  }
  /** Talking to one of them. */
  function talk(id: string) {
    const d = W.defs.get(id)!, f = S().factions[id]; f.met = true; const poor = 'Not enough ' + coin(), have = () => G.has(C.pay);
    const rows = (): Row[] => { const st = W.stance(id), R: Row[] = [], j = S().job, o = !j && W.offer(id); if (st === 'toll') R.push({ label: 'Pay the toll', note: 'Good until tomorrow', icon: 'coin', right: d.toll + '', off: have() < d.toll! ? poor : undefined, go: () => { pay(d.toll!); f.pass = S().hour + 24; W.like(id, 1); const q = nearest(id); speak(q, d, 'paid'); G.ui.close(); } }); if (o) R.push({ label: `Empty ${W.sites.get(o.at)!.name}`, note: `They want ${W.the(o.from)} out of there. ${REWARD} ${coin()}, and their friendship`, icon: 'star', go: () => { S().job = { by: id, at: o.at, from: o.from, until: S().hour + 72 }; S().factions[o.from].met = true; G.ui.toast(`Empty ${W.sites.get(o.at)!.name} within three days`, 'star'); G.bus.emit('factionJob', { by: id, at: o.at }); } });
      R.push({ label: 'Give something', note: f.like >= 30 ? 'They have had enough gifts. Show them something' : 'They will think a little better of you', icon: 'heart', right: GIFT + '', off: f.like >= 30 ? 'Money only goes so far' : have() < GIFT ? poor : undefined, go: () => { pay(GIFT); W.like(id, 5); G.sound.play('ui.ok'); } }, { label: 'What is going on?', note: 'Who is who, and who fights whom', icon: 'eye', go: () => { for (const o of W.alive()) S().factions[o].met = true; list(); } }); return R; };
    G.ui.open(menu(G, { id: 'faction', title: d.name, purse: () => have() + ' ' + coin(), rows, aside: (c, x, y, w, h, _r, t) => card(c, id, x, y, w, h, t) }));
  }
  /** The flag of a place that belongs to the player. */
  function own(at: string) { const s = W.sites.get(at)!, h = () => S().held[at]; G.ui.open(menu(G, { id: 'place', title: s.name, purse: () => G.has(C.pay) + ' ' + coin(), text: () => `${W.standing(h())} of ${GUARDS} guards.`, rows: () => (!h() ? [] : [{ label: 'Hire a guard', note: 'They hold the place when somebody comes for it', icon: 'people', right: GUARD + '', off: W.standing(h()) >= GUARDS ? 'That is enough for one place' : G.has(C.pay) < GUARD ? 'Not enough ' + coin() : undefined, go: () => { pay(GUARD); h().men++; garrison(at); } }, { label: 'Give it up', note: 'Take down your flag', go: () => { W.lose(at, 'left', 6); G.ui.close(); } }]) })); }
  const nearest = (id: string) => (G.people as any[]).filter((o) => o.faction === id && up(o) && o.m === 'idle').sort((p, q) => dist(p) - dist(q))[0];
  /** Puts the player's flag up. false when somebody else is there. */
  function claim(at: string): boolean { if (S().held[at]) return false; W.take('player', at, true); W.tell(`You raised your flag at ${W.sites.get(at)!.name}.`, at, 'player'); G.ui.toast(W.sites.get(at)!.name + ' is yours', 'star'); G.sound.play('levelup'); G.bus.emit('placeClaimed', { at }); return true; }

  W.on = (what, o) => {
    if (what === 'take') { setFeuds(); const s = W.sites.get(o.at)!; if (hyp(s.x - G.player.x, s.y - G.player.y) < COME && o.by !== 'player' && !wars.has(o.at) && !settling) garrison(o.at); }
    if (what === 'feud' || what === 'peace') setFeud(a(), side(o.a), side(o.b), what === 'feud'); if (what === 'fresh') delete (a().flags.fgone || {})[`f:${o.at}:${o.ep}:${o.i}`];
    if (what === 'fall') { G.ui.toast(W.name(o.id) + ' are finished', 'people'); } if (what === 'coming' && o.on === 'player') { G.ui.toast(`${W.name(o.raid.by)} are coming for ${W.sites.get(o.raid.at)!.name}`, 'people'); G.sound.play('man.spot'); }
    if (what === 'raid' && !o.won && S().held[o.at]?.by === 'player') G.ui.toast(W.sites.get(o.at)!.name + ' held', 'star'); if (what === 'job') { G.give(C.pay, REWARD); G.ui.toast(`${W.name(o.by)} will remember this`, 'heart'); } if (what === 'day') for (const k in o.get) G.give(k, o.get[k]); G.bus.emit('faction.' + what, o);
  };
  const setFeuds = () => { for (const p of C.factions) for (const q of C.factions) if (p.id < q.id) setFeud(a(), side(p.id), side(q.id), W.feud(p.id, q.id)); };
  // a place is off the books before its people are gone, so remember who they were
  const lose = W.lose.bind(W); W.lose = (at, why, rest) => { const h = S().held[at]; if (!h) return; lose(at, why, rest); scatter(at, h); if (h.by === 'player' && why === 'taken') G.ui.toast('You lost ' + W.sites.get(at)!.name, 'people'); }; const fall = W.fall.bind(W); W.fall = (id, why) => { const L = W.places(id).map((k) => [k, S().held[k]] as [string, Held]); fall(id, why); for (const [k, h] of L) if (!S().held[k]) scatter(k, h); };

  const mod: Module = {
    id: 'factions',
    init(g) {
      G = g; wars.clear(); manner.clear(); setFeuds(); a().factions = api; a().menuRows.push(() => (W.alive().some((d) => S().factions[d].met) || W.places('player').length ? [['Factions', W.places('player').length ? W.places('player').length + ' places are yours' : 'Who holds what', list]] : []));
      g.bus.on('fighterDown', (e) => { const m = /^f:([^:]+):(\d+):(\d+)$/.exec(e.o.pid || ''), mine = e.by === 'player'; if (e.o.pid?.startsWith('f:raid:')) { const w = [...wars.values()].find((q) => q.pids.includes(e.o.pid)); if (mine) { W.anger(e.o.faction, 4); if (w) w.helped++; } return; } const h = m && S().held[m[1]]; if (!h || h.ep !== +m![2]) return; const i = +m![3]; if (!h.gone.includes(i)) h.gone.push(i); if (h.by === 'player') return; const id = h.by, boss = !!e.o.boss; if (mine) W.anger(id, boss ? 20 : e.quiet ? 3 : 6); if (boss && e.how === 'dead') { G.bus.emit('factionLeaderDown', { id, by: e.by }); W.behead(id); } });
      g.bus.on('provoked', (e) => { const id = String(e.side || '').slice(2); if (String(e.side).startsWith('f:') && S().factions[id] && W.stance(id) !== 'shoot') W.anger(id, W.stance(id) === 'friend' ? 30 : 8, 6); });
      g.bus.on('campClear', (e) => { const m = /^f:([^:]+):(\d+)$/.exec(e.camp || ''), h = m && S().held[m[1]]; if (!h || h.ep !== +m![2] || wars.has(m![1])) return; const s = W.sites.get(m![1])!; W.lose(s.id, 'cleared'); W.tell(`${s.name} is empty.`, s.id); G.giveXp(120); G.ui.toast(s.name + ' is empty. You could raise your flag', 'star'); G.bus.emit('placeCleared', { at: s.id, from: h.by, quiet: !!e.quiet }); });
    },
    update(g, dt) {
      if ((slow += dt) < 0.25) return; const d = slow; slow = 0; if (Math.floor(now()) > S().hour) W.run(now(), g.player);
      for (const [at, w] of [...wars]) war(at, w, d); for (const r of [...S().raids]) if (r.live && !wars.has(r.at)) { const s = W.sites.get(r.at)!, q = hyp(s.x - g.player.x, s.y - g.player.y); if (q < COME) arrive(r); else if (q > W.near) W.settle(r); }
      for (const at in S().held) { const s = W.sites.get(at)!; if (dist(s) > COME) continue; garrison(at); if (S().held[at].by !== 'player') manners(at, d); }
    },
    draw(g) { if (!(g as any).started) return; const P = g.fx.parts; /* not behind the title, where nobody holds anything yet */ for (const s of C.sites) { if (dist(s) > 60) continue; const h = S().held[s.id]; P.reset(); P.indoor = g.world.indoor(s.x, s.y) ? 1 : 0; const F = yawFrame(s.x, s.y, 0, 0); P.cyl(F, 0, 0, 1.7, 0.1, 3.4, '#6a6458'); P.cyl(F, 0, 0, 0.1, 0.6, 0.2, '#4a463e'); if (h) { const c = h.by === 'player' ? '#f0e6c8' : W.defs.get(h.by)!.color; for (let i = 0; i < 4; i++) P.box(F, 0.2 + i * 0.3, Math.sin(g.t * 3.4 - i * 0.9) * 0.05 * (i + 1), 2.95 - i * 0.02, 0.3, 0.05, 0.74 - i * 0.03, c); } P.reset(); } },
    interact(g) {
      const L: any[] = []; for (const s of C.sites) { if (dist(s) > 2) continue; const h = S().held[s.id]; if (!h) { if (!(g as any).hot) L.push({ x: s.x, y: s.y, r: 2, label: 'Raise your flag', hold: true, go: () => claim(s.id) }); } else if (h.by === 'player') L.push({ x: s.x, y: s.y, r: 2, label: s.name, go: () => own(s.id) }); }
      for (const o of g.people as any[]) if (o.faction && o.faction !== 'player' && o.m === 'idle' && up(o) && dist(o) < 1.9 && W.stance(o.faction) !== 'shoot') L.push({ x: o.x, y: o.y, r: 1.9, h: 1.7, label: 'Talk', go: () => talk(o.faction) }); return L;
    },
    save() { return S(); }, load(d) { W.load(d); },
  };
  const mapPins = () => { const L: any[] = []; for (const at in S().held) { const h = S().held[at], s = W.sites.get(at)!; if (h.by === 'player') L.push({ x: s.x, y: s.y, icon: 'house', c: '#f0e6c8', label: s.name }); else if (S().factions[h.by].met) L.push({ x: s.x, y: s.y, icon: S().job?.at === at ? 'star' : 'people', c: W.defs.get(h.by)!.color, label: W.name(h.by) }); } return L; };
  const api = { world: W, claim, talk, list, /** the posts of a place, for a module that moves people about */ posts: (at: string) => { const h = S().held[at]; return h ? Array.from({ length: h.men }, (_, i) => ({ pid: pidOf(at, h, i), ...spotOf(W.sites.get(at)!, i) })) : []; } }; return { ...mod, mapPins, ...api };
}
