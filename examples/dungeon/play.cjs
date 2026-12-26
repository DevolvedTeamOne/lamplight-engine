// The sample "The Bell Below" (examples/dungeon) from the first step to both endings, on the map that the editor saved.
process.env.PAGE = 'dist/dungeon.html';
const { play } = require('../../tests/play.cjs');
play(async ({ ev, ok, shot }) => {
  await ev(() => {
    window.quiet = () => { for (let i = 0; i < 60 && g.cut; i++) { inp.taps.add('Enter'); step(20); } };
    window.put = (x, y, lv = g.world.level) => { if (lv !== g.world.level) g.goLevel(lv, x, y); g.player.x = x; g.player.y = y; g.world.focus(x, y, true); while (g.world.queue.length) g.world.pump(4); step(3); };
    window.spot = (name) => map.doc.spots.find((q) => q.tag === name); window.to = (name, dy = 1.4) => { const s = spot(name); put(s.x, s.y + dy, s.lv || 0); };
    window.use = () => { inp.taps.add('KeyE'); step(3); };
    window.talk = (...picks) => { use(); for (let i = 0; i < 80 && ui.screen?.id === 'talk'; i++) { const c = tale.now.current(); inp.taps.add(c.choices.length ? 'Digit' + (picks.shift() || c.choices.length) : 'Enter'); step(4); } };
    /** the dead of this floor laid to rest, all but the two with a title */ window.still = () => { for (const d of g.foes) if (!d.dead && !/^The /.test(d.name)) g.hurt(d, 99999, { kind: 'skill' }); step(5); };
    window.gates = () => g.world.findProp('portcullis', spot('gate.crypt').x, spot('gate.crypt').y, 2); window.living = () => g.foes.filter((d) => !d.dead).length; window.named = (n) => g.foes.find((d) => d.name === n && !d.dead);
    window.skipScenes = false; window.KEY = 'retro-engine-dungeon.save';
    api.newGame(); step(5);
  });
  ok(await ev(() => { const began = !!g.cut; quiet(); return began && !g.cut && ui.goalS === 'Go down into the crypt'; }), 'the opening plays, and then there is something to do');
  ok(await ev(() => { to('maud'); talk(1, 1, 1, 4); return !ui.screen && tale.now.get('told') === 1 && g.has('bandage') >= 5; }), 'the sexton answers, and gives bandages');
  ok(await ev(() => { to('cart'); use(); const id = ui.screen?.id; ui.close(); step(2); return id; }) === 'shop', 'the cart sells things');

  // the crypt
  const crypt = await ev(() => { to('gate.crypt', 3.6); put(g.player.x, g.player.y); step(20); return { goal: ui.goalS, n: living(), bars: !!gates(), open: g.world.free ? 1 : 0 }; }); ok(crypt.goal === 'Find the key to the iron gate' && crypt.n >= 6 && crypt.bars, 'the crypt has its dead and a shut gate: ' + JSON.stringify(crypt));
  const saved = await ev(() => { const d = g.foes.find((q) => !q.dead), n = living(); g.hurt(d, 99999, { kind: 'skill' }); step(5); const left = living(); g.save(); step(2); api.load(); step(20); return { n, left, after: living() }; }); ok(saved.left === saved.n - 1 && saved.after === saved.left, 'whoever is left is still there after a load, and nobody else: ' + JSON.stringify(saved));
  ok(await ev(() => { still(); to('gate.crypt', 1.5); use(); const shut = !!gates(); to('chest.crypt', 1); use(); step(40); const key = g.has('ironkey') === 1 && ui.goalS === 'Open the iron gate'; to('gate.crypt', 1.5); use(); step(40); return shut && key && !gates() && g.has('ironkey') === 0 && ui.goalS === 'Pull both levers in the cells'; }), 'the key opens the gate, and nothing else does');

  // the cells
  ok(await ev(() => { to('down.cells', -3); put(g.player.x, g.player.y, -2); still(); to('aldous'); talk(1, 1, 2); return g.has('bonekey') === 1 && tale.now.get('names') === 1; }), 'the ghost tells about the names, and gives the bone key');
  const levers = await ev(() => { const L = map.doc.props.filter((q) => q.k === 'lever'); for (const q of L) { put(q.x, q.y + 1, -2); still(); use(); step(30); } return { n: L.length, open: g.flags['dungeon.cells'], goal: ui.goalS }; }); ok(levers.n === 2 && levers.open && levers.goal === 'Get past the warden and go down', 'two levers open the second gate: ' + JSON.stringify(levers));
  ok(await ev(() => { const w = map.doc.spots.find((q) => q.data?.name === 'The Warden'); put(w.x, w.y + 5, -2); step(10); const d = named('The Warden'), there = d && ui.boss; if (d) g.hurt(d, 99999, { kind: 'skill' }); still(); to('chest.cells', 1); use(); step(20); return !!there; }), 'the warden stands behind it, with his name on the screen');

  // a brazier, a fall, and waking up again
  const fall = await ev(() => {
    const b = map.doc.props.find((q) => q.k === 'brazier' && q.lv === -3); put(b.x, b.y + 1.2, -3); still(); step(400); use(); const rest = ui.screen?.id; ui.close(); step(5); const dead = tale.now.get('told'); g.player.inv = 0; g.hurtPlayer(99999, null, 'hit'); let i = 0; for (; i < 60 && (g.player.down || g.player.hp <= 0 || ui.screen); i++) { inp.taps.add('Enter'); step(20); }
    return { rest, dead, near: Math.hypot(g.player.x - b.x, g.player.y - b.y) < 4, lv: g.world.level, falls: g.flags['dungeon.falls'], hp: g.player.hp > 0, hour: g.hour };
  }); ok(fall.rest === 'brazier' && fall.near && fall.lv === -3 && fall.falls === 1 && fall.hp && fall.hour === 23, 'whoever falls wakes up at the last fire: ' + JSON.stringify(fall));

  // the keeper
  const boss = await ev(() => { to('keeper', 6); for (let i = 0; i < 20 && !g.cut; i++) step(20); const reel = !!g.cut; quiet(); step(10); const d = named('The Bell Keeper'); if (!d) return null; g.player.hpMax = g.player.hp = 1e6; const before = living(); d.hp = d.hpMax * 0.6; step(5); const one = living(); d.hp = d.hpMax * 0.3; step(5); const two = living(); g.save(); return { reel, before, one, two, bar: !!ui.boss }; }); ok(boss?.reel && boss.one >= boss.before + 3 && boss.two >= boss.one + 3 && boss.bar, 'the keeper calls the brothers twice: ' + JSON.stringify(boss)); await shot('dungeon-keeper');
  ok(await ev(() => { const d = named('The Bell Keeper'); g.hurt(d, 99999, { kind: 'skill' }); step(120); return living() === 0 && ui.goalS === 'Go to the bell'; }), 'when he falls, they all do');
  await ev(() => { g.save(); step(2); window.kept = localStorage.getItem(KEY); });
  for (const [pick, which] of [[1, 'broken'], [2, 'rung']]) {
    const e = await ev((pick) => {
      if (pick === 2) { api.take(kept); step(20); } to('bell', 2.6); step(60); talk(pick); for (let i = 0; i < 20 && !g.cut; i++) step(20); const reel = !!g.cut; quiet(); step(30);
      const out = { reel, end: g.flags['dungeon.end'], card: ui.screen?.id, lv: g.world.level, hour: g.hour | 0, out: tale.now.state('bell').out }; inp.taps.add('Enter'); step(5); return { ...out, shut: !ui.screen };
    }, pick); ok(e.reel && e.end === which && e.out === which && e.card === 'finale' && e.lv === 0 && e.hour === 6 && e.shut, `the ending "${which}": ` + JSON.stringify(e));
  }
  ok(await ev(() => { to('maud'); talk(); const t = tale.now.get('told'); return !ui.screen && t === 1; }), 'and the sexton has the last word');
});
