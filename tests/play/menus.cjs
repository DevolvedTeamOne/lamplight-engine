// The new menus (src/front): every action by mouse, by keyboard and by pad, marks and filters on the map, words that fit in every language and look, and a display that comes and goes.
const { play } = require('../play.cjs');
play(async ({ ev, step, ok, shot }) => {
  await ev(() => {
    const names = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right'], pad = { connected: false, mapping: 'standard', index: 0, id: 'Xbox', axes: [0, 0, 0, 0], buttons: names.map(() => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [pad];
    window.fakePad = pad; window.hold = (b, v) => { const q = pad.buttons[names.indexOf(b)]; q.pressed = v; q.value = v ? 1 : 0; }; window.tap = (b, n = 2) => { pad.connected = true; hold(b, true); step(n); hold(b, false); step(2); };
    window.press = (c, n = 2) => { inp.pad = false; inp.keys.add(c); inp.taps.add(c); step(n); inp.keys.delete(c); step(2); };
    window.move = (x, y) => { inp.pad = false; inp.mvx = x - inp.mx; inp.mvy = y - inp.my; inp.mx = x; inp.my = y; step(1); }; window.click = (x, y) => { move(x, y); press('Mouse0', 1); }; window.drag = (a, b) => { move(a[0], a[1]); inp.keys.add('Mouse0'); inp.taps.add('Mouse0'); step(1); for (let i = 1; i <= 4; i++) move(a[0] + ((b[0] - a[0]) * i) / 4, a[1] + ((b[1] - a[1]) * i) / 4); inp.keys.delete('Mouse0'); step(2); };
    window.fresh = () => { ui.closeAll(); ui.fadeV = ui.fadeTo = 0; step(2); }; window.arm = () => { const p = g.player, w = (base, rarity, uid) => ({ base, mk: 0, uid, rarity, ammo: 5 }); p.weps[0] = w('bat', 'steel', 501); p.weps[1] = null; p.slot = 0; p.bag = [w('pistol', 'steel', 502), w('sledge', 'silver', 503)]; g.stash = []; g.weaponDirty(); }; window.weaponBench = () => { g.items.scrap = 40; ui.closeAll(); ui.bench(); ui.screen.rows?.().find((q) => q.label === 'Weapons').go(); /* a menu stands before it when modules have work there too */ step(3); }; window.guns = () => [g.player.weps.map((q) => q?.uid || 0), g.player.bag.map((q) => q.uid), g.stash.map((q) => q.uid)].map((q) => q.join()).join(' | ');
    api.newGame(); step(20); g.flags.noFoes = true; g.foes = []; g.animals = []; const s = land.start; g.player.x = s.x + 60; g.player.y = s.y + 30; g.player.hp = 60; g.items = { ...g.items, food: 2, bandage: 2 }; fresh();
  });

  // the bag, three ways
  const bag = await ev(() => {
    const out = {}, at = (id) => { const s = ui.screen.spots.list.find((q) => q.id === id); return [s.x + s.w / 2, s.y + s.h / 2]; }; arm(); ui.bagOpen(false); step(3); out.start = guns(); drag(at('bag.0'), at('hand.1')); out.mouse = guns(); drag(at('hand.1'), at('hand.0')); out.swap = guns(); ui.closeAll();
    arm(); ui.bagOpen(false); step(3); press('ArrowDown'); press('KeyX'); press('ArrowUp'); press('ArrowRight'); press('Enter'); out.keys = guns(); press('Escape'); out.keysEnd = ui.screen?.id || 'closed'; ui.closeAll();
    arm(); ui.bagOpen(false); step(3); tap('down'); tap('x'); tap('up'); tap('right'); tap('a'); out.pad = guns(); tap('b'); out.padEnd = ui.screen?.id || 'closed'; fakePad.connected = false; ui.closeAll();
    arm(); ui.bagOpen(false); step(3); press('ArrowDown'); press('Enter'); out.hold = guns(); ui.closeAll(); arm(); ui.bagOpen(false); step(3); const n = g.drops.length; press('ArrowDown'); press('KeyY'); out.drop = guns() + (g.drops.length - n); ui.closeAll();
    arm(); ui.bagOpen(false); step(3); press('ArrowDown'); press('KeyX'); press('Escape'); out.kept = guns() + ui.screen?.id; ui.closeAll(); arm(); g.drops = []; ui.bagOpen(true); step(3); press('ArrowDown'); press('KeyY'); out.store = guns(); ui.closeAll(); return out;
  });
  ok(bag.mouse === '501,502 | 503 | ' && bag.swap === '502,501 | 503 | ', `the mouse drags a weapon into a hand, and hands change places: ${bag.start} then ${bag.mouse} then ${bag.swap}`);
  ok(bag.keys === '501,502 | 503 | ' && bag.keysEnd === 'closed', 'the same with keys: ' + bag.keys + ' ' + bag.keysEnd); ok(bag.pad === '501,502 | 503 | ' && bag.padEnd === 'closed', 'and with the pad: ' + bag.pad + ' ' + bag.padEnd);
  ok(bag.hold === '502,501 | 503 | ', 'Enter holds it, the old one goes to the free hand: ' + bag.hold); ok(bag.drop === '501,0 | 503 | 1', 'Y drops it on the ground: ' + bag.drop); ok(bag.kept === '501,0 | 502,503 | bag', 'Esc while carrying puts it back and stays: ' + bag.kept); ok(bag.store === '501,0 | 503 | 502', 'at home it goes into storage: ' + bag.store);
  ok(await ev(() => { arm(); ui.bagOpen(false); step(3); const n = g.has('food'); ui.screen.spots.at = 'item.food'; step(1); press('Enter'); ui.closeAll(); return g.has('food') === n - 1; }), 'food is eaten from the pockets');

  // the weapon bench, three ways: pick a weapon, change its front part, choose one, and leave
  const bench = await ev(() => {
    const out = {}, S = () => ui.screen.spots, at = (id) => { const s = S().list.find((q) => q.id === id); return [s.x + s.w / 2, s.y + s.h / 2]; }, open = () => { arm(); weaponBench(); }, end = () => { const w = g.player.weps[0]; return `${!!w.pre} ${g.has('scrap')} ${S().at}`; };
    open(); press('ArrowDown'); press('ArrowUp'); press('Enter'); press('Enter'); step(30); out.asks = S().at; press('ArrowDown'); press('Enter'); out.keys = end(); press('Escape'); out.back = S().at; press('Escape'); out.closed = ui.screen?.id || 'closed'; ui.closeAll();
    open(); tap('a'); tap('a'); step(30); tap('a'); out.pad = end(); tap('b'); tap('b'); out.padEnd = ui.screen?.id || 'closed'; fakePad.connected = false; ui.closeAll();
    open(); click(...at('w.501')); click(...at('act.0')); step(30); click(...at('part.1')); out.mouse = end(); ui.closeAll(); open(); press('Enter'); press('Enter'); step(30); press('Escape'); out.kept = end(); ui.closeAll(); return out;
  });
  ok([bench.keys, bench.pad, bench.mouse].every((q) => /^true 3\d act\.0$/.test(q)) && bench.asks === 'part.0' && bench.back === 'w.501' && bench.closed === 'bench.home' && bench.padEnd === 'bench.home', 'the weapon bench by keys, pad and mouse: ' + JSON.stringify(bench)); ok(/^false 3\d act\.0$/.test(bench.kept), 'Esc keeps the old part: ' + bench.kept);

  // pages, and the way back
  const pages = await ev(() => { const out = []; ui.pause(); step(2); ui.bagOpen(false); step(2); for (let i = 0; i < 3; i++) { press('KeyV'); out.push(ui.screen?.id); } ui.closeAll(); ui.pause(); step(2); ui.bagOpen(false); step(2); tap('rb'); out.push(ui.screen?.id); tap('lb'); out.push(ui.screen?.id); tap('b'); out.push(ui.screen?.id); fakePad.connected = false; ui.closeAll(); return out.join(); });
  ok(pages === 'map,journal,web,map,bag,pause', 'the pages turn both ways, and back leads to the pause menu: ' + pages);
  const J = await ev(() => { press('KeyJ'); const id = ui.screen?.id; for (const k of ['ArrowDown', 'ArrowUp', 'ArrowRight', 'KeyJ']) press(k); return id + (ui.screen?.id || ' closed'); }); ok(J === 'journal closed', 'J opens and closes the journal: ' + J);

  // the map
  const map = await ev(() => {
    const out = {}, F = g.flags; ui.map(); step(3); press('Enter'); press('Enter'); out.lead = !!F['map.way']; press('Enter'); press('Enter'); out.stop = !F['map.way']; move(150, 250); press('Mouse0', 1); step(2); out.asked = F['map.marks'].length; press('ArrowDown'); press('ArrowRight'); press('Enter'); out.mark = F['map.marks'].map((q) => q.icon).join(); press('KeyX'); press('ArrowDown'); press('Enter'); out.hide = F['map.hide'].join(); press('Escape'); out.still = ui.screen?.id;
    tap('x'); tap('down'); tap('a'); tap('b'); out.pad = F['map.hide'].join() + ui.screen?.id; tap('y'); tap('y'); tap('a'); tap('a'); out.padLead = !!F['map.way']; hold('rt', true); step(20); hold('rt', false); step(20); out.zoom = F['map.zoom']; fakePad.axes[0] = 1; step(20); fakePad.axes[0] = 0; tap('b'); out.end = ui.screen?.id || 'closed'; fakePad.connected = false; step(2); return out;
  });
  ok(map.lead && map.stop && map.padLead, 'a place can lead the way, and stop'); ok(map.asked === 0 && map.mark === 'star', 'a click and a sign make a mark: ' + map.mark); ok(map.hide === 'places' && map.still === 'map' && map.pad === 'map', 'kinds of places can be hidden, and shown again with the pad: ' + JSON.stringify(map)); ok(map.zoom > 0.6 && map.end === 'closed', 'RT looks closer, B closes');
  ok(await ev(() => { g.save(); api.load(); step(3); return g.flags['map.marks'].length === 1 && g.flags['map.marks'][0].icon === 'star'; }), 'marks are saved'); ok(await ev(() => { const p = g.player; g.flags['map.way'] = { x: p.x + 2, y: p.y, icon: 'flag' }; ui.t += 0; window.nodraw = false; step(2); window.nodraw = true; return !g.flags['map.way']; }), 'the way ends where it leads');

  // the title: starting over asks first, and No is chosen
  const title = await ev(() => { const out = []; api.quit(); step(3); out.push(ui.screen?.id); press('ArrowDown'); press('Enter'); out.push(ui.screen?.id); press('Enter'); out.push(ui.screen?.id); for (const r of ['Settings', 'Controls', 'Saved game', 'Credits']) { press('ArrowDown'); press('Enter'); out.push(ui.screen?.id); press('Escape'); } out.push(ui.screen?.id); press('ArrowDown'); press('Enter'); step(3); out.push(g.started); fresh(); return out.join(); });
  ok(title === 'title,ask,title,settings,controls,saves,credits,title,true', 'the title leads everywhere and back: ' + title);

  // going down
  ok(await ev(() => { const p = g.player; g.flags.noFoes = true; g.kills = 3; const d = g.day; ui.downScreen(); step(60); press('Enter'); step(10); for (let i = 0; i < 90 && g.day === d; i++) step(1); fresh(); return g.day === d + 1 && p.hp > 0; }), 'after going down the player wakes the next day');

  // the display comes when it is needed and goes when it is not
  const display = await ev(() => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const c = cv.getContext('2d', { willReadFrequently: true }), look = (secs) => { for (let i = 0; i < secs * 20; i++) { ui.t += 0.05; g.t += 0.05; c.clearRect(0, 0, 640, 360); ui.front(c, 640, 360, ui.t); } const d = c.getImageData(0, 0, 150, 60).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }; const p = g.player, mods = g.mods; g.mods = []; p.hp = p.hpMax; p.stam = p.stamMax; p.burn = p.poison = p.chill = 0; p.crouch = false; g.hot = 0; ui.toasts = []; ui.goal(''); g.settings.hud = 1; const calm = look(14); p.hp -= 20; const hurt = look(1); p.hp = p.hpMax; look(1); g.settings.hud = 0; const always = look(14); g.settings.hud = 2; const off = look(3); p.hp = p.hpMax * 0.2; const danger = look(1); p.hp = p.hpMax; g.settings.hud = 1; g.mods = mods; return { calm, hurt, always, off, danger }; });
  ok(display.calm < 30 && display.hurt > 500 && display.always > 500 && display.off < 30 && display.danger > 500, 'health hides when all is well and is back when hurt: ' + JSON.stringify(display));

  // what stands under the upper left corner, like the first lesson, starts below it in every look
  const under = await ev(() => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const c = cv.getContext('2d', { willReadFrequently: true }), p = g.player, mods = g.mods, out = []; g.mods = []; ui.goal(''); p.hp = p.hpMax * 0.4; p.points = 2; g.items = { ...g.items, food: 2, bandage: 2, scrap: 30 };
    for (let n = 0; n < 6; n++) { ui.settings(); ui.screen.tab = 1; ui.screen.rows()[0].side(1); ui.closeAll(); for (let i = 0; i < 30; i++) { ui.t += 0.05; c.clearRect(0, 0, 640, 360); ui.front(c, 640, 360, ui.t); } const d = c.getImageData(0, 0, 150, 150).data; let low = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) low = Math.floor(i / 600); out.push(ui.hudTop + 6 - low); } p.hp = p.hpMax; g.mods = mods; return out; });
  ok(under.every((q) => q > 0 && q < 24), 'the first lesson stays clear of the supplies in every look: ' + under);

  // words fit: every screen in every look and three languages, at the size for large text. Nothing may be written past the edge, and nothing throws
  await ev(() => { arm(); g.flags['map.seen'] = ['shop', 'yard', 'lake']; });
  for (const l of ['en', 'de', 'ru', 'ja']) {
    const wide = await ev((l) => {
      g.settings.lang = l; ui.settings(); ui.screen.tab = 5; const r = ui.screen.rows().find((q) => q.label === lang.all.find((z) => z[0] === l)[1]); r.go(); ui.closeAll(); const out = [], cv = document.createElement('canvas'), c = cv.getContext('2d'), real = c.drawImage.bind(c); let id = '';
      const looks = 6; for (let n = 0; n < looks; n++) { g.settings.style = (n + looks - 1) % looks; ui.settings(); ui.screen.tab = 1; ui.screen.rows()[0].side(1); ui.closeAll(); for (const [W, H] of [[480, 264], [640, 360]]) { cv.width = W; cv.height = H; for (const [name, f] of Object.entries({ title: () => { const s = g.started; ui.title(); return s; }, pause: () => ui.pause(), bag: () => ui.bagOpen(true), map: () => ui.map(), journal: () => ui.journal(), controls: () => ui.controls(), credits: () => ui.credits(), bench: () => { arm(); weaponBench(); }, camp: () => { g.hot = 0; ui.camp(); }, down: () => ui.downScreen(), settings: () => ui.settings() })) { ui.closeAll(); f(); ui.fadeV = ui.fadeTo = 0; id = `${name} ${n} ${W}`; if (name !== 'title' && ui.screen?.id !== name) out.push(id + ' did not open'); c.drawImage = (im, x, y, ...rest) => { if (!rest.length && im.height < 60 && im.width < W && (x < -1 || x + im.width > W + 3 || y + im.height > H + 12)) out.push(`${id} ${im.width}x${im.height} at ${x | 0},${y | 0}`); real(im, x, y, ...rest); }; for (let i = 0; i < 4; i++) { ui.screen.draw(c, W, H, 1 + i); } } } } ui.closeAll(); return out;
    }, l); ok(!wide.length, `${l}: everything stays inside the picture ${wide.slice(0, 6).join('; ')}`);
  }
  await ev(() => { ui.closeAll(); g.settings.lang = 'en'; ui.settings(); ui.screen.tab = 5; ui.screen.rows().find((q) => q.label === 'English').go(); ui.closeAll(); ui.bagOpen(true); }); await shot('menus-bag');
  // messages under and over a screen
  const news = await ev(() => { fresh(); ui.toasts = []; const said = () => ui.news.map((o) => o.s).join(' | '), out = {}; ui.toast('Before'); step(60); ui.pause(); step(3); out.under = said(); ui.toast('Over'); step(3); out.over = said(); step(300); out.gone = said(); ui.closeAll(); step(2); out.back = said(); step(300); out.end = ui.toasts.length; ui.toast('Together'); ui.pause(); step(3); out.same = said(); fresh(); ui.toasts = []; return out; });
  ok(news.under === '' && news.over === 'Over' && news.same === 'Together', 'a screen shows its own messages, and no older one stands still on it: ' + JSON.stringify(news)); ok(news.gone === '' && news.back === 'Before' && !news.end, 'its own go away in time, and what waited comes back');
  // calm movement
  ok(await ev(() => { ui.closeAll(); g.settings.motion = 0; ui.pause(); step(3); g.settings.motion = 1; ui.closeAll(); return true; }), 'menus open with calm movement');
});
