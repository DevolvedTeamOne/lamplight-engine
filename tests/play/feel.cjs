// Movement and hits in the running game: the setting changes how it feels and never what a blow does, presses are not lost, and falls follow the blow.
const { play } = require('../play.cjs');
play(async ({ ev, ok, shot }) => {
  await ev(() => {
    window.skipScenes = true; api.newGame(); step(20); g.flags.noFoes = 1; g.hour = 12; g.weather.rain = g.weather.fog = 0; const F0 = inp.ah.bind(inp); window.tap = ''; inp.ah = (k) => k === window.tap || F0(k);
    window.stand = (feel) => { g.settings.feel = feel; g.foes = []; g.people = []; g.animals = []; g.bodies = []; const p = g.player; p.weps = [makeWeapon(rng, { base: 'bat' }), null]; Object.assign(p.weps[0], { pre: undefined, suf: undefined, rarity: 'steel' }); p.slot = 0; g.weaponDirty(); p.vx = p.vy = 0; p.anim = { k: 'none', t: 0, d: 1 }; p.stam = 100; p.hp = 100; p.a = 0; g.wantsAim = () => 0; };
    window.press = (k) => { window.tap = k; step(1); window.tap = ''; };
  });
  // the same swing, plain and with weight: same damage, same moment
  const blow = (feel) => ev((feel) => { stand(feel); const p = g.player, d = g.spawnFoe(p.x + 1, p.y, { rank: 'common', affix: [], hp: 900, a: 0 }), r = Math.random; let dmg = 0; const f0 = rng.f; rng.f = () => 0.5; const n = (g.bus.m.hit || []).length; g.bus.on('hit', (e) => { dmg = e.dmg; }); const t0 = g.t; let at = 0; press('attack'); for (let i = 0; i < 60; i++) { step(1); if (dmg && !at) at = g.t - t0; } g.bus.m.hit.length = n; rng.f = f0; return [Math.round(dmg * 100), Math.round(at * 100)]; }, feel);
  const [a, b] = [await blow(0), await blow(1)]; ok(a[0] > 0 && a.join() === b.join(), `a blow does the same with weight and plain ${a} ${b}`);
  // two quick presses give two swings, one press during the pause of a hit as well
  const swings = (feel) => ev((feel) => { stand(feel); let n = 0; const L = (g.bus.m.swing || []).length; g.bus.on('swing', () => n++); press('attack'); step(12); press('attack'); step(60); g.bus.m.swing.length = L; return n; }, feel);
  ok(await swings(1) === 2, 'a press before a swing is over makes the next one'); ok(await swings(0) === 1, 'plain drops it, as it always did');
  ok(await ev(() => { stand(1); let n = 0; const L = g.bus.m.swing.length; g.bus.on('swing', () => n++); g.fx.stop(0.1); step(2); press('attack'); step(30); g.bus.m.swing.length = L; return n; }) === 1, 'a press while a hit holds the picture is kept');
  ok(await ev(() => { stand(1); let n = 0; const L = g.bus.m.swing.length; g.bus.on('swing', () => n++); g.fx.stop(0.1); press('attack'); g.bus.emit('screen', { id: 'bag' }); step(30); g.bus.m.swing.length = L; return n; }) === 0, 'opening a menu forgets it');
  // the setting for the pause
  ok(await ev(() => { stand(1); g.fx.stopT = 0; g.fx.stopK = 0; g.fx.stop(0.2); const z = g.fx.stopT; g.fx.stopK = 1; g.fx.stop(0.2); const o = g.fx.stopT; g.fx.stopT = 0; return z === 0 && o === 0.2; }), 'the pause on hits can be turned off');
  // falling: nobody turns round to fall, and the body ends up past where it stood
  const fall = await ev(() => { stand(1); const p = g.player, d = g.spawnFoe(p.x + 1, p.y, { rank: 'common', affix: [], hp: 5, a: Math.PI / 2 }), x = d.x; g.hurt(d, 500, { kind: 'melee', from: p, heavy: true, knock: 4 }); step(40); return { a: d.a, dead: d.dead, on: d.x - x }; }); ok(fall.dead && Math.abs(fall.a - Math.PI / 2) < 1e-6 && fall.on > 0.1 && fall.on < 1.5, 'a body falls the way it was hit ' + JSON.stringify(fall)); await shot('feel-fall');
  // calm: the camera is not pushed, and pushed or not the mouse means the same place
  ok(await ev(() => { stand(1); g.settings.motion = 0; g.camKick.push(0, 0.3); step(3); const c = g.camKick.x; g.settings.motion = 1; g.camKick.push(0, 0.3); step(3); const m = g.camKick.x; step(90); return c === 0 && m > 0.02 && Math.abs(g.camKick.x) < 0.01; }), 'calm camera movement keeps the camera still, and otherwise it settles');
  ok(await ev(() => Object.keys(g.errs).length) === 0, 'no errors');
});
