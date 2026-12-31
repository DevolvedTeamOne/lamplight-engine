// npm test                 everything: types, build, unit tests, module tests, then the game itself in a headless browser
// npm test -- web soak     only the parts with these names
// LANES=6 npm test         up to six browsers at once instead of three, on a computer with room for them
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), esbuild = require('esbuild'), os = require('os');
const ROOT = path.join(__dirname, '..'), only = process.argv.slice(2), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'retro-')), at = (p) => path.join(ROOT, p);
const EXAMPLES = fs.existsSync(at('examples')) ? fs.readdirSync(at('examples')).filter((d) => fs.existsSync(at(`examples/${d}/main.ts`))) : [];
const want = (n) => !only.length || only.includes(n);
/** as many at once as the computer has cores. All thirty builds together, in five new games of the `tools` test, took 14 GB */ let free = Math.max(3, os.cpus().length); const queue = [], turn = () => (free ? (free--, null) : new Promise((go) => queue.push(go))), next = () => { const go = queue.shift(); if (go) go(); else free++; };
const run = async (name, args) => { await turn(); const good = await start(name, args); next(); return good; }, start = (name, args) => new Promise((done) => { const t = Date.now(), c = spawn(process.execPath, args, { cwd: ROOT }); let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); c.on('close', (end, by) => { const code = end || by; if (by) out += '\nstopped from outside: ' + by; /* such as SIGKILL, when the memory runs out: no result is no success */ console.log(`${code ? 'FAIL' : 'ok  '} ${name.padEnd(12)} ${((Date.now() - t) / 1000).toFixed(1)} s`); const lines = out.trim().split('\n'); if (code) console.log(lines.slice(-40).join('\n').replace(/^/gm, '     ')); done(!code); }); });
/** a TypeScript test, bundled and run in node */
const node = (name, file, key = name) => {
  const SOURCE = {}, walk = (d) => { for (const f of fs.readdirSync(at(d), { withFileTypes: true })) { const p = d + '/' + f.name; if (f.isDirectory()) walk(p); else if (/\.(ts|js)$/.test(f.name) && !/\.gen\.js$|test\.ts$/.test(f.name)) SOURCE[p] = fs.readFileSync(at(p), 'utf8'); } }; for (const d of ['src', 'game', 'modules']) walk(d);
  const out = path.join(TMP, key + '.cjs'); esbuild.buildSync({ entryPoints: [at(file)], bundle: true, platform: 'node', outfile: out, loader: { '.woff2': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' }, define: { SOURCE: 'globalThis.SOURCE' }, banner: { js: 'globalThis.SOURCE=' + JSON.stringify(SOURCE).replace(/</g, '\\u003c') + ';' }, logLevel: 'error' }); return run(name, [out]);
};
(async () => {
  const quick = []; if (want('types')) quick.push(run('types', [at('node_modules/typescript/bin/tsc'), '-p', ROOT])); quick.push(run('build', [at('build.cjs')]));
  for (const e of [...(fs.existsSync(at('modules/editor')) ? ['modules/editor'] : []), ...EXAMPLES.map((d) => 'examples/' + d)]) quick.push(run('build ' + path.basename(e), [at('build.cjs'), at(e)]));
  if (want('unit')) quick.push(node('unit', 'tests/unit.ts')); if (want('settings') && fs.existsSync(at('tests/settings.ts'))) quick.push(node('settings', 'tests/settings.ts')); if (want('looks') && fs.existsSync(at('tests/looks.cjs'))) quick.push(run('looks', [at('tests/looks.cjs')])); if (want('letters')) quick.push(run('letters', [at('tools/letters.cjs'), '--check']));
  // tests that look at what is in game/ expect the demo there, so a game made from the engine leaves them out
  const demo = (f) => fs.existsSync(at('ENGINE_VERSION')) && /from '[./]+game\//.test(fs.readFileSync(at(f), 'utf8'));
  for (const m of fs.readdirSync(at('modules'))) if (fs.existsSync(at(`modules/${m}/test.ts`)) && want(m) && !demo(`modules/${m}/test.ts`)) quick.push(node(m, `modules/${m}/test.ts`));
  // more than one test in a module: <name>.test.ts runs in node, <name>.page.cjs in the browser. A game keeps its own beside its code: game/<part>/test.ts and the same two endings
  const own = (d, re) => fs.existsSync(at(d)) ? fs.readdirSync(at(d), { withFileTypes: true }).filter((q) => q.isDirectory()).flatMap((q) => fs.readdirSync(at(`${d}/${q.name}`)).filter((f) => re.test(f)).map((f) => ({ part: q.name, name: f.replace(re, ''), file: `${d}/${q.name}/${f}` }))) : [], asked = (q) => want(q.part) || want(q.name) || want(q.file.split('/')[0]);
  for (const q of [...own('modules', /\.test\.ts$/), ...own('game', /\.test\.ts$/), ...own('game', /^test\.ts$/)]) if (asked(q) && !(q.file.startsWith('modules/') && demo(q.file))) quick.push(node([q.part, q.name].filter(Boolean).join('-'), q.file, [q.file.split('/')[0], q.part, q.name].join('-')));
  // an example is tested by its own test.ts (rules, in node) and play.cjs (the finished page, in the browser)
  const examples = EXAMPLES.filter(want); for (const e of examples) if (fs.existsSync(at(`examples/${e}/test.ts`))) quick.push(node(e, `examples/${e}/test.ts`));
  let good = (await Promise.all(quick)).every(Boolean);
  const play = fs.readdirSync(at('tests/play')).filter((f) => f.endsWith('.cjs')).map((f) => f.slice(0, -4)).filter(want); if (want('tools') && fs.existsSync(at('tests/tools.cjs'))) play.unshift('tools'); for (const e of examples) if (fs.existsSync(at(`examples/${e}/play.cjs`))) play.push('examples/' + e);
  for (const q of [...own('modules', /\.page\.cjs$/), ...own('game', /\.page\.cjs$/)]) if (asked(q)) play.push(q.file);
  const file = (n) => (n.endsWith('.page.cjs') ? n : n === 'tools' ? 'tests/tools.cjs' : n.startsWith('examples/') ? n + '/play.cjs' : `tests/play/${n}.cjs`), lane = async () => { while (play.length) { const n = play.shift(); good = (await run(path.basename(n).replace('.page.cjs', ' page'), [at(file(n))])) && good; } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(+process.env.LANES || 3, os.cpus().length - 1)) }, lane)); fs.rmSync(TMP, { recursive: true, force: true }); console.log(good ? 'All good.' : 'Something failed.'); process.exit(good ? 0 : 1);
})();
