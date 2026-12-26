// Takes the pictures of the front page and the README from the running demo: node site/pictures.cjs [name]
// Do it again when the demo looks different. Look at them before you commit them.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { open } = require('../tests/browser.cjs'), OUT = path.join(__dirname, 'img');
const at = (place, x, y) => `{ const q = ${place}; g.player.x = q.x + ${x}; g.player.y = q.y + ${y}; }`;
const SHOTS = {
  front: `${at('SHOP_AT', 20, 58.6)} g.hour = 20.2; g.weather.wet = 0.9; g.player.a = 2; ui.hidden = true;`, // no interface over it: the page writes there
  night: `${at('SHOP_AT', 17, 58)} g.hour = 20.2; g.weather.wet = 0.9; g.player.a = 2;`,
  day: `${at('HOME_AT', 29, 40)} g.hour = 17.8;`,
  storm: `${at('SHOP_AT', 28, 57)} g.hour = 22; g.atmos.front('storm', 600); step(900);`,
  fight: `${at('SHOP_AT', 30, 57)} g.hour = 21; for (let i = 0; i < 9; i++) g.spawnFoe(g.player.x + 3 + (i % 3) * 1.4, g.player.y - 3 + i * 0.7, { aware: 1, st: 'chase' }); g.fx.fire(g.player.x + 4, g.player.y + 1, 1.4, 60, 1, 'player');`,
  talk: `g.hour = 18.6; { const o = g.people.find((q) => q.pid === Object.keys(tale.now.content?.people || {})[0]) || g.people[0]; g.player.x = o.x; g.player.y = o.y + 1.4; step(4); inp.taps.add('KeyE'); }`,
  skills: 'ui.skills();',
  broken: `${at('HOME_AT', 29, 41)} g.hour = 17.2; g.world.focus(g.player.x, g.player.y, true); while (g.world.queue.length) g.world.pump(4); for (const [x, y] of [[24, 34], [27, 34], [30, 34], [27, 33]]) for (let i = 0; i < 3; i++) g.blast(HOME_AT.x + x, HOME_AT.y + y, 3.5, 300, { safe: true }); step(420);`,
};
/** the map editor, in the evening, with the roof of a shop open */
async function editor() {
  execFileSync(process.execPath, [path.join(__dirname, '../build.cjs'), 'modules/editor']); const b = await open(1280, 720, path.join(__dirname, '../dist/editor.html'));
  await b.ev(() => { window.nodraw = true; step(30); const v = editor.view, h = editor.doc.buildings.find((q) => q.kind === 'shop'); v.x = h.x + h.w / 2 - 3; v.y = h.y + h.h / 2 + 1; v.hour = 19.2; step(60); window.nodraw = false; step(1); window.nodraw = true; });
  const p = await b.ev(() => { const v = editor.view, h = editor.doc.buildings.find((q) => q.kind === 'shop'); return v.at(h.x + h.w / 2, h.y + h.h / 2); });
  await b.page.mouse.move(p[0], p[1]); await b.step(20); await b.page.mouse.click(p[0], p[1]); await b.step(40); await b.ev('window.nodraw = false; step(3);0');
  await b.page.screenshot({ path: path.join(OUT, 'editor.jpg'), type: 'jpeg', quality: 88 }); if (b.log.length) console.log('editor', b.log.join('\n')); await b.browser.close(); console.log('site/img/editor.jpg');
}
(async () => {
  execFileSync(process.execPath, [path.join(__dirname, '../build.cjs')]); fs.mkdirSync(OUT, { recursive: true });
  if (!process.argv[2] || process.argv[2] === 'editor') await editor();
  await Promise.all(Object.entries(SHOTS).filter(([n]) => !process.argv[2] || n === process.argv[2]).map(async ([n, code]) => {
    const b = await open(); await b.ev(`window.nodraw = window.skipScenes = true; api.newGame(); g.settings.hints = 0; g.gfx.force = 4; if (g.gfx.water) g.gfx.water.force = 4; /* the full picture, also on a computer without a graphics card */ g.flags.noFoes = true; step(20); ${code}; g.world.focus(g.player.x, g.player.y, true); while (g.world.queue.length) g.world.pump(4);0`); await b.step(80);
    await b.ev('ui.cards = []; ui.toasts = []; ui.soundOff = () => false; window.nodraw = false; step(3);0'); await b.page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 88 }); if (b.log.length) console.log(n, b.log.join('\n')); await b.browser.close(); console.log('site/img/' + n + '.jpg');
  }));
})().catch((e) => { console.error(e.message); process.exit(1); });
