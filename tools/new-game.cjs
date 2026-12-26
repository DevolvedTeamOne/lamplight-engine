#!/usr/bin/env node
// Makes a new game next to the engine.
//   npm run new -- ../my-game                    asks for nothing, the name comes from the folder
//   npm run new -- ../my-game --name "Moon Bus"  the name players see
//   npm run new -- ../my-game --from demo        starts from the demo town instead of one house in a field
//   npm run new -- ../my-game --from <example>   starts from a whole small game in examples/
// Uses nothing but Node, so it also works before npm install.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2), opt = {}, rest = []; for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) { const [k, v] = args[i].slice(2).split('='); opt[k] = v ?? args[++i]; } else rest.push(args[i]);
const stop = (s) => { console.error(s); process.exit(1); };
/** examples that are games of their own: they bring a theme */ const EXAMPLES = fs.existsSync(path.join(ROOT, 'examples')) ? fs.readdirSync(path.join(ROOT, 'examples')).filter((d) => fs.existsSync(path.join(ROOT, 'examples', d, 'theme.ts'))) : [], KINDS = ['empty', 'demo', ...EXAMPLES];
if (!rest[0] || 'help' in opt) stop(`Usage: npm run new -- <folder> [--name "My Game"] [--from ${KINDS.join('|')}]`);
const dir = path.resolve(process.env.INIT_CWD || process.cwd(), rest[0]), from = opt.from || 'empty', inside = path.relative(ROOT, dir);
if (!KINDS.includes(from)) stop(`--from is one of ${KINDS.join(', ')}, not ${from}`);
if (!inside || !(inside.startsWith('..') || path.isAbsolute(inside))) stop('Pick a folder outside the engine, for example ../' + path.basename(dir));
if (fs.existsSync(dir) && (!fs.statSync(dir).isDirectory() || fs.readdirSync(dir).length)) stop(dir + ' is already there and not empty. Nothing was changed.');
const id = (opt.name || path.basename(dir)).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'my-game';
const name = (opt.name || path.basename(dir).replace(/[-_]+/g, ' ').replace(/(^| )\w/g, (c) => c.toUpperCase())).trim(), pack = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

/** the engine's own tests of the demo stay behind: a new game has other people and places */
const GENERIC = ['start.cjs', 'look.cjs', 'sounds.cjs', 'soak.cjs'], skip = (p) => /(^|\/)(node_modules|dist|\.git)(\/|$)/.test(p) || p === 'tools/new-game.cjs' || p === 'tests/tools.cjs' || p === 'tests/guide.cjs' || (p.startsWith('tests/play/') && !GENERIC.includes(path.basename(p)));
const copy = (a, b = a) => { const s = path.join(ROOT, a), t = path.join(dir, b); if (skip(b) || !fs.existsSync(s)) return; if (fs.statSync(s).isDirectory()) { for (const f of fs.readdirSync(s)) copy(a + '/' + f, b + '/' + f); return; } fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(s, t); };
for (const p of ['src', 'modules', 'game', 'fonts', 'tools', 'tests', 'examples', 'build.cjs', 'shell.html', 'icon.png', 'tsconfig.json']) copy(p);
copy('LICENSE', 'ENGINE_LICENSE'); if (from !== 'demo') { fs.rmSync(path.join(dir, 'game/street.ts')); copy('templates/empty', 'game'); }
if (EXAMPLES.includes(from)) { // its files take the place of the empty ones. A file that builds on the one it replaces finds that one under another name: data.ts and data.base.ts
  const src = path.join(ROOT, 'examples', from), walk = (rel) => { for (const f of fs.readdirSync(path.join(src, rel), { withFileTypes: true })) {
    const r = rel + f.name, to = path.join(dir, 'game', r); if (f.isDirectory()) { walk(r + '/'); continue; } if (['README.md', 'test.ts', 'play.cjs'].includes(r)) continue; fs.mkdirSync(path.dirname(to), { recursive: true }); if (!f.name.endsWith('.ts')) { fs.copyFileSync(path.join(src, r), to); continue; }
    const code = fs.readFileSync(path.join(src, r), 'utf8').replace(/((?:from|import) ')((?:\.\.?\/)+[^']*)'/g, (_, a, p) => {
      const t = path.posix.join('examples', from, path.posix.dirname(r), p); if (t.startsWith(`examples/${from}/`)) return `${a}${p}'`; if (t === 'game/' + r.slice(0, -3)) { if (fs.existsSync(to)) fs.renameSync(to, to.slice(0, -3) + '.base.ts'); return `${a}./${path.basename(t)}.base'`; }
      const u = path.posix.relative(path.posix.join('game', path.posix.dirname(r)), t); return `${a}${u.startsWith('.') ? u : './' + u}'`; });
    fs.writeFileSync(to, code); } };
  walk('');
  // the empty tables that a sample does not bring pay in its money
  const money = /money: '(\w+)'/.exec(fs.readFileSync(path.join(dir, 'game/goods.ts'), 'utf8')); if (money) for (const f of ['factions.ts', 'law.ts']) { const p = path.join(dir, 'game', f), s = fs.readFileSync(p, 'utf8'); if (!fs.existsSync(path.join(src, f))) fs.writeFileSync(p, s.replace("pay: 'scrap'", `pay: '${money[1]}'`)); }
  fs.rmSync(path.join(dir, 'examples', from), { recursive: true });
}

// the names players and saves see
const edit = (f, pairs) => { const p = path.join(dir, f); let s = fs.readFileSync(p, 'utf8'); for (const [a, b] of pairs) { if (!a.test(s)) stop(`${f} has changed and new-game.cjs does not fit it any more: ${a}`); s = s.replace(a, () => b); } fs.writeFileSync(p, s); };
const words = name.split(/\s+/), half = Math.ceil(words.length / 2), lines = words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : words;
edit('game/theme.ts', [[/TITLE = \[[^\]]*\], SUBTITLE = '[^']*'/, `TITLE = ${JSON.stringify(lines)}, SUBTITLE = ''`], [/SAVE_KEY = '[^']*'/, `SAVE_KEY = '${id}'`]]);
const { new: _new, update, ...scripts } = pack.scripts; fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: id, productName: name, version: '0.1.0', private: true, engines: pack.engines, scripts: { ...scripts, update }, devDependencies: pack.devDependencies }, null, 2) + '\n');
fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules\ndist\n');
const git = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }), top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: ROOT, encoding: 'utf8' }), own = git.status === 0 && fs.realpathSync(top.stdout.trim()) === fs.realpathSync(ROOT);
fs.writeFileSync(path.join(dir, 'ENGINE_VERSION'), [pack.version, own ? git.stdout.trim() : '', pack.repository?.url?.replace(/^git\+/, '') || ''].filter(Boolean).join('\n') + '\n');
fs.writeFileSync(path.join(dir, 'README.md'), fs.readFileSync(path.join(ROOT, 'templates/README.md'), 'utf8').replace(/\{name\}/g, name).replace(/\{version\}/g, pack.version));
fs.writeFileSync(path.join(dir, 'AGENTS.md'), fs.readFileSync(path.join(ROOT, 'templates/AGENTS.md'), 'utf8').replace(/\{name\}/g, name)); fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '@AGENTS.md\n'); copy('docs', 'docs'); copy('README.md', 'docs/ENGINE.md'); copy('CHANGELOG.md', 'docs/CHANGELOG.md');
console.log(`${name} is in ${dir}\n\nNext:\n  cd ${/\s/.test(rest[0]) ? JSON.stringify(rest[0]) : rest[0]}\n  npm install\n  npm run dev\n\nThen open the address it shows, and start with game/map.ts.`);
