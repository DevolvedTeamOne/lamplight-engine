// The example in examples/wreck, a street to break: the hammer, charges, foes that come in, and everything as good as new again.
process.env.PAGE = 'dist/wreck.html'; const { play } = require('../play.cjs');
play(async ({ ev, step, ok, key }) => {
  await ev(() => {
    api.newGame(); step(60);
    window.go = (x, y, a = -Math.PI / 2) => { g.goLevel(0, 448 + x, 512 + y); g.player.a = a; g.cam.x = g.player.x; g.cam.y = g.player.y; g.world.focus(g.player.x, g.player.y); step(5); while (g.world.queue.length) g.world.pump(4); };
    window.last = {}; g.bus.on('broke', (e) => { const k = e.by + ' ' + e.stuff; last[k] = Math.max(last[k] || 0, e.stage); });
    window.scars = () => Object.values(g.world.scars).reduce((n, c) => n + Object.keys(c).length, 0);
  });
  const start = await ev(() => ({ weps: g.player.weps.map((w) => w.base).join(), cars: g.veh.fleet().length, scars: scars() })); ok(start.weps === 'sledge,shotgun' && start.cars === 3 && !start.scars, 'a hammer, a shotgun, three cars and a whole street ' + JSON.stringify(start));

  // the hammer, on the wooden house
  await ev(() => { go(35.5, 36.7); const s = ui.scr(g.player.x, g.player.y - 2, 0.8); inp.mx = s[0]; inp.my = s[1]; }); for (let i = 0; i < 6; i++) { await key('Mouse0', 45); await step(45); }
  ok((await ev(() => last['melee wood'])) >= 2, 'the hammer goes through a wooden wall ' + JSON.stringify(await ev(() => last)));

  // a big charge at the police station, set off from the other side of the street
  await ev(() => { go(68, 37.2); }); await key('Digit2'); await ev(() => go(74, 47)); await key('Digit3'); await step(120);
  const q = await ev(() => ({ last, hp: g.player.hp, down: !!g.player.down })); ok(q.last['blast concrete'] >= 3, 'a big charge opens concrete ' + JSON.stringify(q)); ok(!q.down, 'and the player still stands');

  // foes come in through the hole
  await ev(() => { g.fx.fires = []; go(68, 30); }); await key('Digit4'); const sent = await ev(() => g.foes.length); let inside = 0; for (let i = 0; i < 30 && !inside; i++) { await step(60); inside = await ev(() => g.foes.filter((d) => !d.dead && g.world.indoor(d.x, d.y)).length); }
  ok(sent > 3 && inside > 0, `${sent} foes are sent, and they come in`); await step(600); ok(await ev(() => !g.player.down && g.player.hp > 0), 'nobody goes down here');

  // everything back, without a new page
  await key('Digit7'); await step(90); const end = await ev(() => ({ scars: scars(), edits: Object.keys(g.world.edits).length, gone: g.world.gone?.size ?? 0, foes: g.foes.length, cars: g.veh.fleet().length, wall: g.world.edge(448 + 68, 512 + 36, 'n') }));
  ok(!end.scars && !end.edits && !end.foes && end.cars === 3 && end.wall > 0, 'the street is as good as new ' + JSON.stringify(end));
});
