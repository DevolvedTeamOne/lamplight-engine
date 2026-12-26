// The director: it watches how the player is doing, lets things build up, peak and calm down again, and picks what happens next so that it fits.
// types.ts says what an event is made of, rules.ts decides, stage.ts puts it into the world, events.ts has a set to start with. A game without it is not changed in any way.
import type { Game, Module } from '../../src/api';
import { OPTIONS } from '../../src/options';
import { hyp, lerp } from '../../src/util';
import { Judge, moodOf, pace, type Verdict } from './rules';
import { Stage } from './stage';
import type { Content, DramaEvent, End, Facts, Past, Phase, Piece, Running } from './types';
export * from './types'; export { Judge, checkEvents, moodOf } from './rules';

/** how full the world is in each phase, times what the game itself wants */ const FULL: Record<Phase, number> = { calm: 0.85, build: 1.1, peak: 1.15, breathe: 0.45 };
/** seconds after a start or a load in which nothing begins */ const SETTLE = 40, TRAIL = 180;

export function director(C: Content) {
  const J = new Judge(C, moodOf(C.mood), C.pace ?? 1, C.first ?? 3), holds = new Set<string>(); let G: any, stage: Stage, base = 1, herds = false, slow = 0, born = 0, on = C.on !== false, was = false; const chosen: { mood: number | null; tune: number | null } = { mood: null, tune: null };
  /** how things have been, a sample every two seconds, for the developer tools */ const trail: { t: number; tension: number; danger: number; phase: Phase; id?: string; tone?: string }[] = []; let sampled = 0;
  if (C.choice) { const o = { page: 'Comfort', key: 'drama', name: 'Director', note: 'How hard the game is on you when things happen by themselves.', start: 0, choices: ['As the game wants', 'Kind', 'Fair', 'Cruel'] }; if (!OPTIONS.some((q) => q.key === o.key)) OPTIONS.push(o); }

  // ---------- what it knows ----------
  const now = () => G.day * 24 + G.hour, mood = () => { if (chosen.tune !== null) return chosen.tune; const s = C.choice && G?.settings?.drama; return s ? [0, 0, 0.5, 1][s] : chosen.mood ?? moodOf(C.mood); };
  /** danger, tension and need: from the game if it has its own, else from g.pulse */ const feel = (): { danger: number; tension: number; need: number; quiet: number } => ({ danger: G.pulse.danger, tension: G.pulse.tension, need: G.pulse.need, quiet: G.pulse.quiet, ...C.read?.(G) });
  function facts(): Facts {
    const P = feel();
    const p = G.player, w = G.world, d = w.land.districtAt(p.x, p.y), W = G.weather; let houses = 0; for (const b of w.buildings.values()) if (hyp(b.x + b.w / 2 - p.x, b.y + b.h / 2 - p.y) < 45) houses++; const close = (o: any, r: number) => !o.dead && hyp(o.x - p.x, o.y - p.y) < r;
    return { hour: G.hour, day: G.day, stage: G.stage, now: now(), night: G.night > 0.5, inside: w.indoor(p.x, p.y), home: G.isHome(), driving: !!p.vehicle, upstairs: w.level !== 0, town: houses > 2, company: G.people.some((o: any) => o.mode === 'follow' && !o.dead), power: G.power, district: d?.id || '', region: d?.region || '', weather: G.atmos?.w?.k || (W.rain > 0.5 ? 'rain' : W.fog > 0.5 ? 'fog' : 'clear'),
      rain: W.rain, fog: W.fog, danger: P.danger, tension: P.tension, need: P.need, foes: G.foes.filter((o: any) => close(o, 60)).length, people: G.people.filter((o: any) => close(o, 60) && !o.fi).length, ...C.facts?.(G) };
  }
  /** Why nothing may begin at this moment, or null. */
  function held(): string | null {
    const p = G.player; if ((window as any).noDrama) return 'a test runs'; if (G.cut) return 'a cutscene plays'; if (p.down || p.ghost) return 'the player is down'; if (G.ui.screen && !G.ui.screen.live) return 'a screen is open'; if (holds.size) return [...holds][0]; if (G.flags.safe) return 'the player is safe'; if (G.world.level) return 'the player is upstairs or below'; const own = C.hold?.(G); if (own) return own; if (G.t - born < SETTLE) return 'the game has only just begun'; return null;
  }
  /** What stands against an event beside the rules: the place, the vehicle, home, a fight that is going on. */
  function against(e: DramaEvent, f: Facts): string | null {
    if (J.S.on.some((r) => !r.end && (e.alone || J.by.get(r.id)?.alone))) return 'something else is going on'; if (f.danger > 0.35 && !(e.tone === 'danger' && J.S.phase === 'peak')) return 'the player is busy fighting'; if (e.at && f.driving && !e.when?.driving) return 'the player is driving'; if (e.tone === 'danger' && f.home && !e.when?.home && J.mood < 0.75) return 'the player is at home'; return stage.lacks(e);
  }
  function table(): Verdict[] { const f = facts(); return J.table(f, G).map((v) => { if (!v.score) return v; const a = against(J.by.get(v.id)!, f); return a ? { ...v, score: 0, why: a } : v; }).sort((a, b) => b.score - a.score); }

  // ---------- making it happen ----------
  /** Starts an event at a place out of sight. Gives back why not, or null when it began. */
  function begin(id: string, force = false): string | null {
    const e = J.by.get(id); if (!e) return 'there is no such event'; const f = facts(), p = G.player; if (force) { const l = stage.lacks(e); if (l) return l; if (e.at && G.world.level) return 'the player is upstairs or below'; }
    const q = e.at ? stage.place(e.at) : { x: p.x, y: p.y }; if (!q) return 'there is no place for it out of sight'; const from = J.cause(e, f.now) || (force && e.after ? J.S.past.filter((x) => x.id === e.after!.id).pop() : undefined) || undefined; if (from) from.used = true;
    J.began(id, f.now, q.x, q.y); const due: Running['due'] = []; let t = 0; for (const x of e.omen || []) due.push({ t: (t += x.wait || 0), p: x, omen: true }); t = Math.max(t, e.lead || 0); for (const x of e.stage) due.push({ t: (t += x.wait || 0), p: x });
    const r: Running = { uid: J.S.next++, id, x: q.x, y: q.y, lv: G.world.level, age: 0, due, cast: [], from }; J.S.on.push(r); if (trail.length) Object.assign(trail[trail.length - 1], { id: e.name, tone: e.tone }); G.bus.emit('director.event', { id, tone: e.tone, x: q.x, y: q.y }); return null;
  }
  const past = (r: Running): Past | undefined => { for (let i = J.S.past.length; i--; ) if (J.S.past[i].id === r.id) return J.S.past[i]; };
  /** An event is over, in this way. Its people leave, and the book remembers them. */
  function finish(r: Running, end: string) {
    if (r.end) return; const e = J.by.get(r.id)!, x: End = e.ends?.[end] || {}, p = past(r); r.end = end; r.endT = r.age; r.due = r.due.filter((d) => d.p.do === 'power'); for (const m of r.cast) if (m.kind === 'person') { delete G.marks[m.pids?.[0] || '']; if (m.spec.to === 'player') m.spec.to = undefined; }
    if (p) { p.end = end; p.x = Math.round(r.cast.length ? stage.of(r, r.cast[0].as)[0]?.x ?? r.x : r.x); p.y = Math.round(r.cast.length ? stage.of(r, r.cast[0].as)[0]?.y ?? r.y : r.y); p.cast = {}; for (const m of r.cast) if (m.kind === 'person') p.cast[m.as] = { name: m.spec.name, look: m.spec.look }; if (!Object.keys(p.cast).length) delete p.cast; }
    let t = r.age; for (const q of x.then || []) r.due.push({ t: (t += q.wait || 0), p: q }); if (x.xp) G.giveXp(x.xp); if (x.shock) G.pulse.shock(x.shock); G.bus.emit('director.end', { id: r.id, tone: e.tone, end }); G.saveSoon();
  }
  function perform(r: Running, dt: number) {
    const e = J.by.get(r.id)!; r.age += dt; const p = G.player, lead = e.lead || 0;
    // the player walked on while the signs were heard: the place moves along, or nothing comes of it
    if (e.at && !r.cast.some((m) => !m.omen) && !r.end && r.age >= lead && r.due.some((d) => !d.omen) && (!stage.hidden(r.x, r.y) || hyp(r.x - p.x, r.y - p.y) > (e.at.to ?? 46) * 1.7)) { const q = G.world.level ? null : stage.place(e.at, 30); if (q) { r.x = q.x; r.y = q.y; } else if (r.age > lead + 25) { drop(r); return; } else return; }
    for (const d of [...r.due].sort((a, b) => a.t - b.t)) { if (d.t > r.age) break; const had = r.cast.length; if (stage.play(r, d.p)) { r.due.splice(r.due.indexOf(d), 1); if (d.omen) for (const m of r.cast.slice(had)) m.omen = true; } else if (r.age > d.t + 60) r.due.splice(r.due.indexOf(d), 1); else break; } // no room or somebody is looking: a moment later
    stage.move(r); if (!r.end) { const v = stage.verdict(r, e); if (v) finish(r, v); else if (r.age > lead + (e.lasts ?? 180)) finish(r, 'over'); } else if (!r.due.length && stage.clear(r)) J.S.on.splice(J.S.on.indexOf(r), 1);
  }
  /** It never came to pass: as if it had not been chosen. */
  function drop(r: Running) { const S = J.S, p = past(r); if (p && !p.end) S.past.splice(S.past.indexOf(p), 1); S.count[r.id] = Math.max(0, (S.count[r.id] || 1) - 1); if (r.from) r.from.used = false; S.on.splice(S.on.indexOf(r), 1); S.gap = Math.min(S.gap, 20); }
  const power = (p: Piece) => p.do === 'hush';
  function think(dt: number) {
    const S = J.S, stop = held(); J.mood = mood(); const f = feel(), old = J.step(dt, f, !!stop); if (old) G.bus.emit('director.phase', { phase: S.phase, was: old });
    const hush = S.on.some((r) => !r.end && J.by.get(r.id)!.stage.some(power)); G.foeK = base * (hush ? 0.1 : lerp(1, FULL[S.phase], 0.9)) * lerp(0.9, 1.08, J.mood);
    if (stop || S.gap > 0) return; const T = table(), tried = new Set<string>(); for (let i = 0; i < 4; i++) { const v = J.choose(T, J.R.f(), tried); if (!v) break; if (!begin(v.id)) return; tried.add(v.id); } S.gap = 12; // nothing fits here: look again soon
  }

  const api = {
    get phase() { return J.S.phase; }, get mood() { return J.mood; }, /** 0 kind to 1 cruel, or null for what the game wants */ set mood(m: any) { chosen.mood = m === null ? null : moodOf(m); J.mood = mood(); },
    /** the same for the developer tools: goes before what the player chose in the settings */ tune(m: number | null) { chosen.tune = m; J.mood = mood(); },
    get on() { return on; }, set on(v: boolean) { on = v; if (!v) quiet(); },
    /** Leave the player alone for now, for a reason you can name: hold('the finale', true). Say it again with false when it is over. */ hold(why: string, yes: boolean) { if (yes) holds.add(why); else holds.delete(why); },
    /** Makes an event happen as soon as there is a place for it, whatever the rules say. Gives back why it cannot, or null. */ trigger: (id: string) => begin(id, true),
    /** Ends an event that is running. */ end(id: string, how = 'over') { const r = J.S.on.find((q) => q.id === id && !q.end); if (r) finish(r, how); return !!r; },
    /** goes on to a phase */ go(p: Phase) { const o = J.S.phase; J.S.phase = p; J.S.t = 0; if (o !== p) G.bus.emit('director.phase', { phase: p, was: o }); },
    /** the next choice is due now */ hurry() { J.S.gap = 0; born = -1e9; }, facts, table, held, stage: () => stage, judge: J, trail, events: C.events, pace: (k: 'calm' | 'build' | 'peak' | 'breathe') => pace(k, J.mood) / J.speed,
    /** what happened, the newest last */ get past() { return J.S.past; }, get running() { return J.S.on; },
  };
  function quiet() { if (!G) return; G.foeK = base; G.herdsOn = herds; }

  const mod: Module = {
    id: 'director',
    init(g) {
      G = g; stage = new Stage(G, C, J, facts); stage.done = finish; base = G.foeK; herds = G.herdsOn; born = G.t; slow = sampled = 0; trail.length = 0; holds.clear(); (G as any).director = api; J.mood = mood(); was = false;
      G.bus.on('personStruck', (e: any) => { if (e.person?.drama) e.person.drHurt = true; }); stage.lay(); for (const r of J.S.on) stage.again(r);
    },
    update(_g, dt) {
      if ((sampled += dt) >= 2) { sampled = 0; const f = feel(); trail.push({ t: G.t, tension: f.tension, danger: f.danger, phase: J.S.phase }); if (trail.length > TRAIL) trail.shift(); }
      if ((slow += dt) < 0.25) return; const d = slow; slow = 0; const work = on && !(window as any).noDrama; if (work !== was) { was = work; if (!work) quiet(); else if (C.events.some((e) => e.stage.some((p) => p.do === 'horde'))) G.herdsOn = true; } if (!work && !J.S.on.length) return; if (work) think(d); for (const r of [...J.S.on]) perform(r, d);
    },
    interact: () => (stage && J.S.on.length ? stage.acts(J.S.on) : []),
    save: () => (stage ? { ...J.S, on: J.S.on.map((r) => stage.keep(r)) } : J.S),
    load(d) { stage = undefined as any; J.load(d, (C.first ?? 3) * 60); },
  };
  return { ...mod, api };
}
