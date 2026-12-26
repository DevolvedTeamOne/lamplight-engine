// Armed people, the camp they guard, companions of the wild, vehicles, fire and weather.
const { play } = require('../play.cjs');
play(async ({ ev, step, ok, shot }) => {
  await ev(() => { api.newGame(); g.flags.noFoes = true; const y = land.landmarks.find((l) => l.tag === 'yard'); window.yard = y; g.player.x = y.x; g.player.y = y.y + 40; g.world.focus(g.player.x, g.player.y, true); }); await step(60);
  ok(await ev(() => g.people.filter((q) => q.camp?.id === 'yard').length) === 4, 'four guards hold the yard');
  ok(await ev(() => { const q = g.people.find((o) => o.pid === 'yard.gate'), p = g.player; p.x = q.x; p.y = q.y + 7; p.unseen = 0; for (let i = 0; i < 420 && q.m !== 'fight'; i++) { p.hp = p.hpMax; step(1); } return q.m === 'fight'; }), 'a guard who sees the player fights');
  ok(await ev(() => { const p = g.player; let low = p.hpMax; for (let i = 0; i < 900 && low === p.hpMax; i++) { step(1); low = Math.min(low, p.hp); if (p.hp < 30) p.hp = p.hpMax; } return low < p.hpMax; }), 'and can hurt them');
  ok(await ev(() => { let clear = 0; g.bus.on('campClear', () => clear++); g.player.hp = g.player.hpMax; for (let k = 0; k < 40 && !clear; k++) { for (const o of [...g.people]) if (o.camp?.id === 'yard' && !o.dead) g.hurt(o, 400, { kind: 'gun', from: g.player }); g.player.hp = g.player.hpMax; step(20); } return clear === 1 && g.flags['street.goal'] === 2; }), 'the yard falls once, and the goal is done');
  ok(await ev(() => { g.save(); step(5); for (let i = 0; i < 60; i++) step(1); return !g.people.some((q) => q.camp?.id === 'yard' && !q.dead && !q.yield); }), 'and nobody comes back');
  // driving
  ok(await ev(() => { const v = g.veh.spawn('wagon', land.start.x + 26, land.start.y + 20, 0, true); v.fuel = 30; window.car = v; g.player.x = v.x; g.player.y = v.y + 1.6; g.world.focus(v.x, v.y, true); while (g.world.queue.length) g.world.pump(4); step(2); g.veh.enter(v); step(30); return !!g.player.vehicle; }), 'the player gets in a car');
  ok(await ev(() => { const x = car.x, y = car.y; inp.pad = false; for (const v of g.veh.fleet().filter((o) => o.guest && Math.hypot(o.x - x, o.y - y) < 60)) g.veh.remove(v); /* a free road */ inp.keys.add('KeyW'); let top = 0; for (let i = 0; i < 240; i++) { step(1); top = Math.max(top, Math.hypot(car.x - x, car.y - y)); } inp.keys.clear(); return top; }) > 6, 'and it drives');
  ok(await ev(() => { inp.keys.add('KeyS'); step(200); inp.keys.clear(); step(120); inp.taps.add('KeyE'); step(30); return !g.player.vehicle; }), 'and lets them out');
  // fire, blasts and weather
  ok(await ev(() => { const p = g.player, d = g.spawnFoe(p.x + 8, p.y, {}); d.affix = []; g.fx.fire(d.x, d.y, 2, 5, 1, 'player'); step(40); return !!d.status.burn || d.dead; }), 'fire burns foes, except those that burn already'); ok(await ev(() => { const p = g.player, d = g.spawnFoe(p.x + 9, p.y + 3, {}); g.blast(d.x, d.y, 3, 300, {}); step(3); return d.dead; }), 'a blast kills');
  await ev(() => { g.foes = []; }); // a strong one can outlive the fire, and the player only stands there while the weather changes
  ok(await ev(() => ['clear', 'rain', 'storm', 'fog'].map((k) => { g.atmos.front(k, 600); for (let i = 0; i < 8; i++) step(60, 0.1); return [k, g.weather.rain, g.weather.fog]; }).every(([k, rain, fog]) => Number.isFinite(rain + fog) && (k === 'clear' ? rain < 0.3 : k === 'fog' ? fog > 0.3 : rain > 0.3)) || JSON.stringify(g.weather)) === true, 'weather fronts bring rain and fog');
  await shot('people');
});
