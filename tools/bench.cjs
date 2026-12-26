// How the engine holds up when a game gets big: crowds, lights, weather, a huge map, long play, old saves.
//   npm run bench                              build, run every scene, print the table, write dist/bench.json and dist/bench.html
//   npm run bench -- crowd drive               only these scenes
//   npm run bench -- --compare before.json     the same, beside an earlier result
//   npm run bench -- --file old.html           measure another build, for example one of last month
//   npm run bench -- --profile crowd           which functions the time goes to
//   npm run bench -- --work crowd fire         counts instead of times: exact on any computer, by module. With --against old.html two builds side by side
// This measures the processor's part only: there is no graphics card here, so drawing is counted, not timed.
// dist/bench.html measures the rest. Open it on the computer the game is for.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), { playwright } = require('../tests/browser.cjs');
const ROOT = path.join(__dirname, '..'), at = (p) => path.join(ROOT, p), SCENES = fs.readFileSync(path.join(__dirname, 'bench/scenes.js'), 'utf8');
const argv = process.argv.slice(2), opt = {}, only = []; for (let i = 0; i < argv.length; i++) if (argv[i] === '--work') opt.work = true; else if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else only.push(argv[i]);

/** one scene in a fresh browser, so that no scene warms up or litters the next one */
async function scene(id, file, profile) {
  const browser = await playwright().chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), log = []; page.on('pageerror', (e) => log.push(String(e.stack || e).slice(0, 600)));
    await page.addInitScript(() => { window.manual = true; }); await page.goto('file://' + file); await page.waitForFunction('window.ready || window.err', null, { timeout: 90000 }); await page.evaluate(SCENES);
    if (!id) return await page.evaluate(() => ({ ids: bench.scenes.map((s) => s.id), yard: bench.yardstick() }));
    let cdp; if (profile) { cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
    const r = await page.evaluate((id) => bench.run(id), id); if (cdp) r.profile = (await cdp.send('Profiler.stop')).profile; r.errs = [...log, ...Object.entries(await page.evaluate(() => window.g?.errs || {})).map((e) => e.join(': '))]; return r;
  } finally { await browser.close(); }
}
/** the functions with the most time of their own, and with everything they call */
function hot(p) {
  const by = new Map(), kids = new Map(p.nodes.map((n) => [n.id, n])), self = new Map(), d = p.timeDeltas; p.samples.forEach((s, i) => self.set(s, (self.get(s) || 0) + d[i])); const all = p.endTime - p.startTime, name = (n) => `${n.callFrame.functionName || '(no name)'} ${n.callFrame.lineNumber + 1}`;
  const walk = (n, above) => { const k = name(n), e = by.get(k) || { self: 0, total: 0 }; let t = self.get(n.id) || 0; e.self += t; by.set(k, e); const up = new Set(above).add(k); for (const c of n.children || []) t += walk(kids.get(c), up); if (!above.has(k)) e.total += t; return t; }; walk(p.nodes[0], new Set());
  const top = (f) => [...by].sort((a, b) => b[1][f] - a[1][f]).slice(0, 32); const S = top('self'), A = top('total'), pc = (v) => (v / all * 100).toFixed(1).padStart(5) + '%'; for (let i = 0; i < S.length; i++) console.log(`${pc(S[i][1].self)} ${S[i][0].padEnd(34).slice(0, 34)} | ${pc(A[i][1].total)} ${A[i][0]}`);
}
const f1 = (v) => (v === undefined ? '' : v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)), row = (a, w) => a.map((v, i) => (i ? String(v).padStart(w[i]) : String(v).padEnd(w[i]))).join('  ');
function table(R, old) {
  const W = [30, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7], F = R.filter((r) => !r.own), O = R.filter((r) => r.own), was = (r, k) => old?.scenes.find((o) => o.id === r.id)?.[k];
  if (F.length) { console.log('\nMilliseconds of game code for one frame. 60 frames a second leave 16.7 for everything.\n'); console.log(row(['', 'middle', '95%', 'worst', 'game', 'compose', 'render', 'weather', 'screen', 'stream', 'draws', 'lights', 'rays'], W)); }
  for (const r of F) { const s = r.split; console.log(row([r.name, f1(r.mid), f1(r.p95), f1(r.worst), f1(s.game), f1(s.compose), f1(s.render), f1(s.weather), f1(s.screen), f1(s.pump), f1(r.draws), r.lights, f1(r.rays)], W)); if (was(r, 'mid')) console.log(row(['   before', f1(was(r, 'mid')), f1(was(r, 'p95')), f1(was(r, 'worst')), ...['game', 'compose', 'render', 'weather', 'screen', 'pump'].map((k) => f1(was(r, 'split')[k])), f1(was(r, 'draws')), was(r, 'lights'), f1(was(r, 'rays'))], W)); }
  for (const r of O) { console.log('\n' + r.name); for (const k in r.own) console.log('  ' + k.padEnd(16) + f1(r.own[k]).padStart(9) + (was(r, 'own')?.[k] !== undefined ? '   before ' + f1(was(r, 'own')[k]) : '')); }
}
/** the game with the scenes and a page of results inside, in one file */
function homePage() {
  const close = (s) => s.replace(/<\/script/g, '<\\/script'), game = fs.readFileSync(at('dist/index.html'), 'utf8'), first = close(fs.readFileSync(path.join(__dirname, 'bench/before.js'), 'utf8')), last = close(SCENES + '\n' + fs.readFileSync(path.join(__dirname, 'bench/page.js'), 'utf8'));
  const cut = game.lastIndexOf('</body>'); fs.writeFileSync(at('dist/bench.html'), game.slice(0, cut).replace('<canvas', () => `<script>${first}</script><canvas`) + `<script>${last}</script>` + game.slice(cut)); console.log('dist/bench.html is the page for a real graphics card.');
}
/** exact counts, by module, of one build or of two */
async function count(file) {
  const { work, grown, many, k } = require('./bench/work.cjs'), ids = only.length ? only : ['street', 'crowd', 'fire', 'drive', 'all'], files = opt.against ? [file, path.resolve(opt.against)] : [file], R = await many(ids.flatMap((id) => files.map((f) => [f, id])), ([f, id]) => work(f, id, { each: true, settle: +(opt.settle || 0) }));
  for (let i = 0; i < ids.length; i++) {
    const [a, b] = files.map((_, j) => R[i * files.length + j]); console.log(`\n${ids[i]}: ${k(a.steps)} thousand steps a frame${b ? `, the other ${k(b.steps)}` : ''}. Worst frame ${k(a.worst)}${b ? `, the other ${k(b.worst)}` : ''}. Draws ${a.draws.toFixed(0)}${b ? ` and ${b.draws.toFixed(0)}` : ''}, KB sent to the card ${(a.upload / 1024).toFixed(0)}${b ? ` and ${(b.upload / 1024).toFixed(0)}` : ''}`);
    for (const p of [...new Set([...Object.keys(a.parts), ...Object.keys(b?.parts || {})])].sort((p, q) => (a.parts[q] || 0) - (a.parts[p] || 0)).slice(0, 12)) console.log('  ' + p.padEnd(26) + k(a.parts[p] || 0).padStart(8) + (b ? '   the other ' + k(b.parts[p] || 0).padStart(8) : ''));
    console.log(b ? '  what grew most:' : '  what it goes to:'); for (const [f, v, w] of grown(a.funcs, b?.funcs)) if (v - w > 2000) console.log('    ' + f.padEnd(56) + k(v).padStart(8) + (b ? '   the other ' + k(w).padStart(8) : '')); if (a.errs.length) console.log('  logged: ' + a.errs);
  }
}
async function main() {
  const file = opt.file ? path.resolve(opt.file) : at('dist/index.html'); if (!opt.file) { const b = spawnSync(process.execPath, [at('build.cjs')], { stdio: 'inherit' }); if (b.status) process.exit(1); }
  if (opt.work) return count(file); if (opt.profile) { const r = await scene(opt.profile, file, true); hot(r.profile); return; }
  const { ids, yard } = await scene('', file), scenes = []; for (const id of ids) { if (only.length && !only.includes(id)) continue; const r = await scene(id, file); scenes.push(r); if (r.errs.length) console.log(id + ' logged: ' + r.errs.slice(0, 3).join('\n')); }
  const old = opt.compare ? JSON.parse(fs.readFileSync(opt.compare, 'utf8')) : null, out = { when: new Date().toISOString(), version: require('../package.json').version, yardstick: yard, scenes }; table(scenes, old); console.log(`\nYardstick ${f1(yard)} ms${old ? `, before ${f1(old.yardstick)}` : ''}: a fixed piece of work. When it differs a lot, the computers do too.`);
  fs.mkdirSync(at('dist'), { recursive: true }); fs.writeFileSync(opt.out ? path.resolve(opt.out) : at('dist/bench.json'), JSON.stringify(out, null, 1)); if (!opt.file) homePage(); process.exit(scenes.some((r) => r.errs.length) ? 1 : 0);
}
module.exports = { scene, homePage }; if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
