// Factions in the running game: their people at their places, tolls, jobs, a fight, taking a place and keeping it.
const { play } = require('../play.cjs');
play(async ({ ev, ok, key, shot }) => {
  await ev(() => {
    api.newGame(); step(20); g.flags.noFoes = true; g.foes = []; g.animals = []; g.flags.freezeClock = true; g.hour = 12; window.F = gangs.world; window.S = () => F.S; window.fac = (id) => S().factions[id];
    window.go = (x, y) => { g.player.x = x; g.player.y = y; g.world.focus(x, y, true); while (g.world.queue.length) g.world.pump(4); step(30); }; window.at = (k) => F.sites.get(k); window.men = (k) => { const h = S().held[k]; return h ? g.people.filter((o) => o.pid.startsWith(`f:${k}:${h.ep}:`)) : []; };
    window.row = (re) => { const s = ui.screen, L = s.rows(), n = L.findIndex((r) => re.test(r.label)); if (n < 0) return L.map((r) => r.label).join() || 'no rows'; s.row = n; inp.taps.add('Enter'); step(3); return L[n].off || true; };
    window.beside = (o) => { const e = g.world.slide(o.x + 1.2, o.y + 0.4, 0.3); g.player.x = e.x; g.player.y = e.y; g.player.a = Math.atan2(o.y - e.y, o.x - e.x); step(4); }; window.still = () => { for (const k in S().factions) F.R.ch = () => false; };
    F.run(g.day * 24 + 12, g.player); still(); window.rnd = Math.random; S().feuds = {}; // some days two of them are fighting already, and the job below would lead to the wrong ones
    for (const id of F.alive()) for (const k of F.places(id)) if (k !== fac(id).seat) F.lose(k, 'left'); // now and then one has already grown. The job below has to lead to a leader
  });
  ok(await ev(() => F.alive().join()) === 'lamps,dogs,green', 'three factions have moved in');
  // a toll
  await ev(() => { const s = at(fac('lamps').seat); window.L = s; go(s.x + 26, s.y); }); ok(await ev(() => men(L.id).length === S().held[L.id].men && men(L.id).some((o) => o.boss && o.name === 'Imke') && men(L.id).every((o) => !g.isFoe(o))), 'their people stand at their place, and are not enemies'); await ev(() => go(L.x + 7, L.y + 5)); await shot('factions-place');
  ok(await ev(() => { const o = men(L.id).find((q) => q.m === 'idle'); beside(o); step(20); return fac('lamps').met && men(L.id).some((q) => /light costs/i.test(q.say?.text || '')); }), 'they ask for money');
  ok(await ev(() => { g.items.scrap = 60; const o = men(L.id).find((q) => q.m === 'idle'); beside(o); const e = g.near_.find((r) => r.label === 'Talk'); if (!e) return g.near_.map((r) => r.label).join() || 'nothing near'; e.go(); step(2); return ui.screen?.id; }) === 'faction', 'you can talk to them'); await shot('factions-talk');
  ok(await ev(() => { const r = row(/Pay the toll/); return r === true && F.stance('lamps') === 'open' && g.has('scrap') === 54 && !ui.screen; }), 'and pay');
  // a job
  ok(await ev(() => { F.startFeud('lamps', 'dogs'); gangs.talk('lamps'); step(2); const r = row(/^Empty/); ui.closeAll(); return r === true && S().job?.from === 'dogs' && gangs.mapPins().some((p) => p.icon === 'star'); }), 'they give you something to do, and it is on the map');
  // clearing a place
  await ev(() => { const s = at(S().job.at); window.D = s; g.player.hpMax = g.player.hp = 99999; go(s.x + 30, s.y); }); ok(await ev(() => men(D.id).length > 2 && men(D.id).every((o) => g.isFoe(o))), 'raiders are enemies on sight');
  const cleared = await ev(() => { const was = fac('lamps').like, money = g.has('scrap'); for (const o of [...men(D.id)]) g.hitPerson(o, 9999, { kind: 'gun', from: g.player }); step(40); return [!S().held[D.id], fac('dogs').st, !S().job, fac('lamps').like - was > 20, g.has('scrap') > money].join(); }); ok(cleared === 'true,broken,true,true,true', 'the place is empty, their leader is dead, the job is paid ' + cleared);
  // the player's own flag
  ok(await ev(() => { go(D.x + 1, D.y + 0.8); step(10); g.hot = 0; const e = g.near_.find((r) => /Raise your flag/.test(r.label)); if (!e) return g.near_.map((r) => r.label).join() || 'nothing'; e.go(); step(5); return S().held[D.id]?.by; }) === 'player', 'your flag goes up'); await shot('factions-flag');
  ok(await ev(() => { g.items.scrap = 60; const e = g.near_.find((r) => r.label === D.name); e.go(); step(2); row(/Hire/); row(/Hire/); ui.closeAll(); step(40); return men(D.id).length === 2 && men(D.id).every((o) => o.side === 'player') && g.has('scrap') === 30; }), 'guards can be hired');
  ok(await ev(() => { const k = Object.keys(D.gives)[0], n = g.has(k); F.on('day', { get: D.gives }); return g.has(k) > n; }), 'it brings something in');
  // somebody comes for it
  ok(await ev(() => { F.anger('green', 80, 0); const r = F.raid('green', 'player'); r.h = S().hour; r.n = 3; r.live = true; step(30); const A = g.people.filter((o) => o.pid.startsWith('f:raid:')); window.A = A; return A.length === 3 && A.every((o) => g.isFoe(o)); }), 'enemies attack it while you watch'); await ev(() => step(90)); await shot('factions-raid');
  const back = await ev(() => { for (const o of A) if (!o.dead) g.hitPerson(o, 9999, { kind: 'gun', from: g.player }); step(240); return S().held[D.id]?.by === 'player' && !S().raids.length && S().news.some((n) => /held/.test(n.text)) || JSON.stringify([S().held[D.id], S().raids, S().news.slice(-3), A.map((o) => [o.dead, o.m, o.yield])]); }); ok(back === true, 'and are beaten back ' + back);
  // two of them fight each other
  const war = await ev(() => { const s = at(fac('green').seat); window.G2 = s; go(s.x + 40, s.y); step(10); const ep = S().held[s.id].ep; F.startFeud('lamps', 'green'); const r = { by: 'lamps', at: s.id, h: S().hour, n: 5, live: true }; S().raids.push(r); step(30); const n = g.people.filter((o) => o.pid.startsWith('f:raid:')).length; let hurt = 0; for (let i = 0; i < 40 && !hurt; i++) { step(30); hurt = g.people.filter((o) => (o.faction === 'green' || o.faction === 'lamps') && (o.hp < o.hpMax || o.dead)).length; } for (const o of men(s.id)) g.hitPerson(o, 9999, { kind: 'person', from: g.people.find((q) => q.faction === 'lamps') }); step(260); const h = S().held[s.id]; return [n, hurt > 0, h?.by, h?.ep !== ep, men(s.id).length > 0 && men(s.id).every((o) => o.faction === 'lamps' && o.camp?.side === 'f:lamps'), S().raids.length].join(); }); ok(war === '5,true,lamps,true,true,0', 'factions fight each other, and the winners stay ' + war);
  // the screens
  await ev(() => { gangs.list(); step(2); }); await shot('factions-list'); await ev(() => { inp.taps.add('KeyV'); step(3); }); ok(await ev(() => ui.screen.rows().length > 3 && ui.screen.tab === 1), 'there is news'); await shot('factions-news'); await key('Escape');
  // saving
  const before = await ev(() => { g.save(); step(2); return JSON.stringify(S()); }); ok(await ev(() => { api.load(); const s = JSON.stringify(S()); step(40); return s; }) === before, 'loading brings everything back'); ok(await ev(() => { go(D.x + 6, D.y); step(20); return men(D.id).length === 2; }), 'with the guards at their post');
  ok(await ev(() => { api.newGame(); step(30); return !F.places('player').length && fac('dogs').st === 'alive' && !fac('dogs').met; }), 'a new game starts over');
});
