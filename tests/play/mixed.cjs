// What only goes wrong when parts of the engine meet: resting with the police on the way, a new day after going down, friends who are left behind.
const { play } = require('../play.cjs');
play(async ({ ev, step, ok }) => {
  await ev(() => {
    window.start = () => { api.newGame(); step(20); g.flags.noFoes = true; g.foes = []; g.player.inv = 1e9; }; window.go = (x, y, l = 0) => { g.goLevel(l, x, y); g.world.focus(x, y, true); while (g.world.queue.length) g.world.pump(4); step(20); }; window.now = () => g.day * 24 + g.hour;
    window.until = (f, secs) => { for (let i = 0; i < secs * 4; i++) { if (f()) return true; step(15); } return false; }; window.camp = () => { ui.closeAll(); ui.camp(); const s = ui.screen?.id || ''; ui.closeAll(); return s; };
  });
  // resting
  await ev(() => { start(); go(HOME_AT.x + 26, HOME_AT.y + 44); }); ok(await ev(() => camp() === 'camp'), 'on a quiet day the player can rest');
  ok(await ev(() => { g.spawnPerson({ pid: 'eye', x: g.player.x + 3, y: g.player.y, look: g.player.look, mode: 'stand', hp: 500, hpMax: 500 }); watch.commit('murder', { seenBy: ['eye'] }); return until(() => watch.law.S.hunt, 30) && camp() === ''; }), 'nobody sleeps until morning while the police are on their way');
  ok(await ev(() => { watch.law.S.hunt = null; watch.clear(); return camp() === 'camp'; }), 'when they are gone, resting works again');
  ok(await ev(() => { start(); go(HOME_AT.x + 26, HOME_AT.y + 44); const o = g.spawnFighter({ pid: 'thug', side: 'x', kit: 'club', hostile: true, look: g.player.look, x: g.player.x + 6, y: g.player.y, tough: 3 }); o.mad = true; o.sus = 1; o.a = Math.PI; return until(() => g.hot, 20) && camp() === ''; }), 'nor in the middle of a fight with people');
  // going down
  ok(await ev(() => { start(); let n = 0; g.bus.on('newDay', (e) => { n += e.day; }); const d = g.day; g.player.inv = 0; g.hurtPlayer(1e6); step(200); inp.taps.add('Enter'); step(120); return !g.player.down && g.day === d + 1 && n === g.day; }), 'waking up after going down is a new day, and everybody hears of it');
  // friends
  const pals = await ev(() => { start(); go(HOME_AT.x + 29, HOME_AT.y + 45); const look = g.player.look; for (const [n, x] of [['p1', 1], ['p2', 2], ['p3', 3]]) g.spawnPerson({ pid: n, look, x: g.player.x + x, y: g.player.y, mode: 'follow' }); go(SHOP_AT.x + 25, SHOP_AT.y + 50); step(200); const L = ['p1', 'p2', 'p3'].map((n) => g.person(n)); let least = 9; for (const a of L) for (const b of L) if (a !== b) least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y)); return { far: Math.max(...L.map((o) => Math.hypot(o.x - g.player.x, o.y - g.player.y))), least }; });
  ok(pals.far < 6 && pals.least > 0.4, 'friends who were left behind catch up, and do not stand inside each other ' + JSON.stringify(pals));
  ok(await ev(() => { let bad = 0; for (let i = 0; i < 12; i++) { go(HOME_AT.x + 29.5, HOME_AT.y + 28 + (i % 3)); g.player.a = i; const o = g.person('p1'); o.x = g.player.x + 200; step(1); if (!g.world.clearWalk(g.player.x, g.player.y, o.x, o.y)) bad++; } return bad; }) === 0, 'and never on the other side of a wall');
  // levels
  ok(await ev(() => { go(HOME_AT.x + 26, HOME_AT.y + 28, 1); return g.spawnFoe(g.player.x + 1, g.player.y).lv === 1 && g.spawnAnimal('dog', g.player.x + 1, g.player.y).lv === 1; }), 'a foe or an animal put out upstairs knows that it is upstairs');
  // every screen that has a key: the same key closes it again, also after the player has moved it
  ok(await ev(() => { start(); go(HOME_AT.x + 29, HOME_AT.y + 38); inp.pad = false; const press = (k) => { inp.taps.add(k); step(3); return ui.screen?.id || ''; }, L = [['KeyI', 'KeyO'], ['KeyM', 'KeyU'], ['Tab', 'KeyK'], ['KeyJ', 'KeyL'], ['KeyP', 'KeyN']], bad = []; const all = (n) => { for (const l of L) if (!press(l[n]) || press(l[n])) { bad.push(l[n]); ui.closeAll(); step(3); } }; all(0); for (const [k, to] of L) inp.binds.move('keys', k, to); all(1); inp.binds.set(); return bad.join(); }) === '', 'the keys for bag, map, skills, journal and people open their screen and close it again');
  ok(await ev(() => { const p = g.player, v = g.veh.spawn('wagon', p.x + 1, p.y + 6, 0, true); v.offers = []; g.veh.enter(v); step(40); const press = (k) => { inp.taps.add(k); step(15); return ui.screen?.id || ''; }, a = press('KeyC'), b = press('KeyC'); ui.closeAll(); return a + '>' + b; }) === 'vehicle.card>', 'and so does the key for the card of a vehicle');
  // another weapon in the middle of a reload, by way of the bag
  const mags = await ev(() => { start(); const p = g.player, gun = makeWeapon(rng, { base: 'pistol' }), bat = makeWeapon(rng, { base: 'bat' }), none = { k: 'none', t: 0, d: 1 }, out = []; for (const to of [bat, null, gun]) { p.weps = [to === gun ? bat : to, gun]; p.slot = 1; gun.ammo = 0; g.items = { rounds: 24 }; p.anim = none; g.weaponDirty(); step(5); g.reload(); step(5); const was = p.anim.k; if (to !== gun) p.slot = 0; g.weaponDirty(); step(200); out.push([was, p.anim.k, gun.ammo > 0, 'ammo' in bat, Object.keys(g.items).join()].join(' ')); } return out; });
  ok(mags[0] === 'reload none false false rounds' && mags[1] === mags[0] && mags[2] === 'reload none true false rounds', 'putting a gun away stops its reload, with a bat or nothing in hand instead, and one that stays is loaded ' + JSON.stringify(mags));
  // a body in hand when the player is taken somewhere else
  const haul = await ev(() => { const out = []; for (const how of ['arrest', 'down']) { start(); go(HOME_AT.x + 29, HOME_AT.y + 38); const p = g.player; g.spawnFighter({ pid: 'thug', side: 'x', kit: 'club', look: p.look, x: p.x + 1, y: p.y }); g.personDies(g.person('thug'), 'player'); step(30); const b = g.bodies.find((q) => q.pid === 'thug'); p.x = b.x + 0.8; p.y = b.y; p.drag = b; step(20); const held = p.drag === b, x = b.x; if (how === 'arrest') { watch.arrest('watch'); step(150); } else { p.down = true; g.wake(); step(5); } out.push([held, !!p.drag, Math.abs(b.x - x) < 0.1, Math.hypot(p.x - b.x, p.y - b.y) > 4].join()); ui.closeAll(); } return out; });
  ok(haul.every((q) => q === 'true,false,true,true'), 'a body the player was dragging stays behind when they are arrested or wake up at home ' + JSON.stringify(haul));
  // a broken number
  ok(await ev(() => { const w = g.world; return w.cast(NaN, 5, 1, 0, 9) === 0 && w.cast(g.player.x, g.player.y, NaN, NaN, 9) === 0 && w.ray(g.player.x, g.player.y, NaN, 3) === false; }), 'a broken number does not hang the page');
  await step(5);
});
