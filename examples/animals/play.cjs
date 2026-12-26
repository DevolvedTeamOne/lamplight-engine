// The finished paddock in the browser: every kind stands there, the switches do what they say, with keys as well as with a controller.
process.env.PAGE = 'dist/animals.html'; const { play } = require('../../tests/play.cjs');
play(async ({ ev, ok, key }) => {
  await ev('step(30)'); ok(await ev(() => KINDS.every(([k]) => g.animals.filter((a) => a.kind === k && !a.dead).length >= 3)), 'a family of every kind');
  const one = await ev(() => { step(60); const a = g.cut.x; step(420); return [a, g.cut.x]; }); ok(one[0] !== one[1], 'the tour goes on by itself');
  await key('KeyB'); ok(await ev(() => !g.pelts.on), 'B shows how it was'); await key('KeyB'); ok(await ev(() => g.pelts.on), 'and how it is');
  const at0 = await ev(() => { set({}, 0); step(90); return g.cut.x + ',' + g.cut.y; }); await key('KeyE'); await ev('step(90)'); ok(await ev((s) => g.cut.x + ',' + g.cut.y !== s, at0), 'E goes to the next kind'); 
  for (const pace of [1, 2, 3, 4]) { const v = await ev((pace) => { set({ pace }, 0); step(150); return g.animals.filter((a) => a.kind === 'deer').map((a) => g.pelts.gait(a)); }, pace); ok(pace === 4 ? v.every((n) => n === 'stand') : v.includes(['', 'walk', 'trot', 'gallop'][pace]), 'pace ' + pace + ': ' + v.join(' ')); }
  await ev(() => { set({ pace: 0, herd: 1 }, -1); step(30); }); ok(await ev(() => g.animals.length > 100), 'a herd of a hundred'); await ev(() => { set({ herd: 0, season: 1, dirt: 2, hour: 3, age: 1 }, 3); step(20); }); ok(await ev(() => (g.animals.find((a) => a.kind === 'horse').soil?.mud || 0) > .3), 'mud on the horses');
});
