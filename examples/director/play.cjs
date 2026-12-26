// The playground of the director, with a real mouse. Runs with `npm test -- director`.
process.env.PAGE = 'dist/director.html';
const { play } = require('../../tests/play.cjs');
play(async ({ ev, page, step, ok }) => {
  await ev(() => { noDrama = false; }); await page.waitForTimeout(100); const press = (n) => page.locator('.play button', { hasText: n }).first().click();
  ok(await ev(() => !ui.screen && g.player.x > 0 && !!document.querySelector('.play canvas') && !!g.director), 'it starts in the middle of town, with the panel'); await step(300);
  await press('A stranger in need'); await step(840); ok(await ev(() => g.director.running.some((r) => r.id === 'stranger') && /A stranger in need/.test(document.querySelector('.play .now').textContent) && /\d+ m/.test(document.querySelector('.play .now').textContent)), 'a button makes something happen, and the panel says where');
  await press('Two days later'); ok(await ev(() => g.day === 3 || g.day === 2), 'days go by'); await press('Let it loose'); await step(5); ok(await ev(() => g.director.mood === 1 && g.stage === 3 && g.director.phase === 'build'), 'it can be let loose');
  const n = await ev(() => { let n = 0; g.bus.on('director.event', () => n++); for (let i = 0; i < 300; i++) { step(10, 0.1); if (ui.screen) ui.closeAll(); for (const d of g.near(g.player.x, g.player.y, 5)) d.pid ? g.personDies(d, 'player') : g.kill(d, 'melee', 0); } return n; }); ok(n >= 3, `and then it is busy: ${n} events in five minutes`); ok(await ev(() => !g.player.down && g.player.hp > 0), 'nothing hurts the player while the box is ticked');
  await press('Put it back'); await step(5); ok(await ev(() => g.director.mood === 0.5 && g.director.phase === 'breathe'), 'and calms down again'); await press('Hide or show'); ok(await ev(() => document.querySelector('.play .feels').offsetHeight < 100), 'the panel folds away');
});
