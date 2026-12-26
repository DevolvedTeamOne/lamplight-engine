// The playtest bot: it plays without trouble, the same way twice, and it notices faults that are planted for it.
const { playOne, HARD } = require('../../tools/playtest.cjs'); const file = undefined; let bad = 0; const ok = (c, what) => { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) bad++; }, kinds = (r) => Object.keys(r.problems);
(async () => {
  const faults = `
    const by = (id) => g.mods.find((m) => m.id === id), street = by('street'), was = street.update; let n = 0;
    street.update = function (g, dt) { was.call(this, g, dt); n++; if (n === 200) g.items.scrap = NaN; if (n === 260) throw new Error('planted'); if (n === 320) g.player.hp = NaN; if (n > 380 && n < 384) { n = 400; g.ui.open({ id: 'trap', draw(c, W) { c.fillText('You have undefined coins', 10, 20); }, update() {} }); } };
    const save = street.save; street.save = () => ({ v: Math.random() }); street.load = () => {};`;
  const [a, b, c] = await Promise.all([playOne({ seed: 5, frames: 2400, file }), playOne({ seed: 5, frames: 2400, file }), playOne({ seed: 6, frames: 4200, file, setup: faults, reload: 45, stay: 90 })]);
  const hard = Object.values(a.problems).filter((q) => HARD.has(q.kind)); ok(a.frames === 2400 && !hard.length, 'the demo has nothing that must be fixed ' + JSON.stringify(hard)); ok(a.travelled > 40 && a.pressed > 40 && a.texts > 20, `it moves and presses things: ${Math.round(a.travelled)} m, ${a.pressed} keys`);
  ok(a.pressed === b.pressed && Math.abs(a.travelled - b.travelled) < 0.01, `the same seed plays the same game: ${a.travelled.toFixed(2)} and ${b.travelled.toFixed(2)}`);
  for (const [what, re] of [['a module that fails', /^crash: module street/], ['a broken item count', /^broken number: item scrap/], ['a broken player', /^broken number: the player/], ['a screen without a way out', /^no way out: the screen trap/], ['broken text', /^text: .*undefined coins/], ['a value that loading changes', /^save: mods.street.v/]]) ok(kinds(c).some((k) => re.test(k)), 'it finds ' + what); if (bad) console.log(kinds(c).join('\n')); process.exit(bad ? 1 : 0);
})();
