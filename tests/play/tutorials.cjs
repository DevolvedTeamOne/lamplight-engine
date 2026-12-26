// The demo's lessons, learned with real keys: they come up when they fit, notice what was done, survive a save, and can be turned off.
const { play } = require('../play.cjs');
play(async ({ ev, step, ok, key, shot }) => {
  const now = () => ev(() => school.now.lesson?.id || null), over = (id) => ev((i) => school.now.S.over[i] || null, id);
  await ev(() => { api.newGame(); g.flags.noFoes = true; g.foes = []; window.done = []; window.hear = () => g.bus.on('lesson.done', (e) => done.push(e.id)); hear(); step(90); });
  ok(await now() === 'move', 'a new game teaches how to walk'); await shot('lesson-move'); const walk = (code, n, run) => ev(([c, n, r]) => { inp.pad = false; inp.keys.add(c); if (r) inp.keys.add('ShiftLeft'); step(n); inp.keys.clear(); step(15); }, [code, n, run]);
  for (const c of ['KeyD', 'KeyA', 'KeyS', 'KeyW']) await walk(c, 60); ok(await ev(() => school.now.S.step === 1), 'walking is noticed');
  ok(await ev(() => { g.save(); step(2); api.load(); hear(); step(20); return school.now.lesson?.id === 'move' && school.now.S.step === 1; }), 'a save brings the lesson back'); for (const c of ['KeyD', 'KeyA', 'KeyD', 'KeyA']) await walk(c, 60, true); ok(await over('move') === 'done', 'and so is running'); await shot('lesson-learned'); await step(200);
  // the arrow
  ok(await now() === 'talk', 'then where to go: ' + await now()); await shot('lesson-talk'); await ev(() => { const o = g.person('robin'); g.player.x = o.x; g.player.y = o.y + 1.4; step(20); }); await key('KeyE'); await step(5); await ev(() => { for (let i = 0; i < 12 && ui.screen; i++) { inp.taps.add('Enter'); step(4); } ui.closeAll(); }); await step(30); ok(await over('talk') === 'done', 'talking is noticed'); await step(200);
  ok(await now() === 'skills', 'points to spend bring the skill web: ' + await now()); await ev(() => { ui.skills(); step(3); web.buy('fire.a1'); ui.closeAll(); step(200); }); ok(await over('skills') === 'done', 'buying a skill is noticed');
  // a fight goes first
  ok(await ev(() => { g.player.hp = g.player.hpMax; const p = g.player, d = window.d = g.spawnFoe(p.x + 5, p.y, { aware: 1, st: 'chase' }); d.hpMax = d.hp = 9999; d.sp = 0; step(60); return school.now.lesson?.id; }) === 'fight', 'somebody close by teaches how to fight'); await shot('lesson-fight');
  await ev(() => { g.hurtPlayer = () => {}; for (let i = 0; i < 4; i++) { inp.keys.add('Mouse0'); step(3); inp.keys.delete('Mouse0'); step(40); } }); ok(await ev(() => school.now.S.step >= 1), 'swings count'); await ev(() => { inp.keys.add('Mouse0'); step(70); inp.keys.delete('Mouse0'); step(50); d.x = g.player.x + Math.cos(g.player.a); d.y = g.player.y + Math.sin(g.player.a); inp.taps.add('KeyQ'); step(60); inp.taps.add('Space'); step(60); }); const left = await ev(() => JSON.stringify([school.now.S.step, school.now.S.over.fight])); ok(await over('fight') === 'done', 'so do a heavy hit, a shove and a roll: ' + left); await ev(() => { delete g.hurtPlayer; d.gone = d.dead = true; g.foes = []; step(200); });
  // hurt
  ok(await ev(() => { g.give('bandage', 1); g.player.hp = 20; g.t += 10; step(60); return school.now.lesson?.id; }) === 'heal', 'being hurt teaches how to use a bandage'); await key('KeyH'); await step(200); ok(await over('heal') === 'done', 'and using one is noticed');
  // the list, and turning hints off
  await ev(() => { ui.closeAll(); school.list(); step(3); }); await shot('lesson-list'); ok(await ev(() => ui.screen.id === 'lessons'), 'the pause menu lists them'); await key('Enter'); ok(await ev(() => g.settings.hints === 0 && !school.now.lesson), 'hints can be turned off'); await key('Escape'); await step(120); ok(!(await now()), 'then none comes up');
  ok(await ev(() => { api.newGame(); step(120); return !school.now.lesson; }), 'also not in a new game'); await ev(() => { school.list(); step(3); }); await key('ArrowDown'); await key('Enter'); await step(20); ok(await now() === 'move', 'but one can still be asked for'); await ev(() => { g.settings.hints = 1; api.settings(); });
  ok(await ev(() => done.includes('move') && done.includes('fight')), 'others hear of it');
});
