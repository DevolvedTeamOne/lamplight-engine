// The proving ground in a headless browser: every tool in the box, and every accident. Runs with `npm test -- reactions`.
process.env.PAGE = 'dist/reactions.html';
const { play } = require('../../tests/play.cjs');
play(async ({ ev, ok, shot }) => {
  ok(await ev(async () => { for (let i = 0; i < 100 && !document.getElementById('mix'); i++) await new Promise((r) => setTimeout(r, 50)); window.nodraw = true; step(30); return document.querySelectorAll('#mix button').length; }) > 20, 'the box with everything in it is there');
  const tools = await ev(() => { const o = {}; for (const k of ['water', 'fuel', 'oil', 'acid', 'coolant', 'foam', 'ice', 'gas']) { clean(); const p = spot('start'); for (let i = 0; i < 20; i++) { use(k, p.x + 3 + i * 0.1, p.y, 1 / 20, !i); step(1); } use(k, p.x + 5, p.y, 0, false); if (!(react.field().all.reduce((a, c) => a + c.n[react.book.at[k]], 0) > 1)) o[k] = 'nothing there'; } clean(); const p = spot('start'), n = g.people.length; for (const k of ['fire', 'wire', 'bolt', 'blast', 'foe', 'person', 'animal']) { use(k, p.x + 4, p.y, 1 / 60, true); step(5); } if (g.people.length <= n) o.person = 'nobody'; return JSON.stringify(o); }); ok(tools === '{}', 'every tool does something ' + tools);
  for (const [name, want] of [['Fuse', 'spread'], ['Live pond', 'shock'], ['Grease fire', 'flare'], ['Gas leak', 'spark'], ['House fire', 'spread']]) {
    const got = await ev(async ([name, want]) => { clean(); step(30); let n = 0; g.bus.on('react', (e) => { if (e.rule.startsWith(want)) n++; }); scenes[name](); for (let i = 0; i < 90 && !n; i++) { await new Promise((r) => setTimeout(r, 60)); step(6); } step(60); return [n, Object.keys(g.errs).join()]; }, [name, want]); ok(got[0] > 0 && !got[1], name + ' happens ' + got); if (name === 'Fuse') await shot('reactions-yard');
  }
});
