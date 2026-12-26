// modules/motion in the running game: it is only a picture. The same fight with it and without it ends the same, hands stay on their weapon, and old saves load.
const { play } = require('../play.cjs');
process.env.SEED ||= '5';
play(async ({ ev, ok, shot, page }) => {
  /** the same fight on a fresh page with the same luck. Bodies are posed under nodraw too, only the graphics card rests */
  const fight = async (lively) => {
    await page.reload(); await page.waitForFunction('window.ready || window.err', null, { timeout: 90000 });
    return ev((lively) => {
      document.getElementById('s')?.remove(); window.skipScenes = window.noDrama = window.nodraw = true; api.newGame(); Object.assign(g.settings, { lively, feel: 1 }); g.flags.noHorde = true; g.wantsAim = () => 0; const p = g.player, log = []; for (const k of ['hit', 'playerHurt', 'personHurt', 'kill', 'swing']) g.bus.on(k, (e) => log.push([k, +g.t.toFixed(4), e?.dmg && +e.dmg.toFixed(4)]));
      p.weps = [makeWeapon(rng, { base: 'bat' }), null]; g.weaponDirty(); for (let i = 0; i < 3; i++) g.spawnFoe(p.x + 2.5 + i, p.y + (i - 1) * .8, { rank: 'common', affix: [], hp: 400 }); for (let i = 0; i < 100; i++) { inp.keys[i % 40 < 14 ? 'add' : 'delete']('KeyD'); inp.keys[i % 25 < 3 ? 'add' : 'delete']('Mouse0'); step(1); } inp.keys.clear();
      return JSON.stringify({ log, p: [p.x, p.y, p.a, p.vx, p.hp, p.stam], people: g.people.map((o) => [o.pid, o.x, o.y, o.a, o.hp, o.mode]), foes: g.foes.map((d) => [d.x, d.y, d.a, d.hp, d.st]) }); }, lively); };
  const a = await fight(0), c = await fight(0), b = await fight(2); ok(a === c, 'the fight can be repeated'); ok(JSON.parse(a).log.length > 3, 'and something happens in it: ' + JSON.parse(a).log.length); ok(a === b, 'places, health and blows are the same with it');
  // the setting
  ok(await ev(() => { g.settings.lively = 2; step(3); return !!motion_seen(g.player); function motion_seen(o) { return g.motion.seen(o)?.t >= 0; } }), 'the player comes past the module');
  ok(await ev(() => { const o = g.people[0] || g.player, before = g.motion.seen(o)?.t; g.settings.lively = 0; step(3); const same = g.motion.seen(o)?.t === before; g.settings.lively = 2; return same; }), 'off, nobody does');
  // what is on their mind, from events other modules can send
  ok(await ev(() => { const p = g.player, o = g.spawnPerson({ pid: 'motion.test', look: p.look, x: p.x + 1.5, y: p.y, a: 0, calm: true, immortal: true }); g.flags.noFoes = 1; g.foes = []; step(2); g.bus.emit('mood', { pid: 'motion.test', k: 'fear', secs: 2 }); g.bus.emit('gesture', { pid: 'player', k: 'wave', secs: 2 }); g.bus.emit('stumble', { pid: 'nobody.there' }); step(10); const m = g.motion.seen(o); return m && m.mood === 'fear' && m.face.v > .5; }), 'a mood can be sent'); await shot('motion-mood');
  ok(await ev(() => { step(200); return g.motion.seen(g.person('motion.test')).mood === null; }), 'and passes');
  // saves: nothing of this is in them, and one from before the module loads
  ok(await ev(() => { const S = g.serialize(), P = JSON.stringify([S.player, S.people]); return !/"(sway|over|trip|coat|moodT)":/.test(P); }), 'nothing of it is saved with the people');
  ok(await ev(async () => { g.save(); await new Promise((r) => setTimeout(r, 30)); const x = g.player.x; g.player.x += 3; api.load(); step(5); return Math.abs(g.player.x - x) < .6 && !!g.motion.seen(g.player); }), 'a save loads and the bodies go on');
  ok(await ev(() => { const S = JSON.parse(JSON.stringify(g.settings)); delete S.lively; const old = g.settings; g.settings = S; step(5); g.settings = old; return !Object.keys(g.errs).length; }), 'settings from before it work');
});
