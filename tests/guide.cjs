// Plays through docs/your-first-game.md. tests/tools.cjs puts this into a new game after doing the steps to it.
const { play } = require('../play.cjs');
play(async ({ ev, step, ok, shot }) => {
  await ev(() => { api.newGame(); step(30); g.flags.noFoes = true; g.foes = [];
    window.go = (x, y) => { g.player.x = x; g.player.y = y; g.world.focus(x, y, true); step(4); };
    window.say = (n = 40) => { for (let i = 0; i < n && ui.screen; i++) { inp.taps.add('Enter'); step(8); } };
    window.sam = () => { const o = g.people.find((q) => q.pid === 'sam'); go(o.x, o.y + 1.3); inp.taps.add('KeyE'); step(10); }; });
  ok(await ev(() => Math.abs(g.hour - 20.5) < 0.2), 'it begins in the evening'); ok(await ev(() => ['bench', 'tent', 'crate'].every((k) => g.world.props.some((p) => p.k === k))), 'the camp stands');
  ok(await ev(() => { sam(); const a = !!ui.screen; say(); sam(); say(); return a && tale.now.test('active(lamp)'); }), 'Sam asks for a battery');
  await ev(() => { go(land.start.x + 9, land.start.y + 7.2); g.player.a = -Math.PI / 2; step(2); }); await shot('guide'); ok(await ev(() => { inp.taps.add('KeyE'); step(90); ui.closeAll(); step(5); return g.items.battery > 0; }), 'the box holds one');
  ok(await ev(() => { sam(); say(); return !g.items.battery && tale.now.test('out(lamp, done)'); }), 'and Sam gets it');
  ok(await ev(() => { const x = g.player.x, y = g.player.y; g.flags.noFoes = false; go(x + 90, y - 60); step(240); const n = g.foes.length; g.flags.noFoes = true; g.foes = []; go(x, y); return n > 0; }), 'foes roam the country');
  ok(await ev(() => { ui.closeAll(); g.hour = 23; go(land.start.x, land.start.y + 5); let most = 0; for (let i = 0; i < 30; i++) { step(3); most = Math.max(most, g.fx.lights.filter((l) => l.r === 2.5 && l.i > 0.3).length); } return most > 2; }), 'fireflies glow at night'); void step;
});
