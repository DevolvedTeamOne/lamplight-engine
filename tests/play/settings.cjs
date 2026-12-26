// The settings, by keyboard and by a simulated pad: buttons that move, aim and sprint by one press, large text, languages, captions, and settings saved by an older version.
const { play } = require('../play.cjs');
play(async ({ ev, step, ok, shot, page }) => {
  await ev(() => { api.newGame(); step(20); g.flags.noFoes = true; g.foes = []; window.press = (c, n = 3) => { inp.pad = false; inp.keys.add(c); inp.taps.add(c); step(n); inp.keys.delete(c); step(2); }; window.tab = (n) => { ui.closeAll(); ui.pause(); step(1); ui.settings(); ui.screen.tab = n; step(2); }; window.row = (name) => { const r = ui.screen.rows(), i = r.findIndex((q) => q.label === name); if (i < 0) throw new Error('no row ' + name + ' in ' + r.map((q) => q.label)); return r[i]; }; });
  const down = (type, code) => page.evaluate(([t, c]) => { dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true, cancelable: true })); step(2); }, [type, code]);

  // every row of every page can be drawn and turned all the way round
  const pages = await ev(() => { const out = []; for (let t = 0; t < 6; t++) { tab(t); const rows = ui.screen.rows().length; out.push(rows); for (let i = 0; i < rows; i++) { ui.screen.row = i; step(1); const r = ui.screen.rows()[i]; if (r?.side) for (let k = 0; k < 8; k++) { r.side(1); step(1); } } } return out; }); ok(pages.length === 6 && pages.every((n) => n > 2), 'six pages with rows that can be turned: ' + pages);
  await ev(() => { g.settings.lang = 'en'; api.settings(); }); await page.reload(); await page.waitForFunction('window.ready'); await ev(() => { window.nodraw = window.skipScenes = true; document.getElementById('s')?.remove(); });
  const kept = await ev(() => { const s = g.settings; return typeof s.master === 'number' && lang.id === 'en'; }); ok(kept, 'settings are there after loading the page again');

  // an older version saved only these. A key bound twice is nonsense
  await ev(async () => { const name = Object.keys(localStorage).find((q) => q.endsWith('.settings')) || 'retro-engine-demo.settings', dbs = await indexedDB.databases(), was = (v) => { localStorage.setItem(name, v); return Promise.all(dbs.map((d) => new Promise((done) => { const q = indexedDB.open(d.name); q.onsuccess = () => { const t = q.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, name); t.oncomplete = done; }; }))); }; await was(JSON.stringify({ master: 0.5, music: 1, sfx: 1, bass: 1, shake: 1, zoom: 1, rumble: 0, permadeath: 0, fx: 1, keys: { KeyE: 'KeyO', KeyQ: 'KeyO' } })); }); await page.reload(); await page.waitForFunction('window.ready');
  await ev(() => { window.nodraw = window.skipScenes = true; document.getElementById('s')?.remove(); api.newGame(); step(20); g.flags.noFoes = true; g.foes = []; window.tab = (n) => { ui.closeAll(); ui.pause(); step(1); ui.settings(); ui.screen.tab = n; step(2); }; window.row = (name) => ui.screen.rows().find((q) => q.label === name); });
  ok(await ev(() => g.settings.master === 0.5 && g.settings.zoom === 1 && g.settings.subs === 1 && g.settings.text === 0 && !Object.keys(inp.binds.keys).length), 'settings of an older game load, and the new ones have their start value');

  // two modules that want the same key would undo every move of a key
  const twice = await ev(() => { inp.pad = false; tab(2); row('Keyboard and mouse').go(); step(2); const seen = {}, bad = []; for (const q of ui.screen.rows()) { const k = q.right; if (!k) continue; if (seen[k]) bad.push(`${k}: ${seen[k]} and ${q.label}`); seen[k] = q.label; } ui.closeAll(); step(2); return [Object.keys(seen).length, bad.join('; ')]; });
  ok(twice[0] > 20 && !twice[1], `every action has a key of its own: ${twice[0]} keys. ${twice[1]}`);

  // moving a key with the real screen and real key events
  await ev(() => { tab(2); row('Keyboard and mouse').go(); step(2); row('Use, open, take').go(); step(2); }); await down('keydown', 'KeyO'); await down('keyup', 'KeyO');
  ok(await ev(() => inp.binds.keyFor('KeyE') === 'KeyO' && g.settings.keys.KeyE === 'KeyO'), 'a pressed key becomes the new one and is saved'); await ev(() => { ui.closeAll(); step(3); });
  const used = async (code) => { await ev(() => { window.got = 0; step(2); }); await page.evaluate((c) => { dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, cancelable: true })); const was = inp.a('use'); step(1); window.got = inp.a('use') || was; dispatchEvent(new KeyboardEvent('keyup', { code: c, key: c })); step(2); }, code); return ev(() => window.got); };
  ok(await used('KeyO') && !(await used('KeyE')), 'the new key uses things, the old one does not any more');
  await ev(() => { tab(2); row('Keyboard and mouse').go(); step(2); row('Use, open, take').go(); step(2); }); await down('keydown', 'KeyQ'); await down('keyup', 'KeyQ'); ok(await ev(() => inp.binds.keyFor('KeyE') === 'KeyQ' && inp.binds.keyFor('KeyQ') === 'KeyO'), 'a key that was taken changes places');
  await ev(() => { row('Shove').go(); step(2); }); await down('keydown', 'Escape'); await down('keyup', 'Escape'); ok(await ev(() => inp.binds.keyFor('KeyQ') === 'KeyO' && ui.screen?.id !== undefined), 'Esc keeps the old key');
  await ev(() => { tab(2); row('Put all buttons back').go(); step(2); ui.closeAll(); step(2); }); ok(await used('KeyE'), 'and all of them can be put back');

  // the pad: a button that moves, sprint and aim by one press, sticks changed over
  const pad = await ev(() => {
    const names = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right'], P = { connected: true, mapping: 'standard', index: 0, id: 'DualSense Wireless Controller (Vendor: 054c)', axes: [0, 0, 0, 0], buttons: names.map(() => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [P]; const out = {};
    window.hold = (b, v) => { const q = P.buttons[names.indexOf(b)]; q.pressed = v; q.value = v ? 1 : 0; }; window.tap = (b, n = 3) => { hold(b, true); step(n); hold(b, false); step(4); }; window.P = P;
    tap('up'); out.family = inp.family; tab(2); row('Controller').go(); step(3); row('Shove, reload').go(); step(3); tap('y'); out.moved = inp.binds.padFor('x') + inp.binds.padFor('y'); ui.closeAll(); step(3);
    hold('y', true); step(1); out.shove = inp.a('shove'); hold('y', false); step(3);
    g.settings.holdAim = 0; g.settings.holdRun = 0; api.settings(); inp.holdAim = false; inp.holdRun = false; tap('lt'); step(5); out.aim = inp.a('ready'); tap('lt'); step(5); out.aimOff = inp.a('ready');
    inp.swapSticks = true; const x = g.player.x, y = g.player.y; P.axes[3] = 1; step(40); P.axes[3] = 0; out.right = Math.hypot(g.player.x - x, g.player.y - y); inp.swapSticks = false; step(5);
    inp.swapOk = true; ui.pause(); step(3); tap('a'); out.no = !ui.screen; inp.swapOk = false; ui.closeAll(); inp.binds.set({}, {}); g.settings.buttons = {}; inp.holdAim = inp.holdRun = true; g.settings.holdAim = g.settings.holdRun = 1; api.settings(); return out;
  });
  ok(pad.family === 'sony', 'a PlayStation pad is known by its name: ' + pad.family); ok(pad.moved === 'yx', 'two buttons change places: ' + pad.moved); ok(pad.shove, 'and do the other job'); ok(pad.aim && !pad.aimOff, 'aim starts and stops with one press each'); ok(pad.right > 1, 'the right stick can walk'); ok(pad.no, 'yes and no can be the other way round');

  // large text, and a language with letters of its own
  await ev(() => { navigator.getGamepads = () => []; inp.pad = false; ui.closeAll(); tab(1); row('Text size').side(1); step(3); }); ok(await ev(() => gfx.UW < gfx.W && gfx.UW >= 480), 'large text makes the interface bigger: ' + (await ev(() => gfx.UW + 'x' + gfx.UH))); await ev(() => { ui.closeAll(); step(3); }); await shot('settings-large'); await ev(() => { g.settings.text = 0; gfx.uiWant = 1; });
  let cardWas = ''; const cardNow = () => ev(() => { window.nodraw = false; ui.cards = ui.cards.length ? ui.cards : [{ c: { id: 'coldsnap', kind: 'skill', rarity: 'common' }, t: 0 }]; ui.cards[0].t = 1; step(1); window.nodraw = true; return ui.cards[0].cv?.toDataURL(); });
  const said = []; for (const id of await ev(() => lang.all.map((l) => l[0]))) { await ev((id) => { g.settings.lang = id; tab(5); row(lang.all.find((l) => l[0] === id)[1]).go(); lang.missing.clear(); ui.closeAll(); }, id); await page.waitForTimeout(150); if (id === 'de') cardWas = await cardNow(); else if (id === 'ja') ok(cardWas !== await cardNow(), 'a card on the screen changes its language too'); const miss = await ev(() => { window.nodraw = false; for (const k of ['pause', 'settings', 'bagOpen', 'map', 'camp', 'bench', 'skills']) { ui.closeAll(); ui[k](); step(2); } ui.closeAll(); step(2); window.nodraw = true; return [...lang.missing]; }); said.push(id + ' ' + miss.length); if (miss.length > 3) console.log('     without words in ' + id + ': ' + miss.join(' / ')); if (id === 'ja') await shot('settings-ja'); }
  ok(said.length >= 1 && said.every((s) => +s.split(' ')[1] < 12), 'the main screens are translated: ' + said.join(', ')); await ev(() => { g.settings.lang = 'en'; tab(5); row('English').go(); ui.closeAll(); step(2); });

  // sound as text, colours, flashes
  ok(await ev(() => { g.settings.sounds = 2; mix.onPlay('glass', { x: g.player.x + 5, y: g.player.y }); step(2); return true; }), 'captions run'); const seen = () => ev(() => { window.nodraw = false; step(1, 0); const c = document.createElement('canvas'); c.width = 64; c.height = 36; const q = c.getContext('2d'); q.drawImage(document.querySelector('canvas'), 0, 0, 64, 36); window.nodraw = true; const d = q.getImageData(0, 0, 64, 36).data; let r = 0; for (let i = 0; i < d.length; i += 4) r += d[i] - d[i + 1]; return r / 2304; });
  const plain = await seen(); await ev(() => { tab(1); row('Colors').side(1); row('Colors').side(1); row('Highlight').side(1); ui.closeAll(); step(3); }); const green = await seen(); await shot('settings-green'); ok(await ev(() => g.settings.sight === 2 && g.settings.mark === 1) && Math.abs(plain - green) > 0.5, `the colour help reaches the picture: ${plain.toFixed(1)} and ${green.toFixed(1)}`);
  await ev(() => { ui.closeAll(); g.save(); }); ok(await ev(() => api.load()), 'a save opens with all of that on');
});
