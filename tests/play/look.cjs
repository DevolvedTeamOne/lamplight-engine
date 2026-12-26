// Draws real frames: day, night, indoors, every weather, every quality level. Fails when a picture is black or a shader does not compile.
const { play } = require('../play.cjs');
play(async ({ ev, ok, shot, page }) => {
  await ev(() => { api.newGame(); g.flags.noFoes = true; step(20); });
  const blank = await ev(() => { const gl = gfx.gl, f = gl.createFramebuffer(), px = new Uint8Array(96 * 96 * 4), out = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (let n = 0; n < gfx.layers; n++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gfx.tarr, 0, n); gl.readPixels(0, 0, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, px); if (!px.some((v, i) => i % 4 === 3 && v > 100)) out.push(n); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); return out; });
  ok(!blank.length, 'every surface, front and mark has a picture ' + blank);
  const bright = () => ev(() => { window.nodraw = false; step(1); window.nodraw = true; const c = document.createElement('canvas'); c.width = 64; c.height = 36; const q = c.getContext('2d'); q.drawImage(document.getElementById('c'), 0, 0, 64, 36); const d = q.getImageData(0, 0, 64, 36).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (64 * 36 * 3); });
  for (const [name, hour, front, fx] of [['day', 11, 'clear', 2], ['night', 23, 'clear', 2], ['storm', 21, 'storm', 1], ['fog', 8, 'fog', 3], ['full', 20, 'rain', 4]]) { await ev(([h, f, q]) => { g.hour = h; g.settings.fx = q; g.atmos.front(f, 600); for (let i = 0; i < 4; i++) step(20, 0.1); }, [hour, front, fx]); const b = await bright(); ok(b > 6 && b < 235, `${name} can be seen, brightness ${b.toFixed(0)}`); await shot('look-' + name); }
  await ev(() => { g.settings.fx = 2; g.hour = 21; g.atmos.front('clear', 600); g.player.x = land.home.x; g.player.y = land.home.y; step(40); }); ok((await bright()) > 6, 'the house from inside'); await shot('look-inside'); void page;
});
