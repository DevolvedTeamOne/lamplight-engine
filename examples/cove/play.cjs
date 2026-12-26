// Pebble Cove from the first step to both ends, with keys, in a headless browser. Runs with `npm test -- cove`.
process.env.PAGE = 'dist/cove.html';
const { play } = require('../../tests/play.cjs');
play(async ({ ev, step, ok, key, shot }) => {
  await ev(() => {
    window.go = (at, dx = 0, dy = 1.4) => { const P = g.player; P.x = at.x + dx; P.y = at.y + dy; g.world.focus(P.x, P.y, true); while (g.world.queue.length) g.world.pump(4); step(12); };
    /** talk to somebody and pick these answers */ window.talk = (pid, ...picks) => {
      const o = g.people.find((q) => q.pid === pid); go(o); const said = []; const hit = (k) => { inp.pad = false; inp.taps.add(k); step(3); }; hit('KeyE');
      for (let i = 0; i < 40 && ui.screen?.id === 'talk'; i++) { const c = tale.now.current(); said.push(c.text); if (c.choices.length) hit('Digit' + (picks.length ? picks.shift() : 1)); else hit('Enter'); } step(20); return said;
    };
    /** cast, strike and reel until something is on land; which = only count this kind */ window.fish = (a, which, casts = 80) => {
      g.player.a = a; inp.pad = false;
      for (let i = 0; i < casts; i++) {
        if (!g.has('worm') && !g.has('cutbait')) g.give('worm', 10); let got = ''; const off = g.bus.on('fish.caught', (e) => (got = e.id)); g.player.a = a; step(2); inp.taps.add('KeyE'); step(2); if (!fishing.line()) return 'no line: ' + ui.prompt;
        for (let t = 0; t < 4000 && fishing.line(); t++) { const l = fishing.line(); if (l.phase === 'bite') { inp.taps.add('KeyE'); step(2); } else if (l.phase === 'fight') { if (l.fight.dart > 0 || l.fight.strain > .75) inp.keys.delete('KeyE'); else inp.keys.add('KeyE'); step(1); } else step(4); }
        inp.keys.delete('KeyE'); step(2); if (typeof off === 'function') off(); if (got && (!which || got === which)) return got;
      } return '';
    };
  });
  ok(await ev(() => { api.newGame(); step(30); return g.peaceful && ui.goalS === 'Talk to Osk on the quay'; }), 'the game starts with something to do'); ok(await ev(() => !g.has('rod')), 'and without a rod');
  // the first catch
  const said = await ev(() => talk('osk', 2)); ok(said.length > 3 && await ev(() => g.has('rod') === 1 && g.has('worm') === 10), 'Osk hands over a rod and bait');
  await ev(() => { go(AT.pier, 0, .8); g.player.a = 1.57; step(5); }); await key('KeyE'); ok(await ev(() => fishing.line()?.phase === 'wait' && fishing.line().at === 'pier'), 'E casts at the end of the pier'); await ev(() => step(40)); await ev(() => { window.nodraw = false; step(2); window.nodraw = true; }); await shot('cove-wait');
  await ev(() => { while (fishing.line()?.phase === 'wait') step(2); }); await shot('cove-bite'); await key('KeyE'); ok(await ev(() => !fishing.line() || fishing.line().phase === 'fight'), 'a second press strikes');
  await ev(() => { if (fishing.line()) { inp.keys.add('KeyE'); step(40); } }); await shot('cove-fight'); await ev(() => { inp.keys.delete('KeyE'); step(400); }); const first = await ev(() => { while (fishing.line()) step(10); go(AT.pier, 0, .8); return fish(1.57); }); ok(first, 'a fish is landed: ' + first); await ev(() => step(20)); await shot('cove-card');
  ok(await ev(() => g.has(Object.keys(fishing.log())[0]) > 0 && ui.goalS === 'Show Osk your fish'), 'it is in the bag, and Osk wants to see it'); await ev(() => talk('osk')); ok(await ev(() => tale.now.state('first').s === 'done' && g.has('coin') >= 15), 'the first job ends with coins');
  // nobody gets stuck without bait
  ok(await ev(() => { g.items.worm = 0; go(AT.bucket, 0, .9); inp.taps.add('KeyE'); step(3); return g.has('worm') > 0; }), 'the bucket on the quay has worms for everybody');
  // the shop
  await ev(() => talk('marit', 1)); ok(await ev(() => tale.now.state('supper')?.s === 'active'), 'Marit asks for supper');
  ok(await ev(() => { g.give('mackerel', 6); const n = g.has('coin'); go(AT.counter, 0, .9); inp.taps.add('KeyE'); step(4); window.wasShop = ui.screen?.id; return !!ui.screen && n > 0; }), 'the counter opens the shop'); await shot('cove-shop'); await key('Escape');
  // the other jobs
  ok(await ev(() => { go(AT.pond, -10.6, 0); g.hour = 9; return ['perch', 'tench', 'carp'].includes(fish(0, 'perch')); }), 'perch bite in the pond'); ok(await ev(() => { go(AT.pier, 0, .8); g.hour = 12; for (let i = 0; i < 4; i++) fish(1.57, 'herring'); return g.has('herring') >= 3; }), 'herring bite at the pier');
  await ev(() => talk('marit')); ok(await ev(() => tale.now.state('supper').out === 'done' && g.has('cutbait') === 4), 'the soup is made');
  await ev(() => talk('pia')); const flat = await ev(() => { go({ x: AT.osk.x - 26, y: AT.osk.y }, 0, 3); for (let y = 0; y < 8 && !fishing.biting().length; y += .5) go({ x: AT.osk.x - 26, y: AT.osk.y }, 0, y); return fish(1.57, 'flounder'); }); ok(flat === 'flounder', 'a flounder comes from the beach ' + flat);
  await ev(() => talk('pia')); ok(await ev(() => g.has('key') === 1), 'Pia gives the key'); await ev(() => talk('tove', 2));
  ok(await ev(() => { go(AT.chest, 0, 1.2); inp.taps.add('KeyE'); step(6); for (let i = 0; i < 6 && !g.has('bulb'); i++) { inp.taps.add('Enter'); step(6); } if (ui.screen) ui.close(); step(20); return g.has('bulb') === 1; }), 'the key opens the chest with the bulb');
  await ev(() => talk('tove')); ok(await ev(() => g.stage === 1 && tale.now.state('moon').s === 'active'), 'the lighthouse shines');
  // halfway, saved and loaded
  ok(await ev(() => { const a = JSON.stringify(fishing.log()); g.save(); step(2); api.load(); step(10); return JSON.stringify(fishing.log()) === a && g.stage === 1 && tale.now.state('moon').s === 'active'; }), 'the fish book, the light and the job are saved');
  ok(await ev(() => { const s = fishing.save; fishing.save = () => null; g.save(); step(2); fishing.save = s; api.load(); step(5); return JSON.stringify(fishing.log()) === '{}'; }), 'a save without a fish book opens with an empty one');
  // the moonfin
  const moon = await ev(() => { g.hour = 22; for (let y = 5; y < 14; y += .5) { go(AT.tower, 0, y); g.player.a = 1.57; if (fishing.biting().length) break; } g.save(); g.give('cutbait', 40); return fishing.biting().some(([k]) => k === 'moonfin') && fish(1.57, 'moonfin'); }); ok(moon === 'moonfin', 'the moonfin comes to the light ' + moon); await ev(() => step(30)); await shot('cove-moon');
  await ev(() => { g.save(); step(2); }); await ev(() => talk('osk', 1)); ok(await ev(() => tale.now.state('moon').out === 'free' && !g.has('moonfin')), 'one end lets it go'); await ev(() => { api.load(); step(10); talk('osk', 2); }); ok(await ev(() => tale.now.state('moon').out === 'kept' && !g.has('moonfin')), 'the other hangs it on a wall');
  // the screens of a game without fighting
  for (const [code, name] of [['Escape', 'pause'], ['KeyI', 'bag'], ['KeyM', 'map']]) { await ev(() => { while (ui.screen) ui.close(); step(5); }); await key(code); ok(await ev(() => !!ui.screen), name + ' opens'); await shot('cove-' + name); }
  await ev(() => { while (ui.screen) ui.close(); step(5); fishing.book(); step(5); }); await shot('cove-book'); ok(await ev(() => ui.screen?.id) === 'fishbook', 'the fish book opens');
});
