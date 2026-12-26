// Cutscenes in the running game: the camera, people who walk and speak, black bars, and skipping. The format is in script.ts, the order of things in run.ts, the content in game/scenes.ts.
import type { Game, Input, Module, Screen } from '../../src/api';
import { prompt, rect, text, width, wrap, CREAM, DIM, LAMP } from '../../src/pix';
import { TEX } from '../../src/tex';
import { angDiff, clamp, damp, ease, hyp, lerp, turn } from '../../src/util';
import { BASES, makeWeapon } from '../../game/data';
import { FLOOR } from '../../game/sounds';
import { POSES } from './poses';
import { Host, Mark, Run } from './run';
import { parse, Scene, Step } from './script';
import type { Content, Options } from './types';
export type { Content, Options, Place } from './types';

const NORMAL = 22, WALK = 1.6, RUN = 4.4, EVERY = 0.25, secs = (s: string) => clamp(1.8 + s.length * 0.065, 2.8, 11);
interface Shot { x: number; y: number; ht: number }

export function cutscenes(C: Content, opts: Options = {}) {
  const scenes = new Map<string, Scene>(parse(C.script).map((s) => [s.id, s])), list = [...scenes.values()], signals = new Set(list.map((s) => s.on).filter(Boolean) as string[]);
  let G: any, run: Run | null = null, queue: string[] = [], seen: string[] = [], waiting: any = null, wait = 0, clock = 0;
  // the picture
  let shot: Shot = { x: 0, y: 0, ht: NORMAL }, chase: string | null = null, black = 0, bars = 0, hint = 0, line: { who: string; L: string[]; t: number; go: boolean } | null = null, card: { a: string; b: string; t: number; T: number } | null = null, home: { t: number; from: Shot } | null = null, hour = 0, timed = false;
  /** people the scene has touched, and how they were before */
  const touched = new Map<string, { o: any; mode: string; hidden: boolean; moved: boolean; pose: string }>(), extras = new Set<string>();

  // ---------- who and where ----------
  const body = (w: string): any => { const o = w === 'player' ? G.player : G.person(extras.has(w) ? 'cast.' + w : w); return o && !o.dead ? o : null; };
  function actor(w: string) { const o = body(w); if (!o) return null; let q = touched.get(w); if (!q || q.o !== o) { q = { o, mode: o.mode, hidden: !!(w === 'player' ? o.ghost : o.hidden), moved: false, pose: '' }; touched.set(w, q); if (o.mode && o.mode !== 'stand') o.mode = 'stand'; } return q; }
  const spot = (at: string): { x: number; y: number } | null => (Object.hasOwn(C.places, at) ? C.places[at] : body(at)), name = (w: string) => (w === '*' ? '' : C.cast?.[w]?.name || C.people?.[w]?.name || (w === 'player' ? 'You' : w));
  function put(w: string, at: string) {
    const p = C.places[at], d = C.cast?.[w]; if (d && !extras.has(w)) { extras.add(w); G.spawnPerson({ pid: 'cast.' + w, name: d.name, look: d.look, x: p.x, y: p.y, lv: p.lv || 0, immortal: true, calm: true, noLook: true, vis: 1, weapon: d.weapon && Object.hasOwn(BASES, d.weapon) ? makeWeapon((window as any).rng, { base: d.weapon }) : undefined }); }
    const q = actor(w); if (!q) return; const o = q.o; q.moved = true; if (w === 'player') { if ((p.lv || 0) !== G.world.level) G.goLevel(p.lv || 0, p.x, p.y); } else G.floors.put('people', o, p.lv || 0);
    const c = G.world.at(p.lv || 0, () => G.world.slide(p.x, p.y, o.r || 0.28)); o.x = c.x; o.y = c.y; o.vx = o.vy = 0; o.path = null; if (p.a !== undefined) o.a = p.a;
  }
  /** One step of somebody on their way. true when they are there. */
  function walk(o: any, to: { x: number; y: number }, s: { path: any[] | null; t: number }, sp: number, dt: number): boolean {
    const w = G.world, left = hyp(to.x - o.x, to.y - o.y), stop = () => { o.vx = o.vy = 0; o.run = 0; if (o !== G.player) o.wx = o.wy = 0; }; if (left < 0.35) { stop(); return true; }
    if ((s.t -= dt) <= 0) { s.t = 1.2; s.path = w.clearWalk(o.x, o.y, to.x, to.y) ? null : w.path(o.x, o.y, to.x, to.y); } while (s.path?.length && hyp(s.path[0].x - o.x, s.path[0].y - o.y) < 0.45) s.path.shift(); const n = s.path?.[0] || to, a = Math.atan2(n.y - o.y, n.x - o.x);
    o.a = turn(o.a, a, dt * 8); const v = sp * Math.max(0.15, Math.cos(angDiff(o.a, a))); o.vx = damp(o.vx || 0, Math.cos(a) * v, 10, dt); o.vy = damp(o.vy || 0, Math.sin(a) * v, 10, dt); const ox = o.x, oy = o.y, c = w.slide(o.x + o.vx * dt, o.y + o.vy * dt, Math.min(o.r || 0.28, 0.3)); o.x = c.x; o.y = c.y; const m = hyp(o.x - ox, o.y - oy);
    if (c.hit && m < sp * dt * 0.5) { const e = G.edgeBetween(o.x, o.y, o.x + Math.cos(a) * 0.9, o.y + Math.sin(a) * 0.9); if (e && w.edge(e.x, e.y, e.d) === 4) { w.setEdge(e.x, e.y, e.d, 5); G.sound.play('door.open', o); } }
    o.run = damp(o.run || 0, sp > 3 ? 1 : 0, 8, dt); o.amp = damp(o.amp || 0, clamp(m / dt / 0.9), 8, dt); const was = Math.floor(o.ph / Math.PI); o.ph += m * (sp > 3 ? 1.9 : 2.75); if (Math.floor(o.ph / Math.PI) !== was) G.sound.play('step.' + (FLOOR[TEX[w.material(o.x, o.y)]] || 'road'), { x: o.x, y: o.y, vol: 0.45 }); return false;
  }

  // ---------- the camera ----------
  const aim = (s: Step): Shot => { const p = (s.at && spot(s.at)) || shot; return { x: p.x, y: p.y, ht: s.zoom ? Math.round(s.zoom * NORMAL) : shot.ht }; };
  /** counts the moves of the camera, of the lens, and the fades: one that still runs beside other steps ends when the next begins, or it would pull the picture away again */ let move = 0, lens = 0, veil = 0;
  const look = (to: Shot) => { move++; lens++; shot = to; chase = null; }, glide = (from: Shot, to: () => Shot, T: number) => { let t = 0; const own = ++move; lens++; return (dt: number) => { if (own !== move) return true; t += dt; const k = ease(t / Math.max(0.01, T)), b = to(); shot = { x: lerp(from.x, b.x, k), y: lerp(from.y, b.y, k), ht: t >= T ? b.ht : lerp(from.ht, b.ht, k) }; return t >= T; }; };
  /** the streets around a far shot have to be there before it is seen */
  const load = (p: { x: number; y: number }) => { G.world.focus(p.x, p.y); while (G.world.queue.length) G.world.pump(8); };

  // ---------- steps ----------
  const now = (f: () => void) => { f(); return null; };
  const told = (s: string) => opts.words?.(G, s) ?? s;
  const host: Host = {
    test: (c) => (opts.test ? opts.test(G, c) : true),
    apply(s) {
      switch (s.op) {
        case 'cut': case 'pan': look(aim(s)); break; case 'follow': move++; if (s.zoom) { lens++; shot = { ...shot, ht: Math.round(s.zoom * NORMAL) }; } chase = s.who!; break; case 'zoom': lens++; shot = { ...shot, ht: Math.round(s.zoom! * NORMAL) }; break;
        case 'fade': veil++; black = +s.on!; break; case 'time': G.hour = s.n!; timed = true; break; case 'put': put(s.who!, s.at!); break;
        case 'walk': { const q = actor(s.who!), p = C.places[s.at!]; if (!q || hyp(p.x - q.o.x, p.y - q.o.y) < 0.4) break; const a = Math.atan2(p.y - q.o.y, p.x - q.o.x); put(s.who!, s.at!); if (p.a === undefined) q.o.a = a; q.pose = ''; q.o.run = 0; break; }
        case 'face': { const q = actor(s.who!), p = spot(s.at!); if (q && p) q.o.a = Math.atan2(p.y - q.o.y, p.x - q.o.x); break; }
        case 'pose': { const q = actor(s.who!); if (q) q.pose = s.text === 'none' ? '' : s.text!; break; }
        case 'hide': case 'show': { const q = actor(s.who!); if (q) q.o[s.who === 'player' ? 'ghost' : 'hidden'] = s.op === 'hide'; break; }
        case 'do': opts.effect?.(G, s.text!); break;
      }
    },
    begin(s) {
      switch (s.op) {
        case 'cut': return now(() => { const to = aim(s); if (hyp(to.x - G.cam.x, to.y - G.cam.y) > 30) load(to); look(to); });
        case 'pan': { const from = shot; chase = null; return glide(from, () => aim({ ...s, zoom: s.zoom ?? from.ht / NORMAL }), s.n!); }
        case 'zoom': { let t = 0; const own = ++lens, a = shot.ht, b = Math.round(s.zoom! * NORMAL); return (dt) => { if (own !== lens) return true; t += dt; shot = { ...shot, ht: t >= s.n! ? b : lerp(a, b, ease(t / s.n!)) }; return t >= s.n!; }; }
        case 'fade': { const own = ++veil, a = black, b = +s.on!; let t = 0; return (dt) => { if (own !== veil) return true; t += dt; black = lerp(a, b, clamp(t / Math.max(0.01, s.n!))); return t >= s.n!; }; }
        case 'wait': { let t = 0; return (dt) => (t += dt) >= s.n!; }
        case 'title': { const [a, b = ''] = told(s.text!).split('|').map((q) => q.trim()), T = 3.2 + (a + b).length * 0.03, own = (card = { a, b, t: 0, T }); return () => own !== card || own.t >= T; }
        case 'walk': {
          const q = actor(s.who!), p = C.places[s.at!]; if (!q || (p.lv || 0) !== (s.who === 'player' ? G.world.level : q.o.lv || 0)) return now(() => host.apply(s)); q.moved = true; q.pose = ''; const sp = s.on ? RUN : WALK, way = { path: null, t: 0 }; let t = 0; const most = (hyp(p.x - q.o.x, p.y - q.o.y) / sp) * 2.2 + 3;
          return (dt) => { if (dt <= 0) return false; if (!body(s.who!)) return true; t += dt; if (walk(q.o, p, way, sp, dt)) { if (p.a !== undefined) q.o.a = p.a; return true; } if (t < most) return false; host.apply(s); return true; }; // somebody who is stuck is put there, so no scene can hang
        }
        case 'face': { const q = actor(s.who!), p = spot(s.at!); if (!q || !p) return null; return (dt) => { const a = Math.atan2(p.y - q.o.y, p.x - q.o.x); q.o.a = turn(q.o.a, a, dt * 7); return Math.abs(angDiff(q.o.a, a)) < 0.05; }; }
        case 'say': { if (s.who !== '*' && s.who !== 'player' && !body(s.who!)) return null; const said = told(s.text!), own = (line = { who: s.who!, L: wrap(said, 400), t: secs(said), go: false }); G.bus.emit('scene.line', { who: s.who, name: name(s.who!), text: said }); return (dt) => { if ((own.t -= dt) > 0 && !own.go && line === own) return false; if (line === own) line = null; return true; }; }
        case 'shake': return now(() => G.fx.shake(s.n!)); case 'sound': return now(() => G.sound.play(s.text!));
        default: return now(() => host.apply(s));
      }
    },
  };

  // ---------- a scene from start to end ----------
  const view = (dt: number) => { if (chase) { const o = body(chase); if (o) shot = { ...shot, x: damp(shot.x, o.x, 5, dt), y: damp(shot.y, o.y, 5, dt) }; } const close = (o: any) => hyp(o.x - shot.x, o.y - shot.y) < 12; G.cut = { ...shot, open: close(G.player) || [...touched.values()].some((q) => close(q.o)) }; }; // roofs stay on unless somebody of the scene could be under them
  function start(id: string, mark?: Mark & { hour?: number }) {
    const s = scenes.get(id)!, p = G.player; if (!seen.includes(id)) seen.push(id); touched.clear(); extras.clear(); black = bars = clock = 0; line = card = home = null; chase = null; hint = 3; hour = G.hour; timed = false; shot = { x: G.cam.x, y: G.cam.y, ht: G.ht };
    p.vx = p.vy = p.ready = p.run = 0; p.crouch = false; p.anim = { k: 'none', t: 0, d: 1 }; p.grab = 0; G.cut = { ...shot }; for (const w in C.cast) if (C.cast[w].at && s.steps.some((q) => q.who === w || q.at === w)) put(w, C.cast[w].at!);
    if (mark?.hour !== undefined) hour = G.hour = mark.hour; run = new Run(s, host, mark); if (mark) load(shot); G.bus.emit('scene.start', { id });
    if ((window as any).skipScenes) { run.finish(); end(true); return; } G.ui.hidden = true; G.ui.open(film); view(0);
  }
  function end(skipped: boolean) {
    const id = run!.scene.id, shown = G.ui.screen === film; run = null; home = null; line = card = null; const p = G.player;
    for (const [w, q] of touched) { q.o.pose = undefined; if (w === 'player') q.o.ghost = q.hidden || undefined; else { q.o.hidden = q.hidden; if (q.mode) q.o.mode = q.moved && q.mode !== 'follow' ? 'stand' : q.mode; } q.o.vx = q.o.vy = 0; if (w !== 'player') q.o.wx = q.o.wy = 0; }
    for (const w of extras) G.removePerson('cast.' + w); touched.clear(); extras.clear(); if (timed) G.hour = hour; G.cut = null; if (shown) { G.ht = G.htT; G.cam.x = p.x; G.cam.y = p.y; } G.world.focus(p.x, p.y); while (G.world.queue.length) G.world.pump(8); p.inv = Math.max(p.inv, 1.5);
    G.ui.hidden = false; if (shown) G.ui.close(); if (black > 0) { G.ui.fadeV = black; G.ui.fade(0, 0.6); } G.bus.emit('scene.end', { id, skipped }); wait = 0.4;
  }
  /** Skips the scene that is playing: the picture goes black for a moment, and everything is as if it had been watched. */
  function skip() { if (!run) return; const r = run; r.finish(); black = 1; end(true); }

  const film: Screen & { film: true } = {
    id: 'scene', live: true, film: true,
    update(i: Input, dt: number) {
      if (!run) { G.ui.close(); return; } clock += dt; bars = Math.min(1, bars + dt * 2.2); hint = Math.max(0, hint - dt);
      if (i.back) { if (hint > 0) { G.sound.play('ui.back'); skip(); return; } hint = 3; } else if (i.ok || i.click) { if (line) { line.go = true; G.sound.play('ui.move'); } else if (card && card.t > 0.6) card.t = Math.max(card.t, card.T - 0.5); else hint = 3; }
      if (card && (card.t += dt) >= card.T) card = null;
      if (home) { home.t += dt; const k = ease(home.t / 0.7), p = G.player; shot = { x: lerp(home.from.x, p.x, k), y: lerp(home.from.y, p.y, k), ht: lerp(home.from.ht, G.htT, k) }; view(dt); if (home.t >= 0.7) end(false); return; }
      const over = run.update(dt), p = G.player; view(dt); if (!run) return;
      for (const [w, q] of touched) { q.o.pose = q.pose ? POSES[q.pose](clock) : undefined; if (line?.who === w && w !== 'player' && !q.pose) q.o.pose = { jaw: Math.max(0, Math.sin(clock * 17)) * 0.8 }; }
      if (over) { if (black > 0.5 || hyp(shot.x - p.x, shot.y - p.y) > 25) { if (black < 1) { black = Math.min(1, black + dt * 3); return; } end(false); } else { black = 0; chase = null; home = { t: 0, from: shot }; } }
    },
    draw(c, W, H) {
      if (!run) return; const k = home ? 1 - ease(home.t / 0.7) : ease(bars), top = Math.round(30 * k), low = Math.round(54 * k); if (black > 0) { c.fillStyle = `rgba(6,6,12,${black})`; c.fillRect(0, 0, W, H); } rect(c, 0, 0, W, top, '#06060c'); rect(c, 0, H - low, W, low + 1, '#06060c');
      if (line) { const n = line.who === '*' ? '' : name(line.who), y = H - 50 + (n ? 0 : 6) - Math.max(0, line.L.length - 3) * 13; if (n) text(c, n, W / 2, y, { align: 'center', c: LAMP }); line.L.forEach((s, j) => text(c, s, W / 2, y + (n ? 14 : 2) + j * 13, { align: 'center', c: n ? CREAM : '#c8cedb' })); }
      if (card) { const a = ease(clamp(card.t * 1.6)) * ease(clamp((card.T - card.t) * 2)), y = Math.round(H * 0.36); text(c, card.a, W / 2, y, { font: 'big', align: 'center', c: CREAM, shadow: '#0c0e14', a }); if (card.b) text(c, card.b, W / 2, y + 34, { align: 'center', c: LAMP, shadow: '#0c0e14', a }); }
      if (hint > 0 && !home) { const s = 'Skip'; c.globalAlpha = clamp(hint * 2) * k; prompt(c, 'back', W - 16 - width(s) - 34, 9, G.input, s, DIM); c.globalAlpha = 1; }
    },
  };

  // ---------- when they start ----------
  const allowed = (s: Scene) => (!s.if || host.test(s.if)) && s.needs.every((w) => !!body(w)), fresh = (s: Scene) => s.again || !seen.includes(s.id), ask = (s: Scene) => { if (!queue.includes(s.id) && run?.scene !== s) queue.push(s.id); };
  function signal(what: string) { for (const s of list) if (s.on === what && fresh(s) && allowed(s)) ask(s); }
  /** nothing else is going on, and nobody is after the player */
  const calm = (s: Scene) => { const p = G.player; return !G.ui.screen && !p.down && (s.riding || !p.vehicle) && !p.z && !p.fall && p.anim.k !== 'dodge' && p.anim.k !== 'vault' && (s.any || (!(p.grab > 0) && !G.hot && !G.foes.some((d: any) => !d.dead && d.st === 'chase' && hyp(d.x - p.x, d.y - p.y) < 20))); };
  const api = {
    /** Plays a scene as soon as the player is free: after the conversation, the fight or the drive. */ play(id: string) { const s = scenes.get(id); if (!s) throw new Error('No scene called ' + id); ask(s); },
    skip, signal, /** the id of the scene that is playing */ get now() { return run?.scene.id || null; }, seen: (id: string) => seen.includes(id),
  };
  const mod: Module = {
    id: 'cutscenes',
    init(g) {
      G = g; run = null; G.scenes = api; wait = 0; const d = waiting; waiting = null; G.ui.hidden = false; const wake = () => { if (d?.now && scenes.has(d.now.id)) start(d.now.id, d.now); }; g.bus.on('loaded', wake);
      for (const e of new Set([...signals, ...Object.keys(C.events || {})])) if (/^[\w.]+$/.test(e)) g.bus.on(e, (x) => { signal(e); const s = C.events?.[e]?.(x); if (s) signal(s); });
    },
    update(g, dt) {
      if (run) { for (const L of [g.foes, g.people] as any[][]) for (const o of L) if (![...touched.values()].some((q) => q.o === o)) o.amp = damp(o.amp || 0, 0, 9, dt); return; } if ((wait -= dt) > 0) return; wait = EVERY; const p = g.player;
      for (const s of list) if (s.at && fresh(s) && !queue.includes(s.id)) { const a = C.places[s.at]; if (a && (a.lv || 0) === g.world.level && hyp(a.x - p.x, a.y - p.y) <= (a.r || 3) && allowed(s)) ask(s); }
      queue = queue.filter((id) => scenes.has(id)); const s = scenes.get(queue[0]); if (s && calm(s)) { queue.shift(); if (s.needs.every((w) => !!body(w))) start(s.id); }
    },
    save: () => ({ v: 1, seen, queue, now: run && !home ? { ...run.mark(), hour } : null }),
    load(d) { waiting = d; seen = d?.seen?.slice() || []; queue = d?.queue?.slice() || []; run = null; },
  };
  return { ...mod, play: api.play, skip, signal, seen: api.seen, get now() { return api.now; } };
}
