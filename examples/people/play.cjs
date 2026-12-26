// The two rows in a browser: both do the same thing, one as before and one with modules/motion. Run: npm test -- people
const { play } = require('../../tests/play.cjs'); process.env.PAGE = 'dist/people.html';
play(async ({ ev, ok, key }) => {
  await ev(() => { g.settings.lively = 2; step(30); });
  const all = await ev(() => { const E = []; for (let n = 0; n < yard.ACTS.length; n++) { yard.begin(n); step(100); E.push([yard.ACTS[n].name, ...[0, 1].map((row) => g.people.filter((o) => o.row === row).map((o) => [o.x, o.vs || 0]))]); } return E; });
  for (const [name, a, b] of all) ok(a.length === 5 && a.every((v, i) => Math.abs(v[0] - b[i][0]) < .35), `${name}: both rows are in step`);
  ok(await ev(() => g.people.every((o) => o.row === undefined || (motion.seen(o)?.t >= 0) === (o.row === 1))), 'only the row on the right is changed');
  ok(await ev(() => { yard.begin(2); step(40); const o = g.people.find((q) => q.row === 1 && q.slot === 3); return motion.seen(o).mood === 'fear'; }), 'who hides is scared');
  ok(await ev(() => { yard.begin(1); let n = 0; for (let i = 0; i < 260; i++) { step(1); if (g.people.some((q) => q.row === 1 && motion.seen(q)?.over > 0)) n++; } return n > 30; }), 'they climb the fence');
  const was = await ev(() => g.settings.lively); await key('KeyT'); ok(was === 2 && await ev(() => g.settings.lively === 0), 'T switches it off'); await key('KeyT'); ok(await ev(() => g.settings.lively === 2), 'and on again');
  await key('Digit5'); ok(await ev(() => { step(40); return g.people.filter((o) => o.slot !== undefined).every((o) => o.hp < o.hpMax * .2); }), '5 hurts them');
});
