// The first minute of any game made with this engine: title, new game, walking, every screen of the pause menu's keys, saving, loading.
const { play } = require('../play.cjs');
play(async ({ ev, step, ok, key, shot }) => {
  await step(30); ok(await ev(() => ui.screen?.id === 'title' && !g.started), 'the title screen comes first'); await shot('start-title');
  await ev(() => { api.newGame(); }); await step(30); ok(await ev(() => g.started && !ui.screen), 'a new game starts');
  const a = await ev(() => [g.player.x, g.player.y]); let far = 0; for (const k of ['KeyS', 'KeyD', 'KeyA', 'KeyW']) { await key(k, 45); far = Math.max(far, await ev(([x, y]) => Math.hypot(g.player.x - x, g.player.y - y), a)); } ok(far > 1, 'the player can walk ' + far.toFixed(1) + ' m from the start');
  for (const k of ['KeyM', 'KeyI', 'Escape']) { await ev((k) => { inp.taps.add(k); step(20); }, k); ok(await ev(() => !!ui.screen), k + ' opens a screen'); await ev(() => { ui.closeAll(); step(20); }); }
  ok(await ev(() => { const p = g.player, x = p.x, y = p.y; g.give('scrap', 7); const n = g.items.scrap; g.save(); g.items.scrap = 0; return api.load() && g.items.scrap === n && Math.hypot(g.player.x - x, g.player.y - y) < 1; }), 'a save brings the player back'); await step(30); await shot('start');
});
