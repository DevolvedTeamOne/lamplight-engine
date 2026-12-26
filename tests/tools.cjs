// The commands around the engine: a new game from each template builds and plays, exports, and takes in a newer engine without losing its own changes.
const fs = require('fs'), os = require('os'), path = require('path'), { execFile, execFileSync } = require('child_process'), ROOT = path.join(__dirname, '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'retro-tools-'));
let bad = 0; const ok = (c, what) => { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) bad++; };
const node = (cwd, ...a) => new Promise((done) => execFile(process.execPath, a, { cwd, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, INIT_CWD: cwd } }, (e, out, err) => done({ good: !e, text: out + err })));
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...a], { cwd, stdio: 'pipe' }).toString();
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8'), write = (s, ...p) => fs.writeFileSync(path.join(...p), s), modules = (dir) => fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
(async () => { try {
  // a copy of the engine with a history of its own
  const engine = path.join(TMP, 'engine'); fs.cpSync(ROOT, engine, { recursive: true, filter: (s) => !/^(node_modules|dist|\.git)([\\/]|$)/.test(path.relative(ROOT, s)) }); const pack = JSON.parse(read(engine, 'package.json'));
  git(engine, 'init', '-q'); git(engine, 'add', '-A'); git(engine, 'commit', '-qm', 'old'); git(engine, 'tag', 'v' + pack.version);

  const templates = ['empty', 'demo', 'dungeon', 'cove'].map(async (from) => {
    const dir = path.join(TMP, from), r = await node(TMP, path.join(engine, 'tools/new-game.cjs'), from, '--name', 'Moon & Bus', '--from', from); ok(r.good, `a new game from "${from}" ${r.good ? '' : r.text}`); modules(dir);
    const t = await node(dir, 'tests/run.cjs', 'types', 'unit', ...(from !== 'demo' ? ['start'] : [])); ok(t.good, `it passes its own tests ${t.good ? '' : t.text}`);
    ok(/SAVE_KEY = 'moon-bus'/.test(read(dir, 'game/theme.ts')) && /<title>Moon &amp; Bus</.test(read(dir, 'dist/index.html')), 'it has its own name and saves'); ok(!fs.existsSync(path.join(dir, 'templates')) && fs.existsSync(path.join(dir, 'ENGINE_LICENSE')), 'it carries the license and leaves the templates behind');
  });

  // a game's own tests, beside its code
  const own = async () => { const dir = path.join(TMP, 'empty'), put = path.join(dir, 'game/sums'); fs.mkdirSync(put); write("const n: number = 2; console.log(n); process.exit(n === 2 ? 0 : 1);\n", put, 'test.ts'); write("import './test';\n", put, 'more.test.ts'); write('process.exit(process.env.BAD ? 1 : 0);\n', put, 'look.page.cjs');
    const all = await node(dir, 'tests/run.cjs', 'sums'), one = await node(dir, 'tests/run.cjs', 'more'); process.env.BAD = '1'; const bad = await node(dir, 'tests/run.cjs', 'look'); delete process.env.BAD; fs.rmSync(put, { recursive: true });
    ok(all.good && /ok +sums /.test(all.text) && /ok +sums-more /.test(all.text) && /ok +look page /.test(all.text), 'tests beside the code of a game are found ' + (all.good ? '' : all.text)); ok(one.good && /sums-more/.test(one.text) && !/ok +sums |look page/.test(one.text), 'each by its name'); ok(!bad.good, 'and one that fails is a failure'); };

  // the tutorial: every step of docs/your-first-game.md is done to a new game, and what it promises has to happen
  const guide = (async () => { const dir = path.join(TMP, 'guide'); await node(TMP, path.join(engine, 'tools/new-game.cjs'), 'guide'); modules(dir); let n = 0, lost = '';
    for (const [, how, code] of read(ROOT, 'docs/your-first-game.md').replace(/\r/g, '').matchAll(/<!-- step (.*) -->\n```\w*\n([\s\S]*?)```/g)) { const o = JSON.parse(how), f = path.join(dir, o.file), old = o.after || o.before || o.replace; n++; if (!old) { fs.writeFileSync(f, code); continue; } const t = read(f); if (t.split(old).length !== 2) lost += `${o.file} has no single "${old}". `; const c = o.replace ? code.trimEnd() : code; fs.writeFileSync(f, t.replace(old, () => (o.after ? old + '\n' + c.replace(/^\n/, '').trimEnd() : o.before ? c + old : c))); }
    ok(n > 8 && !lost, `the ${n} steps of the tutorial fit ${lost}`); fs.writeFileSync(path.join(dir, 'tests/play/guide.cjs'), read(ROOT, 'tests/guide.cjs')); const t = await node(dir, 'tests/run.cjs', 'types', 'unit', 'guide'); ok(t.good, 'and what they make works ' + (t.good ? '' : t.text)); })();
  await Promise.all([...templates, guide]); await own();
  ok(!(await node(TMP, path.join(engine, 'tools/new-game.cjs'), 'empty')).good, 'a folder that is in use is refused');

  const game = path.join(TMP, 'empty'), e = await node(game, 'tools/export.cjs'); ok(e.good, 'the web export is made ' + (e.good ? '' : e.text)); const page = read(game, 'dist/web/index.html'); ok(page.includes('SIL OPEN FONT LICENSE') && page.includes('Permission is hereby granted') && /SIL OPEN FONT/.test(read(game, 'dist/web/LICENSES.txt')), 'and holds the licenses'); ok(!page.includes('Choose with the mouse') && read(game, 'dist/index.html').includes('Choose with the mouse'), 'and no developer tools, which the other build has');
  { const z = fs.readFileSync(path.join(game, 'dist/moon-bus-0.1.0-web.zip')), n = z.readUInt16LE(z.length - 12), at = z.readUInt32LE(z.length - 6), first = z.readUInt32LE(at + 42), len = z.readUInt32LE(at + 20), name = z.readUInt16LE(first + 26), raw = require('zlib').inflateRawSync(z.subarray(first + 30 + name, first + 30 + name + len)); ok(n === 2 && z.subarray(first + 30, first + 30 + name).toString() === 'LICENSES.txt' && raw.toString() === read(game, 'dist/web/LICENSES.txt'), 'the zip can be opened'); }

  // the engine moves on, the game has changes of its own
  git(game, 'init', '-q'); const add = (dir, f, s) => write(s + read(dir, f), dir, f);
  add(game, 'src/props.ts', '// ours\n'); write(read(game, 'src/util.ts') + '// ours, at the end\n', game, 'src/util.ts'); add(game, 'src/fx.ts', '// ours\n'); git(game, 'add', '-A'); git(game, 'commit', '-qm', 'game');
  add(engine, 'src/world.ts', '// theirs\n'); add(engine, 'src/util.ts', '// theirs\n'); add(engine, 'src/fx.ts', '// theirs\n'); write('// new\n', engine, 'src/fresh.ts'); add(engine, 'game/map.ts', '// theirs\n'); fs.rmSync(path.join(engine, 'src/decl.d.ts')); write(JSON.stringify({ ...pack, version: '99.0.0' }), engine, 'package.json'); git(engine, 'add', '-A'); git(engine, 'commit', '-qm', 'new'); git(engine, 'tag', 'v99.0.0');
  const before = read(game, 'src/world.ts'), c = await node(game, 'tools/update.cjs', '--from', '../engine', '--check'); ok(c.good && read(game, 'src/world.ts') === before, '--check writes nothing ' + (c.good ? '' : c.text));
  const u = await node(game, 'tools/update.cjs', '--from', '../engine'); ok(u.good, 'the update runs ' + (u.good ? '' : u.text)); ok(read(game, 'src/world.ts').startsWith('// theirs') && fs.existsSync(path.join(game, 'src/fresh.ts')) && !fs.existsSync(path.join(game, 'src/decl.d.ts')), 'new, changed and dropped files arrive');
  ok(read(game, 'src/props.ts').startsWith('// ours'), 'what only the game changed stays'); { const s = read(game, 'src/util.ts'); ok(s.startsWith('// theirs') && s.endsWith('// ours, at the end\n') && !s.includes('<<<<'), 'changes in different places are joined'); } ok(read(game, 'src/fx.ts').includes('<<<<<<< this game') && /fx\.ts {2}\(1 place/.test(u.text), 'changes in the same place are marked and listed'); ok(!read(game, 'game/map.ts').includes('theirs'), 'game/ is left alone'); ok(read(game, 'ENGINE_VERSION').startsWith('99.0.0\n'), 'ENGINE_VERSION is the new one');
  ok(!(await node(game, 'tools/update.cjs', '--from', '../engine')).good, 'it refuses to run over changes that are not committed');
} catch (e) { bad++; console.log('FAIL ' + (e.stack || e)); }
if (process.env.KEEP) console.log('kept ' + TMP); else fs.rmSync(TMP, { recursive: true, force: true }); process.exit(bad ? 1 : 0); })();
