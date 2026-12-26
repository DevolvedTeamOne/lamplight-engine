// Conversations, jobs and a journal for the game. The rules are in engine.ts, the writing format in script.ts, the screens in screen.ts.
import type { Game, Module } from '../../src/api';
import { clamp, hyp } from '../../src/util';
import { prompt, rect, text, width, CREAM, LAMP } from '../../src/pix';
import { createStory, Story } from './engine';
import { EFFECTS } from './effects';
import { VALUES } from './values';
import { Journal, TalkScreen } from './screen';
import type { Content, Host, State } from './types';
export type { Content, Job, Stage, State } from './types';

const REACH = 2.2, EVERY = 0.25;
/** Make the module from a game's content. `story.now` is the running story, for the game's own modules. */
export function story(content: Content): Module & { now: Story | null } {
  let G: any, S: Story | null = null, waiting: State | null = null, wait = 0, goal = '', talkScreen: TalkScreen, journal: Journal;
  const places = content.places, people = content.people, marked = new Set<string>();
  /** puts somebody where the story says they are, or takes them away */
  function body(who: string) {
    const d = people[who], at = S!.where(who), p = at ? places[at] : null; if (!S!.here(who)) { G.removePerson(who); delete G.marks[who]; marked.delete(who); return; }
    const o = G.person(who); if (!p) return;
    if (o) { G.floors.put('people', o, p.lv || 0); o.x = p.x; o.y = p.y; o.path = null; if (o.mode === 'walk') o.mode = 'stand'; } else if (d.look) G.spawnPerson({ pid: who, name: d.name, look: d.look, x: p.x, y: p.y, lv: p.lv || 0, a: d.a || 0, immortal: !!d.safe });
  }
  const host: Host = {
    now: () => G.day * 1440 + G.hour * 60,
    value: (k) => (content.values && Object.hasOwn(content.values, k) ? content.values[k](G) : Object.hasOwn(VALUES, k) ? VALUES[k](G) : undefined),
    call: (f, w) => (f === 'has' ? G.has(w) : f === 'flag' ? +(G.flags[w] || 0) : 0),
    near: (id) => { const p = places[id]; return !!p && (p.lv || 0) === G.world.level && hyp(p.x - G.player.x, p.y - G.player.y) <= (p.r || 3); },
    run(op, w) {
      if (op === 'place' || op === 'leave' || op === 'dead') return void (op === 'place' ? body(w[0]) : (G.removePerson(w[0]), delete G.marks[w[0]], marked.delete(w[0])));
      const def = (content.effects && Object.hasOwn(content.effects, op) && content.effects[op]) || (Object.hasOwn(EFFECTS, op) && EFFECTS[op]); if (!def) throw new Error('Story: no effect ' + op); def.run(G, w);
    },
    emit(event, data) {
      if (event === 'story.open' && G.ui.screen !== talkScreen) G.ui.open(talkScreen);
      if (event === 'story.call') { G.ui.toast(data.name + ' is calling'); G.sound.play('ui.move'); }
      if (event === 'story.say') { const o = G.people.find((q: any) => q.pid === data.who); if (o && hyp(o.x - G.player.x, o.y - G.player.y) < 20) o.say = { text: data.text, t: secs(data.text) }; else if (data.name) G.ui.caption(data.name, data.text, secs(data.text)); else G.ui.toast(data.text); }
      G.bus.emit(event, data);
    },
  };
  const secs = (s: string) => clamp(1.6 + s.length * 0.05, 2.5, 9);
  /** the goal line belongs to whoever set it last: only ours is taken away */
  function showGoal() {
    const q = S!.goal(), t = q ? q.text : ''; if (t === goal) return; const p = q?.at ? places[q.at] : null;
    if (t) G.ui.goal(t, p ? { x: p.x, y: p.y } : null); else if (G.ui.goalS === goal) G.ui.goal(''); goal = t;
  }
  function start() {
    S!.begin(); for (const w in people) if (people[w].look || S!.where(w) !== people[w].at) body(w); showGoal(); if (S!.current()) G.ui.open(talkScreen);
  }
  /** a game with the menus of src/front has a journal of its own */ const book = () => (G.ui.journal ? G.ui.journal() : G.ui.open(journal));
  const callBox = () => { const c = S?.calls()[0]; return c ? c.name + ' is calling' : ''; };

  return {
    id: 'story', get now() { return S; },
    init(g) {
      G = g; goal = ''; wait = 0; marked.clear(); S = createStory(content, host, waiting); waiting = null; talkScreen = new TalkScreen(G, S); journal = new Journal(G, S);
      g.bus.on('newGame', start); g.bus.on('loaded', start); g.bus.on('personDead', (e) => S!.died(e.pid));
      for (const e in content.events) g.bus.on(e, (d) => { const what = content.events![e](d); if (what) S!.signal(what); });
      G.tale = S; G.menuRows.push(() => [['Journal', S!.calls().length ? callBox() : 'Jobs, and who told you', book]]);
    },
    update(g, dt) {
      if (g.input.hit('KeyJ') && !g.ui.screen) book();
      if ((wait -= dt) > 0) return; wait = EVERY; S!.update(); showGoal();
      for (const w in people) if (people[w].mark) { if (S!.ready(w)) { g.marks[w] = people[w].mark!; marked.add(w); } else if (marked.delete(w)) delete g.marks[w]; }
    },
    interact(g) {
      const p = g.player, out: ReturnType<NonNullable<Module['interact']>> = []; if (!S) return out;
      for (const o of g.people as any[]) {
        if (!Object.hasOwn(people, o.pid) || o.dead || o.numb || o.hostile || hyp(o.x - p.x, o.y - p.y) > REACH) continue; const story = S, face = () => { o.a = Math.atan2(p.y - o.y, p.x - o.x); };
        if (story.ready(o.pid)) out.push({ x: o.x, y: o.y, r: REACH, label: 'Talk', go: () => { face(); story.talk(o.pid); } });
        else if (!o.say && story.barks(o.pid)) out.push({ x: o.x, y: o.y, r: REACH, label: 'Talk', go: () => { const t = story.bark(o.pid); if (t) { face(); o.say = { text: t, t: secs(t) }; } } });
      }
      return out;
    },
    hud(c, W, H, g) {
      const s = callBox(); if (!s || Math.sin(g.t * 5) < -0.6) return; void H; const w = width(s) + 46, x = W - w - 8, y = 32;
      rect(c, x, y, w, 17, 'rgba(12,14,20,.8)'); rect(c, x, y, 2, 17, LAMP); prompt(c, g.input.pad ? 'bag' : 'journal', x + 7, y + 3, g.input); text(c, s, W - 14, y + 2, { align: 'right', c: CREAM });
    },
    save: () => (S && S.save().begun ? S.save() : null),
    load(d) { waiting = d || null; },
  };
}
