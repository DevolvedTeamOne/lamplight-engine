// The rules of the story module, played without a browser: a small story made for this, and a game that is only a clock and a list.
import { check } from './check'; import { compile } from './expr'; import { createStory, Story } from './engine'; import { parse } from './script'; import type { Content, Host } from './types';
let bad = 0; const ok = (c: unknown, s: string) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad++; };
const throws = (f: () => unknown) => { try { f(); return false; } catch { return true; } };

// ---------- conditions and the script ----------
const val = (c: string, v: Record<string, number> = {}) => compile(c).run({ get: (k) => (Object.hasOwn(v, k) ? v[k] : 0), fn: (f, w) => v[f + ' ' + w.join(' ')] || 0 });
ok(val('1 + 2 - 4 < 0 && !(a || b) && -c == 0 - 3', { c: 3 }) === 1, 'conditions add, compare and join'); ok(val('at(job, two) && has(x) >= 2', { 'at job two': 1, 'has x': 2 }) === 1, 'and call functions');
ok(['a &&', 'nope(x)', 'at(job)', 'a b', '(a', 'a $ b', 'has(,)', 'toString(x)'].every((c) => throws(() => compile(c))), 'a broken condition is refused'); ok(val('constructor + toString') === 0, 'names of the language are plain names');
ok([':: a\nhello', 'ann: hi', ':: a\nann: x\n:: a\nann: y', ':: a what=1\nann: x', ':: a\n[b &&] ann: x', ':: a\n> pick me'].every((s) => throws(() => parse(s))), 'a broken script is refused');
const h = parse(':: a.b who=ann if="x > 1 && y" prio=3 once\nann: Well: yes. // no\n[x] > Take it #cash -> end')[0]; ok(h.who === 'ann' && h.if === 'x > 1 && y' && h.prio === 3 && h.once && h.steps.length === 2 && (h.steps[1] as any).tag === 'cash', 'a node keeps everything in its header');

// ---------- a story ----------
const content: Content = {
  places: { gate: { x: 0, y: 0 }, mill: { x: 50, y: 0 } }, people: { ann: { name: 'Ann', at: 'gate' }, bo: { name: 'Bo', at: 'mill' }, kid: { name: 'Kid', safe: true } },
  effects: { crate: { words: 2, keep: true, run() {} }, clear: { words: 1, clears: 'crate', run() {} } }, values: { gold: () => 0 },
  jobs: {
    mill: { title: 'The mill', first: 'go', setup: ['crate box mill'], doors: [{ on: 'reach mill', run: 'saw' }], other: { hours: 48, run: 'other' }, outcomes: { good: 'Bo is safe.', lost: 'Bo is gone.', paid: 'You paid.' },
      stages: { go: { note: 'Find Bo.', goal: 'Go to the mill', at: 'mill', exits: [{ on: 'reach mill', to: 'help' }], gone: { bo: 'end:lost' } }, help: { note: 'Bo needs a hand.', enter: ['add steps 1'], exits: [{ on: 'use lever', if: 'gold > 5', do: ['pay 5'], to: 'end:paid' }, { on: 'use lever', do: ['clear box', 'later 3 thanks', 'trust bo 20'], to: 'end:good' }, { on: 'after 10', to: 'go' }], gone: { bo: 'end:lost' } } } },
  },
  script: `
:: ann.job who=ann if="unheard(mill) || heard(mill)"
ann: Bo went to the mill.
[night] ann: At night, too.
> I will look for him. -> ann.yes
[gold > 5] > Here is money. -> end
> No. -> ann.no
:: ann.yes
ann: Thank you.
~ start mill
~ place ann mill
ann: Hurry.
:: ann.no
~ refuse mill
ann: Your choice.
:: ann.last who=ann prio=2 if="out(mill, lost)" once
ann: He was a good man.
:: saw
*: Somebody calls for help.
:: thanks call=bo
bo: I owe you.
:: other
~ dead bo
:: after.bo
ann: I heard about Bo.
:: ask
kid: Which way?
> Left -> end
> Right -> end
`,
  barks: 'ann | met(bo) | You know Bo.\nann | | Hm.\nann | | Hello.',
};
content.effects!.pay = { words: 1, run() {} };
interface World { t: number; at: string; night: number; gold: number; ran: string[]; events: [string, any][] }
const world = (o: Partial<World> = {}): World => ({ t: 600, at: 'gate', night: 0, gold: 0, ran: [], events: [], ...o });
const host = (w: World): Host => ({ now: () => w.t, value: (k) => (k === 'night' || k === 'gold' ? w[k] : undefined), call: () => 0, near: (p) => p === w.at, run: (op, a) => { w.ran.push([op, ...a].join(' ')); }, emit: (e, d) => { w.events.push([e, d]); } });
const begin = (o?: Partial<World>, saved?: any): [Story, World] => { const w = world(o), s = createStory(content, host(w), saved); s.begin(); return [s, w]; };
const again = (s: Story, w: World, c = content): [Story, World] => { const n = world({ ...w, ran: [], events: [] }), q = createStory(c, host(n), JSON.parse(JSON.stringify(s.save()))); q.begin(); return [q, n]; };
content.script += ':: ann.ask who=ann if="seen(never)"\nann: x\n:: never who=kid if="steps < 0"\nkid: x\n-> ask\n';
ok(!check(content, ['night']).length, 'the checker finds nothing wrong: ' + check(content, ['night']).join('; '));

