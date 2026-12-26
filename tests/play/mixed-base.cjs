// What only goes wrong when a base meets the rest of the engine: a save while its floor falls, a raid at bedtime, rain, trees and parked cars.
const { play } = require('../play.cjs');
play(async ({ ev, ok }) => {
  await ev(() => {
    window.go = (x, y, l = 0) => { g.goLevel(l, x, y); g.world.focus(x, y, true); while (g.world.queue.length) g.world.pump(4); step(5); }; window.until = (f, secs) => { for (let i = 0; i < secs * 10; i++) { if (f()) return true; step(6); } return !!f(); };
    window.free = (X, Y, R) => { const w = g.world; for (let y = -R; y < R; y++) for (let x = -R; x < R; x++) { const k = w.idx(X + x, Y + y); if (k < 0 || w.bi[k] || w.wn[k] || w.ww[k] || w.mat[k] === MATS.asphalt || w.mat[k] === MATS.water) return false; } return true; };
    window.start = () => { api.newGame(); step(20); g.flags.noFoes = true; g.foes = []; g.flags.weather = { rain: 0, fog: 0 }; g.hour = 12; g.player.inv = 1e9; };
    /** a new game on an open meadow */ window.meadow = () => { start(); const P = g.player, w = g.world; let at = null; for (let r = 0; r < 60 && !at; r += 3) for (let a = 0; a < 24 && !at; a++) { const x = Math.floor(P.x + Math.cos(a / 3.8) * r), y = Math.floor(P.y + Math.sin(a / 3.8) * r); if (free(x, y, 11)) at = [x, y]; } window.AT = at; go(at[0] + 0.5, at[1] + 6.5); for (const p of [...w.props]) if (Math.hypot(p.x - at[0], p.y - at[1]) < 12) w.breakProp(p); };
    window.plan = (id, m, a, b = a) => base.plan(id, m, [AT[0] + a[0], AT[1] + a[1]], [AT[0] + b[0], AT[1] + b[1]], 0); window.put = (...a) => { const n = base.build(plan(...a), true); step(3); return n; }; window.reload = () => { g.save(); const r = api.load(); step(5); return r; };
    /** two storeys, seven by seven */ window.house = () => { put('room', 'wood', [-3, -3], [3, 3]); put('stairs', 'wood', [-2, -2]); put('floor', 'wood', [-3, -3], [3, 3]); }; window.upper = () => Object.keys(base.base.S.tiles).filter((k) => k.includes('@')).length;
  });
  // the walls below are blown away, and the game is saved in the second between the creak and the fall
  const fall = await ev(() => {
    meadow(); house(); go(AT[0] + 1.5, AT[1] + 1.5, 1); const t = things.spawn('crate', AT[0] - 0.5, AT[1] + 1.5, { lv: 1 }); step(5); let gave = 0; g.bus.on('giving', () => gave++); const o = { up: g.world.level, floor: upper() > 9 };
    g.floors.on(0, () => { for (const x of [-3, 0, 3.9]) for (const y of [-3, 0, 3.9]) if (x || y) g.wreck.blast(AT[0] + x, AT[1] + y, 4, 400); }); o.gave = until(() => gave, 3); step(10); o.yet = g.world.level === 1 && things.things.get(t.id)?.lv === 1; o.load = reload(); step(90); o.lv = g.world.level; o.tiles = upper(); o.crates = [...things.things.values()].filter((q) => q.k === 'crate').map((q) => q.lv); o.due = g.falls.due.length; return o;
  });
  ok(fall.up === 1 && fall.floor && fall.gave && fall.yet && fall.load, 'saved while the floor gives way ' + JSON.stringify(fall));
  ok(fall.lv === 0 && !fall.tiles && !fall.due && fall.crates.every((l) => l === 0), 'after loading it comes down with everything on it, and the base knows that it is gone');
  ok(await ev(() => { put('room', 'brick', [-3, -3], [3, 3]); return g.world.at(0, () => g.world.indoor(AT[0], AT[1])) && upper() > 40; }), 'and one can build there again');
  // foes on their way to the base
  const raid = await ev(() => { meadow(); put('room', 'wood', [-3, -3], [3, 3]); go(AT[0] + 0.5, AT[1] + 0.5); const camp = () => { ui.closeAll(); ui.camp(); const s = ui.screen?.id || ''; ui.closeAll(); return s; }, a = camp(), n = base.raid({ n: 4, far: 40 }).length, far = Math.min(...g.foes.map((f) => Math.hypot(f.x - g.player.x, f.y - g.player.y))), b = camp(); for (const f of [...g.foes]) f.dead = true; return { a, n, far: Math.round(far), b, c: camp() }; });
  ok(raid.a === 'camp' && raid.n && raid.far > 22 && raid.b === '' && raid.c === 'camp', 'nobody sleeps through a raid that is still on its way ' + JSON.stringify(raid));
  // rain, with the player on another floor
  const rain = await ev(() => { meadow(); house(); put('barrel', '', [2, 2]); put('barrel', '', [5, 0]); const [a, b] = base.base.S.things.filter((q) => q.p === 'barrel'); go(AT[0] + 1.5, AT[1] - 1.5, 1); g.flags.weather = { rain: 1, fog: 0 }; step(60); g.hour += 1; step(60); return { lv: g.world.level, in: a.water, out: b.water }; });
  ok(rain.lv === 1 && rain.in === 30 && rain.out > 50, 'rain fills the barrel in the yard and not the one inside, also seen from upstairs ' + JSON.stringify(rain));
  // a house over the stump of a tree
  const tree = await ev(() => {
    start(); let t = null; for (let r = 40; r < 500 && !t; r += 25) for (let a = 0; a < 8 && !t; a++) { go(HOME_AT.x + Math.cos(a) * r, HOME_AT.y + Math.sin(a) * r); t = g.world.trees.find((q) => !q.st && g.nature.grove.isTree(q.k) && free(Math.floor(q.x), Math.floor(q.y), 5)); } if (!t) return null;
    AT = [Math.floor(t.x), Math.floor(t.y)]; go(t.x + 1.6, t.y); const o = { fell: g.nature.fell(t.x, t.y, 0, 'player') }; step(400); go(AT[0] + 6, AT[1] + 6); const stump = () => g.world.trees.filter((q) => q.x === t.x && q.y === t.y).length; o.before = stump(); put('room', 'wood', [-2, -2], [2, 2]); o.inside = stump(); for (let d = 0; d < 6; d++) { g.day++; g.newDay(); step(5); } o.later = stump(); reload(); o.loaded = stump(); return o;
  });
  ok(tree?.fell && tree.before > 0 && !tree.inside && !tree.later && !tree.loaded, 'the stump under a new house does not stand in the room, nor does a young tree ' + JSON.stringify(tree));
  // a wall where a car is parked
  const car = await ev(() => { meadow(); g.veh.spawn('wagon', AT[0] + 0.5, AT[1] + 0.5, 0); step(5); const L = plan('wall', 'brick', [-7, 0], [5, 0]), bad = L.filter((q) => q.bad); return { all: L.length, bad: bad.length, why: bad[0]?.bad, beside: plan('wall', 'brick', [-7, 3], [5, 3]).filter((q) => q.bad).length }; });
  ok(car.bad > 2 && car.bad < 7 && car.all - car.bad >= 6 && car.why === 'Something is in the way' && !car.beside, 'no wall goes up through a parked car, only beside it ' + JSON.stringify(car));
  // what is left of a crate, smashed once more
  ok(await ev(() => { meadow(); const t = things.spawn('crate', AT[0] + 0.5, AT[1] + 0.5); step(5); things.smash(t); step(5); const bits = [...things.things.values()].filter((q) => q.bit), n = bits.length; for (const b of bits) things.smash(b); step(5); return n > 0 && ![...things.things.values()].some((q) => bits.includes(q)); }), 'debris can be smashed as well, and is gone');
});
