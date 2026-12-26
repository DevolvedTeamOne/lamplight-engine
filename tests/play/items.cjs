// Clothes, loot, crafting and shops in the running game, through the screens a player uses.
const { play } = require('../play.cjs');
play(async ({ ev, ok, key, shot }) => {
  await ev(() => {
    api.newGame(); step(20); g.flags.noFoes = true; g.foes = []; g.hour = 12; window.S = () => goods.goods.S; window.piece = (o) => { const q = goods.goods.roll(rng, o); goods.goods.take(q); return q; };
    window.go = (x, y) => { g.player.x = x; g.player.y = y; g.world.focus(x, y, true); while (g.world.queue.length) g.world.pump(4); step(20); };
    window.row = (re, k = 'Enter') => { const s = ui.screen, L = s.rows(), n = L.findIndex((r) => re.test(r.label)); if (n < 0) return L.map((r) => r.label).join() || 'no rows'; s.row = n; inp.taps.add(k); step(3); return L[n].off || true; };
  });
  // wearing
  ok(await ev(() => { const a = g.stat('armor'), hat = g.player.look.hat, q = piece({ base: 'hardhat', rarity: 'steel' }); goods.gearScreen(); step(2); const r = row(/Hard hat/); return r === true && g.stat('armor') === a + 4 && g.player.look.hat === 'hardhat' && hat !== 'hardhat' && S().worn.head === q; }), 'a hat goes on, counts and shows');
  ok(await ev(() => { piece({ base: 'leather', rarity: 'gold' }); piece({ base: 'boots', rarity: 'cursed' }); delete piece({ base: 'cap', rarity: 'silver' }).power; step(2); ui.screen.row = 2; return S().bag.length; }) === 3, 'more in the bag'); await shot('items-clothes');
  ok(await ev(() => { ui.screen.row = 0; inp.taps.add('Enter'); step(3); return !S().worn.head && g.player.look.hat !== 'hardhat'; }), 'and off again, back to the old look');
  ok(await ev(() => { const n = g.has('scrap'), k = S().bag.length; row(/cap/i, 'KeyX'); return S().bag.length === k - 1 && g.has('scrap') > n; }), 'the second button takes it apart'); await ev(() => ui.closeAll());
  // the workbench
  await ev(() => { go(HOME_AT.x + 24, HOME_AT.y + 25.9); g.player.a = -Math.PI / 2; step(2); }); await key('KeyE'); ok(await ev(() => ui.screen?.id) === 'bench.home', 'the workbench offers more than weapons'); await shot('items-bench');
  ok(await ev(() => { g.items.battery = 1; g.items.scrap = 40; row(/Make something/); if (ui.screen.id !== 'craft') return ui.screen.id; const h = g.hour, r = row(/Repair kit/); return (r === true && g.has('repairkit') === 1 && g.has('battery') === 0 && g.has('scrap') === 34 && Math.abs(g.hour - h - 0.5) < 0.05) || [r, g.has('repairkit'), g.has('scrap')].join(); }), 'a recipe takes its things and its time'); await shot('items-craft');
  ok(/You need 1 more .*battery/.test(await ev(() => row(/Repair kit/))), 'and says what is missing'); ok(await ev(() => !ui.screen.rows().some((r) => /Padded/.test(r.label))), 'what you have not learned is not listed'); await key('Escape');
  ok(await ev(() => { row(/Alter/); const q = S().bag.find((o) => o.rarity === 'gold'), was = q.traits.map((t) => t.id).join(), n = g.has('scrap'); ui.screen.row = ui.screen.rows().findIndex((r) => r.rarity === 'gold'); inp.taps.add('Enter'); step(3); if (ui.screen.id !== 'tailor.pick') return ui.screen.id; ui.screen.row = 0; inp.taps.add('Enter'); step(3); inp.taps.add('Enter'); step(3); return q.traits.map((t) => t.id).join() !== was && g.has('scrap') === n - 3; }) === true, 'an extra can be swapped'); await ev(() => ui.closeAll()); await ev(() => step(2));
  ok(await ev(() => { ui.bench(); step(2); row(/Weapons/); step(2); const w = ui.screen?.id; ui.closeAll(); return w !== 'bench.home' && !!w; }), 'the weapon bench is still there');
  // a box, once
  await ev(() => { go(HOME_AT.x + 43, HOME_AT.y + 26.1); g.player.a = -Math.PI / 2; step(2); }); await shot('items-chest');
  ok(await ev(() => { inp.taps.add('KeyE'); step(4); return S().opened.garage !== undefined && S().known.includes('splint') && !g.near_.some((r) => /tool chest/.test(r.label)); }), 'a chest opens once and teaches something'); await ev(() => ui.closeAll());
  // the engine's own containers
  ok(await ev(() => { const n = S().bag.length + g.has('cloth'); let t = 0; for (; t < 60 && S().bag.length + g.has('cloth') === n; t++) g.bus.emit('loot', { spot: { k: 'wardrobe', x: g.player.x, y: g.player.y }, items: [] }); return t < 60; }), 'wardrobes hold clothes'); await ev(() => { ui.cards.length = 0; });
  // trading with a person
  await ev(() => { const o = g.people.find((q) => q.pid === 'berta') || {}; go(SHOP_AT.x + 21.2, SHOP_AT.y + 52.1); g.player.a = -Math.PI / 2; step(4); }); ok(await ev(() => g.people.some((q) => q.pid === 'berta')), 'the shopkeeper is in the shop'); await key('KeyE'); ok(await ev(() => ui.screen?.id === 'person' && ui.screen.rows()[0].label) === 'Trade', 'and trades');
  await ev(() => { row(/Trade/); }); ok(await ev(() => ui.screen?.id) === 'shop', 'the shop opens'); await shot('items-shop');
  ok(await ev(() => { g.items.scrap = 60; g.items.food = 0; const st = S().shops.corner, c = st.cash, f = st.stock.food; step(1); const r = row(/^Food/); const paid = 60 - g.has('scrap'); return r === true && g.has('food') === 1 && paid >= 3 && paid <= 8 && st.cash === c + paid && st.stock.food === f - 1; }), 'buying moves things and money');
  ok(await ev(() => { inp.taps.add('KeyV'); step(3); if (ui.screen.tab !== 1) return 'tab'; g.items.fuel = 6; step(1); const n = g.has('scrap'); row(/Fuel/); const one = g.has('scrap') - n, m = g.has('scrap'); row(/Fuel/, 'KeyX'); return (g.has('fuel') === 0 && one > 0 && g.has('scrap') - m < one * 5) || [one, g.has('fuel'), g.has('scrap')].join(); }), 'selling pays, a little less each time'); await shot('items-sell');
  ok(await ev(() => { const a = goods.goods.buyPrice(goods.shopOf('berta'), 'bandage', 100), b = goods.goods.buyPrice(goods.shopOf('berta'), 'bandage', -100); ui.closeAll(); return a < b; }), 'friends pay less');
  ok(await ev(() => { g.hour = 3; goods.trade('corner'); step(1); const shut = !ui.screen; g.hour = 12; return shut; }), 'at night it is closed');
  ok(await ev(() => { const a = friends.people.opinion('berta').n; const s = g.world.props.find((q) => q.k === 'shelf' && Math.hypot(q.x - g.player.x, q.y - g.player.y) < 14); if (!s) return 'no shelf'; g.bus.emit('loot', { spot: s, items: [['food', 1]] }); return friends.people.opinion('berta').n < a - 20; }) === true, 'helping yourself is noticed');
  // the other shop, saving, a new game
  await ev(() => { go(SHOP_AT.x + 38, SHOP_AT.y + 40.6); }); ok(await ev(() => g.near_.some((r) => /Trade at/.test(r.label)) || g.near_.map((r) => r.label).join()) === true, 'a counter works without a person');
  const before = await ev(() => { goods.goods.S.bag.length = 0; const q = piece({ base: 'vest', rarity: 'silver' }); goods.goods.wear(q); goods.changed(); g.save(); step(2); return JSON.stringify([S(), g.stat('armor'), g.player.look.top]); }); ok(await ev(() => { api.load(); step(20); return JSON.stringify([S(), g.stat('armor'), g.player.look.top]); }) === before, 'loading brings everything back');
  ok(await ev(() => { goods.goods.strip('body'); goods.changed(); return g.player.look.topKind; }) !== 'vest', 'and the old look is still underneath');
  ok(await ev(() => { api.newGame(); step(20); return !S().bag.length && !S().known.length && !Object.keys(S().shops).length && g.player.look.topKind !== 'vest'; }), 'a new game starts over');
});
