// A bot that walks, fights and presses everything all over the map for half a minute, with crowds out. Looks for errors, broken numbers and slow frames.
const { play } = require('../play.cjs');
play(async ({ ev, ok }) => {
  const r = JSON.parse(await ev(() => {
    api.newGame(); g.setStage(2); let s = 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, p = g.player, places = land.landmarks.concat(Array.from({ length: 14 }, () => ({ x: 400 + rnd() * 1200, y: 400 + rnd() * 1200 }))), keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD']; const T = performance.now(); let n = 0, worst = 0, nan = 0, foes = 0; const met = {};
    while (performance.now() - T < 30000) {
      if (!p.vehicle && g.player === p) { const t = places[Math.floor(rnd() * places.length)], q = g.world.slide(t.x, t.y, 0.3); p.x = q.x; p.y = q.y; g.world.focus(p.x, p.y, true); while (g.world.queue.length) g.world.pump(4); } p.hp = p.hpMax; g.hour = (g.hour + 1.3) % 24;
      for (let i = 0; i < 240; i++) {
        if (i % 40 === 0) { keys.forEach((k) => inp.keys.delete(k)); inp.keys.add(keys[Math.floor(rnd() * 4)]); } if (i % 20 === 0) inp.taps.add(['Mouse0', 'KeyE', 'KeyE', 'KeyQ', 'Space', 'KeyG', 'KeyF', 'KeyC', 'Digit1'][Math.floor(rnd() * 9)]); if (ui.screen) { met[ui.screen.id] = (met[ui.screen.id] || 0) + 1; inp.taps.add(rnd() < 0.4 ? 'KeyE' : 'Escape'); }
        if (!g.started) { api.newGame(); return JSON.stringify({ quit: 1 }); } const a = performance.now(); step(1, 1 / 30); worst = Math.max(worst, performance.now() - a); n++; foes = Math.max(foes, g.foes.length); if (!Number.isFinite(g.player.x + g.player.y + g.player.hp)) nan++; if (p.hp < 30) p.hp = p.hpMax;
      }
    }
    return JSON.stringify({ frames: n, avg: +((performance.now() - T) / n).toFixed(2), worst: Math.round(worst), nan, foes, met, day: g.day, kills: g.kills });
  }));
  console.log(JSON.stringify(r)); ok(r.frames > 500, 'it ran for a while'); ok(!r.nan, 'positions stay numbers'); ok(r.foes > 15, 'crowds came out');
});
