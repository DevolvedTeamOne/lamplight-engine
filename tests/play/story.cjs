// The demo's story in the running game: talking by keyboard and by pad, the job from start to end, the journal, a call, and saving halfway.
const { play } = require('../play.cjs');
play(async ({ ev, step, ok, key, shot }) => {
  await ev(() => { api.newGame(); step(20); g.flags.noFoes = true; g.foes = []; window.near = () => { const o = g.people.find((q) => q.pid === 'robin'); g.player.x = o.x; g.player.y = o.y + 1.4; g.world.focus(g.player.x, g.player.y, true); while (g.world.queue.length) g.world.pump(4); step(20); return o; }; near(); });
  ok(await ev(() => ui.goalS === 'Take the yard, any way you like' && tale.now.state('yard').s === 'active'), 'the job runs and sets the goal'); ok(await ev(() => g.marks.robin === 'plain'), 'somebody with something to say is marked');
  await key('KeyE'); ok(await ev(() => ui.screen?.id === 'talk' && tale.now.current().who === 'robin'), 'E starts a conversation'); await shot('story-line'); await key('Enter'); ok(await ev(() => tale.now.current().choices.length) === 4, 'choices come up'); await shot('story-choices');
  ok(await ev(() => { const t = g.t; step(30); return g.t === t; }), 'the game waits meanwhile'); await key('Escape'); ok(await ev(() => ui.screen?.id) === 'talk', 'a choice cannot be backed out of');
  await key('ArrowDown'); await key('Enter'); ok(await ev(() => tale.now.current().text.startsWith('Cut their alarm')), 'the second one can be picked');
  // saved in the middle of a sentence
  ok(await ev(() => { const was = tale.now.current().text; g.save(); step(2); api.load(); step(5); return ui.screen?.id === 'talk' && tale.now.current().text === was; }), 'a save in the middle of a conversation opens there again');
  await key('Enter'); await key('Enter'); await key('Digit3'); ok(await ev(() => tale.now.current().text.startsWith('If you are offering')), 'a number picks an answer'); await key('Enter'); await key('Digit1'); ok(await ev(() => !ui.screen && tale.now.get('trust.robin') === 1), 'and the last one closes it');
  // the mouse
  await key('KeyE'); await ev(() => { while (!tale.now.current().choices.length) { inp.taps.add('Enter'); step(2); } window.nodraw = false; step(2); window.nodraw = true; const b = ui.screen.rows.at(-1); inp.pad = false; inp.mx = b[0] + 20; inp.my = b[1] + 4; step(1); }); await key('Mouse0', 1); ok(await ev(() => !ui.screen), 'the mouse can answer');
  // the job, and the journal
  ok(await ev(() => { g.bus.emit('campClear', { camp: 'yard', quiet: true }); step(30); return tale.now.state('yard').stage === 'tell' && ui.goalS.startsWith('Tell Robin'); }), 'an event of the engine moves the job'); await key('KeyJ'); ok(await ev(() => ui.screen?.id) === 'journal', 'J opens the journal'); await shot('story-journal'); await key('Escape');
  const pad = await ev(() => {
    near(); const names = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right'], p = { connected: true, mapping: 'standard', index: 0, id: 'Xbox', axes: [0, 0, 0, 0], buttons: names.map(() => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [p]; const tap = (b) => { const q = p.buttons[names.indexOf(b)]; q.pressed = true; q.value = 1; step(3); q.pressed = false; q.value = 0; step(4); };
    const n = g.has('bandage'); tap('a'); const said = tale.now.current()?.text; tap('a'); tap('down'); tap('up'); tap('a'); const shared = tale.now.current()?.text; tap('a'); navigator.getGamepads = () => []; return { said, shared, got: g.has('bandage') - n, open: ui.screen?.id, out: tale.now.state('yard').out, goal: ui.goalS };
  });
  ok(pad.said?.startsWith('Not one alarm'), 'people know how it was done: ' + pad.said); ok(pad.shared?.startsWith('You kept your word') && pad.got === 4 && !pad.open && pad.out === 'shared' && !pad.goal, 'the pad plays it to the end: ' + JSON.stringify(pad));
  ok(await ev(() => { near(); inp.taps.add('KeyE'); step(3); const o = g.people.find((q) => q.pid === 'robin'); return !ui.screen && o.say?.text; }) === 'Come by for coffee some time.', 'afterwards there are short lines, and trust chooses them');
  // the other way: nobody tells Robin
  ok(await ev(() => { api.newGame(); step(20); g.flags.noFoes = true; const fresh = tale.now.get('trust.robin') === 0 && !tale.now.test('met(robin)'); g.bus.emit('campClear', { camp: 'yard' }); step(30); g.day += 1; g.hour += 1; step(30); const kept = tale.now.state('yard').out === 'kept'; g.day += 1; step(30); return fresh && kept && tale.now.calls().length === 1; }), 'a new game starts the story over, and a job left lying ends another way'); await shot('story-call');
  await ev(() => { inp.taps.add('KeyJ'); step(3); inp.taps.add('Enter'); step(3); }); ok(await ev(() => ui.screen?.id === 'talk' && tale.now.current().call), 'a call is answered from the journal'); await key('Enter'); ok(await ev(() => !ui.screen && tale.now.get('trust.robin') === -1), 'and it counts');
  // an old save knows nothing of the story
  ok(await ev(() => { const s = tale.save; tale.save = () => null; g.save(); step(2); tale.save = s; api.load(); step(5); return tale.now.state('yard')?.s === 'active' && tale.now.calls().length === 0 && g.people.some((q) => q.pid === 'robin'); }), 'a save from before the story starts it');
  ok(await ev(() => { const o = g.people.find((q) => q.pid === 'robin'); o.immortal = false; g.personDies(o, 'player'); step(20); g.save(); step(2); api.load(); step(10); return !g.people.some((q) => q.pid === 'robin') && !tale.now.here('robin'); }), 'somebody who died stays dead after loading');
});
