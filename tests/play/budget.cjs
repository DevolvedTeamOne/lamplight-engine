// Has something become slower? Counted, not timed, so a busy computer cannot fail it: how much code each part of the game runs in a frame.
// The limits are in tests/budget.json. `npm run bench -- --work crowd` prints where the work goes, with --against old.html beside another build.
const fs = require('fs'), path = require('path'), { work, grown, many, k } = require('../../tools/bench/work.cjs'), B = require('../budget.json'), ROOT = path.join(__dirname, '../..');
const accept = process.argv.includes('--accept');
(async () => {
  if (fs.existsSync(path.join(ROOT, 'ENGINE_VERSION'))) { console.log('ok   a game has a budget of its own: this one is for the demo town'); return; }
  // a copy, because other tests may build again meanwhile
  const file = path.join(ROOT, 'dist/budget.html'); fs.copyFileSync(path.join(ROOT, 'dist/index.html'), file);
  let bad = 0; const ok = (c, what) => { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) bad++; }, ids = Object.keys(B.scenes), R = await many(ids, (id) => work(file, id, { each: true })); fs.rmSync(file, { force: true });
  /** room to grow before anybody has to think about it */ const cap = (v) => Math.ceil((v * 1.35) / 1e4) * 1e4;
  for (const r of R) {
    const L = B.scenes[r.id], top = (p) => grown(Object.fromEntries(Object.entries(r.funcs).filter(([f]) => !p || f.includes('  ' + p + '/') || f.includes('  ' + p + '.'))), {}, 4).map(([f, v]) => `\n       ${k(v)}  ${f}`).join('');
    ok(!r.held && (r.id !== 'drive' || r.way > 20), `${r.id}: the scene is really played ${JSON.stringify({ held: r.held, way: Math.round(r.way) })}`); // a film or a parked car would cost next to nothing and hide everything
    if (accept) { L.frame = cap(r.steps); L.worst = cap(r.worst); L.draws = Math.ceil(r.draws * 1.15); L.upload = cap(r.upload); L.parts = Object.fromEntries(Object.entries(r.parts).filter(([, v]) => cap(v) > B.others).map(([p, v]) => [p, cap(v)])); continue; }
    ok(r.steps <= L.frame, `${r.id}: a frame takes ${k(r.steps)} thousand steps, and may take ${k(L.frame)}` + (r.steps <= L.frame ? '' : top())); ok(r.worst <= L.worst, `${r.id}: the worst frame takes ${k(r.worst)}, and may take ${k(L.worst)}`);
    ok(r.draws <= L.draws, `${r.id}: ${r.draws.toFixed(0)} draws, at most ${L.draws}`); ok(r.upload <= L.upload, `${r.id}: ${k(r.upload)} thousand bytes go to the graphics card in a frame, at most ${k(L.upload)}`);
    const over = Object.entries(r.parts).filter(([p, v]) => v > (L.parts[p] ?? B.others)); ok(!over.length, `${r.id}: every part keeps to its budget` + over.map(([p, v]) => `\n     ${p} takes ${k(v)} thousand steps a frame, and may take ${k(L.parts[p] ?? B.others)}. Most of it:${top(p)}`).join('')); ok(!r.errs.length, `${r.id}: no module failed ${r.errs}`);
  }
  if (accept) { fs.writeFileSync(path.join(__dirname, '../budget.json'), JSON.stringify(B, null, 1) + '\n'); console.log('tests/budget.json is new. Say in the pull request what the extra work is for.'); return; }
  if (bad) console.log('A million steps are about a millisecond. First look whether the work can be done less often, only near the player, or once. If it is worth its price: node tests/play/budget.cjs --accept, and say why in the pull request.');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.stack); process.exit(1); });