{ // the straight way
  const [s, w] = begin(); ok(w.ran.join() === 'crate box mill', 'a job sets up its things'); const l = s.talk('ann')!; ok(l.text === 'Bo went to the mill.' && !l.choices.length, 'somebody talks');
  s.next(); ok(s.current()!.choices.length === 2 && s.current()!.text === l.text, 'a line that is off is skipped, choices that are off are not offered'); ok(s.next() === s.current() && s.pick(99)!.choices.length === 2, 'a choice cannot be skipped');
  s.pick(s.current()!.choices[0].i); ok(s.current()!.text === 'Thank you.', 'an answer leads on'); s.next(); ok(s.current()!.text === 'Hurry.' && s.state('mill')!.stage === 'go' && w.ran.includes('place ann mill') && s.where('ann') === 'mill', 'effects happen on the way'); ok(s.next() === null && w.events.some((e) => e[0] === 'story.close'), 'and it ends');
  ok(s.goal()!.at === 'mill', 'the stage gives the goal'); s.update(); ok(s.state('mill')!.stage === 'go', 'nothing moves while the player is elsewhere'); w.at = 'mill'; s.update(); ok(s.state('mill')!.stage === 'help' && s.get('steps') === 1, 'arriving moves the job'); ok(w.events.filter((e) => e[0] === 'story.say').length === 0, 'a door stays shut once the job runs');
  w.at = ''; w.t += 11 * 60; s.update(); ok(s.state('mill')!.stage === 'go', 'waiting moves it too'); w.at = 'mill'; s.update(); s.signal('use lever'); ok(s.state('mill')!.out === 'good' && w.ran.includes('clear box'), 'a signal ends it'); ok(s.get('trust.bo') === 10, 'trust has a limit'); s.signal('use lever'); ok(s.get('trust.bo') === 10 && s.journal()[0].lines.at(-1) === 'Bo is safe.', 'once');
  s.update(); ok(!s.calls().length, 'later is not yet'); const [q, v] = again(s, w); ok(!v.ran.length, 'what was cleared away does not come back after loading'); v.t += 200; q.update(); ok(q.calls().length === 1 && q.answer()!.call && q.current()!.name === 'Bo', 'later comes, also after loading, and calls'); q.next(); ok(!q.current() && !q.calls().length, 'a call is answered once');
}
{ // people who are gone
  const [s, w] = begin(); s.fx('start mill'); s.died('bo'); ok(s.state('mill')!.out === 'lost', 'a death moves the job that needed them'); ok(s.talk('bo') === null && !s.here('bo') && s.where('bo') === null, 'the dead do not talk'); ok(s.talk('ann')!.text === 'He was a good man.', 'the higher node goes first'); s.next(); ok(s.talk('ann') === null, 'and is said once');
  w.t += 9 * 60; s.update(); ok(w.events.some((e) => e[0] === 'story.say' && e[1].text === 'I heard about Bo.'), 'news of a death arrives later'); s.fx('dead kid'); ok(s.here('kid'), 'somebody safe stays'); const [q] = again(s, w); ok(!q.here('bo'), 'dead stays dead');
  const [t, x] = begin(); t.fx('leave ann'); ok(t.talk('ann') === null && t.test('alive(ann) && !here(ann)') && x.ran.includes('leave ann'), 'somebody can leave'); t.fx('place ann gate'); ok(t.here('ann'), 'and come back');
}
{ // not taking part
  const [s, w] = begin({ at: 'mill' }); s.update(); ok(s.state('mill')!.s === 'heard' && w.events.some((e) => e[0] === 'story.say'), 'a job can be stumbled into'); s.update(); ok(w.events.filter((e) => e[0] === 'story.say').length === 1, 'one time'); w.t += 49 * 60; s.update(); ok(s.state('mill')!.s === 'other' && !s.here('bo'), 'what nobody takes care of goes on without the player');
  const [t, x] = begin(); t.talk('ann'); t.next(); t.pick(t.current()!.choices[1].i); t.next(); ok(t.test('refused.mill && heard(mill)'), 'no is an answer'); x.gold = 9; t.fx('start mill'); x.at = 'mill'; t.update(); t.signal('use lever'); ok(t.state('mill')!.out === 'paid', 'the first way out whose condition holds is taken');
}
{ // saving in the middle, and changed stories
  const [s, w] = begin(); s.talk('ann'); s.next(); s.fx('run ask'); ok(s.current()!.who === 'ann', 'a second conversation waits its turn'); const [q, v] = again(s, w); ok(v.ran.join() === 'crate box mill', 'things left in the world are put back'); ok(q.current()!.choices.length === 2, 'an open conversation is still open after loading'); q.pick(q.current()!.choices[0].i); q.next(); q.next(); ok(q.current()?.who === 'kid', 'and the one that waited comes after it');
  const other = { ...content, script: content.script.replace('I will look for him.', 'Fine.') }; ok(again(s, w, other)[0].current() === null, 'a conversation that was rewritten closes instead of breaking');
  const [t, x] = begin(); t.fx('start mill'); const cut: Content = { ...content, jobs: { mill: { ...content.jobs.mill, first: 'help', stages: { help: content.jobs.mill.stages.help } }, more: { title: 'New', first: 'a', setup: ['crate new gate'], stages: { a: { note: 'x' } }, outcomes: { a: 'b' } } } }; const [r, y] = again(t, x, cut); ok(r.state('mill')!.stage === 'help', 'a stage that is gone restarts its job'); ok(y.ran.includes('crate new gate'), 'a new job sets itself up in an old save');
  ok(again(t, x, { ...content, jobs: {}, script: ':: a who=ann\nann: Hi.' })[0].talk('ann')!.text === 'Hi.', 'a job that is gone is forgotten');
}
{ const [s] = begin(); const a = [s.bark('ann'), s.bark('ann'), s.bark('ann')]; ok(a.join() === 'Hm.,Hello.,Hm.', 'short lines take turns: ' + a); s.talk('ann'); ok(throws(() => s.fx('nothing')) === false && throws(() => s.fx('go nowhere x')) && throws(() => s.fx('add x')), 'a wrong effect says so'); }
{ // what the checker finds
  const wrong = (o: Partial<Content>) => check({ ...content, ...o }, ['night']).join('; '); const add = (s: string) => wrong({ script: content.script + s });
  for (const [what, got] of [['no node nowhere', add(':: z who=ann\nann: x\n-> nowhere')], ['nobody called cat', add(':: z who=cat\nann: x')], ['which nothing sets', add(':: z who=ann if="wind"\nann: x')], ['no effect fly', add(':: z who=ann\n~ fly')], ['nothing leads here', add(':: z\nann: x')], ['choices before', add(':: z who=ann\n> a -> end')], ['has no stage up', add(':: z who=ann\nann: x\n~ go mill up')], ['no way out', wrong({ jobs: { mill: { ...content.jobs.mill, stages: { ...content.jobs.mill.stages, go: { note: '' } } } } })], ['every choice has a condition', add(':: z who=ann\nann: x\n[night] > a -> end')]]) ok(got.includes(what), 'the checker finds: ' + what + (got.includes(what) ? '' : ' but said ' + got));
}
process.exit(bad ? 1 : 0);
