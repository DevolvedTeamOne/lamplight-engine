// The music in the running game: calm, a fight, an ending, a radio on the map and in the car, and nothing at all when it is turned off.
const { play } = require('../play.cjs');
play(async ({ ev, ok }) => {
  // the band plays by the clock of the sound card, so this test runs in real time
  await ev(async () => { window.live = async (secs, until = () => false) => { for (const t = performance.now(); performance.now() - t < secs * 1000 && !until();) { step(2); await new Promise((r) => setTimeout(r, 30)); } return band.now; }; mix.start(); for (let i = 0; i < 300 && !mix.ready; i++) { step(1); await new Promise((r) => setTimeout(r, 50)); }
    window.ends = []; window.go = (x, y) => { g.goLevel(0, x, y); g.world.focus(x, y, true); while (g.world.queue.length) g.world.pump(4); step(10); }; });
  ok(await ev(async () => (await live(6, () => band.now.playing)).playing), 'the title screen has music');
  ok(await ev(async () => { api.newGame(); g.bus.on('music.end', (e) => ends.push(e.how)); g.foes = []; g.flags.noFoes = true; g.god = true; return !(await live(1.5)).playing; }), 'a new game starts in silence');
  const fight = await ev(async () => { const p = g.player; window.F = [0, 1, 2, 3].map((i) => { const f = g.spawnFoe(p.x + 8 + i / 2, p.y + i, { rank: 'common', aware: 1 }); f.st = 'chase'; return f; }); const n = await live(4, () => band.now.heat === 3 && band.now.playing); return [n.heat, n.playing]; }); ok(fight[0] === 3 && fight[1], 'four foes make it a fight ' + fight);
  const loud = await ev(async () => { await live(8, () => [...mix.bufs.keys()].filter((k) => k.startsWith('note.')).length > 12); const a = mix.ctx.createAnalyser(), d = new Float32Array(2048); mix.bus.music.connect(a); let top = 0; await live(1.5, () => { a.getFloatTimeDomainData(d); for (const v of d) top = Math.max(top, Math.abs(v)); return false; }); return top; }); ok(loud > 0.005 && loud < 1, 'and it can be heard: ' + loud.toFixed(3));
  ok(await ev(async () => { F.forEach((f) => g.hurt(f, 9999, { kind: 'gun' })); g.foes = []; await live(5, () => ends.length); return ends.join(); }) === 'won', 'it ends when the last one falls');
  ok(await ev(async () => { go(HOME_AT.x + 23.8, HOME_AT.y + 31.2); await live(0.5); const q = band.interact(g)[0]; if (q?.label !== 'Turn on the radio') return false; q.go(); return (await live(1)).radio !== ''; }), 'the radio at home can be turned on');
  ok(await ev(() => { const a = JSON.stringify(band.save()); g.save(); api.load(); step(5); return JSON.stringify(band.save()) === a && a.includes(':0'); }), 'and is still on after loading');
  ok(await ev(async () => { go(HOME_AT.x + 26, HOME_AT.y + 48); const v = g.veh.spawn('wagon', g.player.x, g.player.y, 0, true); v.fuel = 20; g.veh.enter(v); await live(0.3); inp.taps.add('KeyN'); return (await live(1)).radio.includes('car'); }), 'O turns on the car radio');
  ok(await ev(async () => { g.settings.music = 0; const n = await live(0.5); g.settings.music = 1; return !n.playing && !n.radio; }), 'music at 0 is off, radios too');
});
