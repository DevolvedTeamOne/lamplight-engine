// The lighting, judged by the picture: the seven hard scenes of `npm run light` with plain and with full lighting. Nothing is black or burnt out,
// light stays behind walls, what stands still does not flicker, and a day goes by without jumps.
const fs = require('fs'), path = require('path'), { play } = require('../play.cjs');
play(async ({ ev, ok, page, shot }) => {
  await page.setViewportSize({ width: 480, height: 270 }); await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '../../tools/light/scenes.js'), 'utf8') });
  await ev(() => {
    const cv = document.getElementById('c'), c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true });
    /** draws one frame and returns what is on the screen, by default without any time going by. 0: reads the frame that was drawn last */
    window.pic = (dt = 1e-5) => { if (dt) { window.nodraw = false; step(1, dt); window.nodraw = true; } c.width = cv.width; c.height = cv.height; q.drawImage(cv, 0, 0); return q.getImageData(0, 0, c.width, c.height).data; };
    window.judge = (d) => { let sum = 0, burnt = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { sum += d[i] + d[i + 1] + d[i + 2]; if (Math.min(d[i], d[i + 1], d[i + 2]) > 250) burnt++; } return { mean: Math.round(sum / n / 3), burnt: +(burnt / n * 100).toFixed(1) }; };
    /** how bright a place on the ground is on the screen, or -1 when it is not on it */
    window.ground = (d, x, y) => { const s = gfx.toScreen(x, y, 0, { org: { x: g.world.wx, y: g.world.wy }, ht: g.ht }), X = Math.round(s[0] / gfx.W * c.width), Y = Math.round(s[1] / gfx.H * c.height); if (X < 3 || Y < 3 || X > c.width - 4 || Y > c.height - 4) return -1; let v = 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) { const k = ((Y + j) * c.width + X + i) * 4; v += d[k] + d[k + 1] + d[k + 2]; } return v / 75; };
    /** the share of the picture, in percent, that changed so much that an eye sees it */
    window.changed = (a, b, by = 8) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > by) n++; return +(n / a.length * 400).toFixed(2); };
  });

  const ids = await ev(() => lightScenes.scenes.map((s) => s.id));
  for (const id of ids) {
    const [low, full, err] = await ev((id) => { const out = [1, 4].map((fx) => { lightScenes.open(id, fx); /* it draws one frame */ return judge(pic(0)); }); return [...out, gfx.gl.getError()]; }, id);
    for (const [name, r] of [['plain', low], ['full', full]]) ok(r.mean > (id === 'cellar' ? 8 : 30) && r.mean < 190 && r.burnt < 4, `${id}, ${name}: can be seen and is not burnt out ${JSON.stringify(r)}`);
    ok(full.mean > low.mean * 0.6 && full.mean < low.mean * 1.9 && !err, `${id}: full lighting is about as bright as plain, no error on the card`);
  }

  // a strong lamp in front of the house: the floor behind the wall must not get brighter, the lawn has to
  for (const fx of [1, 4]) {
    const r = await ev((fx) => {
      lightScenes.open('house', fx); g.people = []; lightScenes.hour = g.hour = 1; g.power = false; step(120, 1 / 30); const p = g.player, w = g.world, out = { behind: [], open: [] }, inside = w.building(p.x, p.y)?.id, spots = [];
      step(1); const dark = pic(); let lamp = null; for (let r = 4; r < 14 && !lamp; r += 0.5) for (let a = 0; a < 6.28 && !lamp; a += 0.2) { const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (!w.indoor(x, y) && !w.ray(x, y, p.x, p.y) && ground(dark, x, y) >= 0) lamp = { x: x + Math.cos(a), y: y + Math.sin(a) }; }
      g.mods.push({ id: 'testlamp', draw: (G) => G.fx.light({ x: lamp.x, y: lamp.y, z: 1.5, r: 9, c: [1, 1, 1], i: 4, still: 'test' }) }); step(1); const lit = pic();
      for (let y = -8; y <= 8; y += 0.5) for (let x = -8; x <= 8; x += 0.5) { const X = lamp.x + x, Y = lamp.y + y; if (Math.hypot(x, y) > 6 || Math.hypot(x, y) < 1) continue; const a = ground(dark, X, Y), b = ground(lit, X, Y); if (a < 0) continue; const room = [0, 0.7, 1.4].every((k) => w.indoor(X + k, Y + k) && w.building(X + k, Y + k)?.id === inside); /* no wall in front of it on the screen */ if (room && [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].every(([i, j]) => !w.ray(lamp.x, lamp.y, X + i, Y + j))) out.behind.push(b - a); else if (!w.indoor(X, Y) && w.ray(lamp.x, lamp.y, X, Y)) out.open.push(b - a); }
      const top = (a) => a.sort((p, q) => p - q)[Math.floor(a.length * 0.9)], mid = (a) => a.sort((p, q) => p - q)[a.length >> 1]; return { behind: +top(out.behind)?.toFixed(1), open: +mid(out.open)?.toFixed(1), n: [out.behind.length, out.open.length] };
    }, fx);
    ok(r.n[0] > 15 && r.n[1] > 15 && r.open > 15 && r.behind < r.open * 0.2, `light does not go through a wall, ${fx === 1 ? 'plain' : 'full'}: ${JSON.stringify(r)}`); if (fx === 4) await shot('light-wall');
  }

  // nothing moves, so nothing may flicker; and a small step must not turn the picture over
  const still = await ev(() => { lightScenes.open('street', 4); g.people = []; Object.defineProperties(g.cam, { x: { get: () => g.player.x, set() {} }, y: { get: () => g.player.y, set() {} } }); /* the camera is nailed down, it would creep after the player's look */ const out = []; let a = pic(1 / 60); for (let i = 0; i < 4; i++) { const b = pic(1 / 60); out.push(changed(a, b)); a = b; } return out; });
  ok(Math.max(...still) < 2, 'a street where nothing moves keeps still, percent of the picture that changed: ' + still);

  // a day in the street: by the quarter hour while the sun comes and goes, and full lighting now and then
  const day = await ev(() => { lightScenes.open('street', 1); g.people = []; const out = [], at = (h) => { lightScenes.hour = g.hour = h; step(3, 0.1); return judge(pic()).mean; }; for (let h = 5; h <= 8; h += 0.25) out.push([h, at(h)]); for (let h = 16; h <= 20; h += 0.25) out.push([h, at(h)]); return { out, noon: at(12), midnight: at(0) }; });
  const jump = day.out.map(([h, v], i) => [i && h - day.out[i - 1][0] < 1 ? Math.abs(v - day.out[i - 1][1]) : 0, h]).sort((a, b) => b[0] - a[0])[0], least = day.out.reduce((a, b) => (b[1] < a[1] ? b : a));
  ok(jump[0] < 24, `morning and evening come without a jump, the largest step in a quarter of an hour is ${jump[0]} at ${jump[1]}`); ok(day.midnight > 25 && least[1] > 25 && day.noon > day.midnight * 1.2, `noon ${day.noon}, midnight ${day.midnight}, darkest ${least[1]} at ${least[0]}`);
  const full = await ev(() => { lightScenes.open('street', 4); g.people = []; return [0, 7, 12, 18].map((h) => { lightScenes.hour = g.hour = h; step(3, 0.1); return judge(pic()).mean; }); }); ok(full[2] > full[0] * 1.2 && Math.min(...full) > 25, 'the same with full lighting at 0, 7, 12 and 18: ' + full);
});
