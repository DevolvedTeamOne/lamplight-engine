// Reads every scene without playing it and lists what is wrong with it.
import { parse } from './script';
import type { Content } from './types';
import { POSES } from './poses';

export interface Names {
  /** is this an event of the bus, or a signal? */ event?(name: string): boolean; /** is this an effect that can be run? */ effect?(src: string): boolean;
  /** what is wrong with a condition, or nothing */ cond?(src: string): string | null | undefined; /** is this a sound? */ sound?(name: string): boolean;
}
export function check(C: Content, names: Names = {}): string[] {
  const bad: string[] = [], has = (o: object | undefined, k?: string) => !!o && k !== undefined && Object.hasOwn(o, k), scenes = parse(C.script);
  const who = (w: string) => w === 'player' || has(C.people, w) || has(C.cast, w), place = (p?: string) => has(C.places, p);
  for (const w in C.cast) { if (has(C.people, w) || w === 'player') bad.push(`cast ${w}: somebody else has this name`); if (C.cast[w].at && !place(C.cast[w].at)) bad.push(`cast ${w}: no place ${C.cast[w].at}`); }
  for (const s of scenes) {
    const no = (ok: unknown, m: string, line?: number) => { if (!ok) bad.push(`${s.id}${line ? ', line ' + line : ''}: ${m}`); }, cond = (c?: string, line?: number) => { const m = c && names.cond?.(c); no(!m, m || '', line); };
    no(s.steps.length, 'empty'); cond(s.if); if (s.at) no(place(s.at), `no place ${s.at}`); if (s.on && names.event) no(names.event(s.on), `nothing sends ${s.on}`); for (const w of s.needs) no(who(w), `nobody called ${w}`);
    const up = new Set(['player', ...Object.keys(C.people || {}), ...Object.keys(C.cast || {}).filter((w) => C.cast![w].at)]);
    for (const q of s.steps) {
      const L = q.line; cond(q.if, L); if (q.who && q.who !== '*') no(who(q.who), `nobody called ${q.who}`, L); if (q.at) no(place(q.at) || ((q.op === 'cut' || q.op === 'pan' || q.op === 'face') && who(q.at)), `no place ${q.at}`, L);
      if (q.op === 'put' && q.who) up.add(q.who); else if (q.who && q.op !== 'say' && who(q.who)) no(up.has(q.who), `${q.who} is not there yet, put them somewhere first`, L);
      if (q.zoom !== undefined) no(q.zoom >= 0.5 && q.zoom <= 3, 'zoom goes from 0.5 to 3', L); if (q.op === 'time') no(q.n! >= 0 && q.n! < 24, 'an hour is 0 to 24', L); else if (q.n !== undefined) no(q.n >= 0 && q.n <= 60, 'too long, or less than nothing', L);
      if (q.op === 'pose') no(q.text === 'none' || has(POSES, q.text), `no pose ${q.text}`, L); if (q.op === 'say') no(q.text!.length <= 160, 'a line that is too long, make it two', L); if (q.op === 'sound' && names.sound) no(names.sound(q.text!), `no sound ${q.text}`, L); if (q.op === 'do' && names.effect) no(names.effect(q.text!), `no effect ${q.text}`, L);
    }
  }
  return bad;
}
