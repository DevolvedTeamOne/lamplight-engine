// Every plant in every state: it draws something, the same each time, nothing standing below the ground, and a dense wood stays cheap.
process.env.PAGE = 'dist/forest.html'; const { play } = require('../../tests/play.cjs');
play(async ({ ev, ok, step, page, shot }) => {
  await page.waitForFunction('window.g && document.getElementById("fl")'); await step(20);
  const kinds = [...await ev(() => [...forest.KIND_ROW]), 'flower', 'shroom', 'grass', 'wheat', 'tomato', 'cabbage', 'pumpkin'];
  const looks = { summer: {}, bare: { leaf: 0 }, autumn: { leaf: .6, tint: ['#c0702c', .8] }, bloom: { bloom: 1 }, fruit: { fruit: ['#d04030', 1] }, young: { age: 0, size: .4 }, burnt: { char: 1, leaf: 0 }, leaning: { fall: { a: 1, k: .4 } }, log: { fall: { a: 2, k: 1 }, part: 'log' }, stump: { part: 'stump' } };
  const bad = await ev(([kinds, looks]) => { const out = []; for (const k of kinds) for (const n in looks) for (const s of [.6, 1.3]) { const a = forest.draw(k, looks[n], s), b = forest.draw(k, looks[n], s); if (!a.quads && !(k !== 'dead' && n === 'stump')) out.push(`${k} ${n}: nothing`); if (a.sum !== b.sum) out.push(`${k} ${n}: not the same twice`); if (n !== 'log' && a.low < -.45) out.push(`${k} ${n}: ${a.low.toFixed(2)} m under the ground`); if (!Number.isFinite(a.sum)) out.push(`${k} ${n}: not a number`); if (a.quads > 420) out.push(`${k} ${n}: ${a.quads} quads`); } return out; }, [kinds, looks]);
  ok(!bad.length, `${kinds.length} kinds in ${Object.keys(looks).length} states ${bad.slice(0, 8).join(', ')}`);
  const wood = await ev(() => { forest.go('wood'); step(90); const n = () => [...g.world.meshes.values()].reduce((a, m) => a + m.n, 0), now = n(); forest.old(true); step(90); const old = n(); forest.old(false); step(90); return { now, old, again: n() }; });
  ok(Math.abs(wood.now - wood.again) < 100 && wood.now < wood.old * 1.15, `a dense wood takes ${wood.now} quads (${wood.again} the second time), the plain look ${wood.old}`);
  for (const s of ['Spring', 'Autumn', 'Winter', 'Summer']) { await ev((s) => { forest.season(s); step(60); }, s); ok(await ev(() => g.world.meshes.size > 9), s); }
  await ev(() => { const s = document.querySelector('#fl input'); s.value = '19.5'; s.dispatchEvent(new Event('input')); }); ok(await ev(() => Math.abs(g.hour - 19.5) < .1), 'the slider turns the clock'); await shot('forest');
});
