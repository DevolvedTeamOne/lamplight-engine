// The scenes that are hard for lighting. Plain JavaScript that runs inside a built game, so the same file shows any version of the engine:
// in the page that `npm run light` makes, in its pictures, and in tests/play/light.cjs. What only a newer engine has is asked for first.
(() => {
  const C = 64, HOME = [15 * C, 15 * C], SHOP = [16 * C, 15 * C];
  /** the same dice every time, so that two versions show the same rain */
  const dice = (seed) => { let s = seed >>> 0; Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; rng.s = seed; };
  const DRY = { rain: 0, fog: 0.02, wet: 0.1, wind: 0.6, storm: 0, snow: 0 };
  const LOOKS = [{ top: '#b3424a', leg: '#2c3448' }, { top: '#d6b25a', leg: '#3a3040' }, { top: '#5a86a8', leg: '#2a2c34' }, { top: '#8a9a6a', leg: '#3c3a48' }];
  let S = null, hour = 12, walkers = [], n = 0;

  /** somebody who walks from point to point for ever, so that shadows move */
  const walker = (points, speed = 1.1) => { const i = walkers.length, o = g.spawnPerson({ pid: 'light' + i, name: '', look: { ...g.player.look, ...LOOKS[i % 4] }, x: points[0][0], y: points[0][1], mode: 'stand', immortal: true, calm: true, noLook: true, lv: g.world.level }); walkers.push({ o, points, speed, k: 0 }); };
  const stroll = (dt) => { for (const w of walkers) { const { o, points } = w; if (points.length > 1) { let t = points[(w.k + 1) % points.length], d = Math.hypot(t[0] - w.x, t[1] - w.y); if (w.x === undefined) [w.x, w.y] = points[0]; else if (d < 0.1) w.k++; t = points[(w.k + 1) % points.length]; d = Math.hypot(t[0] - w.x, t[1] - w.y) || 1; const s = Math.min(d, w.speed * dt); w.x += (t[0] - w.x) / d * s; w.y += (t[1] - w.y) / d * s; o.a = Math.atan2(t[1] - w.y, t[0] - w.x); o.ph = (o.ph || 0) + s * 4.4; o.amp = 0.7; } else [w.x, w.y] = points[0]; o.x = w.x; o.y = w.y; o.vx = o.vy = 0; } };
  const go = (lv, at, x, y) => { g.goLevel(lv, at[0] + x, at[1] + y); g.player.vx = g.player.vy = 0; g.cam.x = g.player.x; g.cam.y = g.player.y; g.world.focus(g.player.x, g.player.y, true); while (g.world.queue.length) g.world.pump(4); };
  const near = (at, list) => list.map(([x, y]) => [at[0] + x, at[1] + y]);

  const scenes = [
    { id: 'house', name: 'Daylight in the house', hour: 17, weather: DRY, setup() { go(0, HOME, 28, 31); walker(near(HOME, [[24.5, 31.5], [29.5, 31.5]])); } },
    { id: 'fire', name: 'Fire in fog', hour: 1, weather: { ...DRY, fog: 0.8, wind: 0.35 }, setup() { go(0, HOME, 21.5, 45); g.fx.fire(HOME[0] + 18, HOME[1] + 42, 1.5, 9e9, 1, 'world'); walker(near(HOME, [[15, 40], [20, 38.5], [23, 43], [18, 46], [14, 44]])); walker(near(HOME, [[21, 41]])); }, each() { for (const f of g.fx.fires) f.t = Math.max(f.t, f.T - 60); } },
    { id: 'neon', name: 'Neon street in the rain', hour: 22.5, weather: { rain: 0.68, fog: 0.14, wet: 1, wind: 1.4, storm: 0, snow: 0 }, setup() { go(0, SHOP, 18, 57); g.player.a = 2.4; walker(near(SHOP, [[9, 57.4], [27, 57.4]])); walker(near(SHOP, [[27, 60.5], [6, 60.5]]), 1.5); } },
    { id: 'forest', name: 'Forest at dawn', hour: 7, weather: { ...DRY, fog: 0.42, wet: 0.3 }, setup() { go(0, [18 * C, 10 * C], 42, 22); walker([[g.player.x - 5, g.player.y - 2], [g.player.x + 6, g.player.y - 2]]); } },
    { id: 'cellar', name: 'Dark cellar, one flashlight', hour: 1, weather: DRY, look: [0.22, 0.4], setup() { g.power = false; go(-1, SHOP, 23.5, 47); g.player.flash = true; g.player.a = Math.PI; walker(near(SHOP, [[15, 45.5], [15, 50.5]])); walker(near(SHOP, [[19.5, 49]])); } },
    { id: 'storm', name: 'Thunderstorm', hour: 20.4, weather: { rain: 1, fog: 0.2, wet: 1, wind: 2.8, storm: 1, snow: 0 }, setup() { go(0, HOME, 30, 45); walker(near(HOME, [[29.5, 38], [29.5, 58]]), 2); }, each(i) { if (i % 260 === 40) { dice(i + 11); g.atmos.w.strike(g, i % 520 < 260 ? 900 : 17, i % 520 >= 260); } } },
    { id: 'street', name: 'Town street through the day', hour: 17.4, weather: DRY, setup() { go(0, HOME, 47, 57); walker(near(HOME, [[40, 58.5], [56, 58.5]])); walker(near(HOME, [[52, 60.5], [38, 60.5]]), 1.4); } },
  ];

  /** one frame. draw: show it, or only keep the world moving */
  const tick = (dt, draw = true, keys = null, mouse = null) => {
    const p = g.player; inp.pad = false; inp.keys.clear(); if (keys) for (const k of keys) inp.keys.add(k); const box = mouse || S.look || [0.62, 0.42]; inp.mx = box[0] * gfx.UW; inp.my = box[1] * gfx.UH;
    g.hour = hour; g.flags.weather = S.weather; g.atmos.w.boltT = 1e9; p.hp = p.hpMax; p.stam = p.stamMax; p.inv = 1; p.burn = 0; stroll(dt); S.each?.(n++); window.nodraw = !draw; step(1, dt);
  };
  const open = (id, fx = 4) => {
    S = scenes.find((s) => s.id === id); hour = S.hour; walkers = []; n = 0; dice(7); ui.closeAll?.(); api.newGame(); dice(7); g.sound.volume?.('master', 0); g.settings.fx = fx; if ('force' in gfx) gfx.force = fx; g.settings.shake = 0; g.settings.flash = 2; g.flags.noFoes = g.flags.freezeClock = true; g.setStage(1); window.skipScenes = true;
    // only the picture is on show: nobody else in town, no words on the screen
    g.mods = g.mods.filter((m) => ['atmosphere', 'vehicles', 'water', 'skills'].includes(m.id)); g.people = []; g.foes = []; ui.draw = (c, w, h) => c.clearRect(0, 0, w, h); const w = g.atmos.w; w.load({ k: S.weather.fog > 0.6 ? 'fog' : S.weather.rain > 0.9 ? 'storm' : S.weather.rain ? 'rain' : 'clear', t: 9e9, dir: 0.5 });
    g.hour = hour; g.flags.weather = S.weather; [g.atmos.dx, g.atmos.dy] = S.drift || [0, 0]; g.atmos.cl = [0, 0]; if (g.atmos.pass_?.flow) g.atmos.pass_.flow.ox = 1e9; /* the air on the card starts afresh too */ S.setup(); for (let i = 0; i < 110; i++) tick(0.1, false); n = 0; dice(7); g.t = 100; tick(1 / 60, true); return true;
  };
  window.lightScenes = { scenes, open, tick, get hour() { return hour; }, set hour(h) { hour = h; }, get now() { return S; } };
})();
