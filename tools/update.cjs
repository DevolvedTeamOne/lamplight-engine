// Brings a newer engine into a game that was made from an older one.
//   npm run update                      the newest release from the address in ENGINE_VERSION
//   npm run update -- --from ../engine  from a copy of the engine's repository on this computer
//   npm run update -- --check           only says what would change
// Three versions of every file are compared: the engine the game was made from, the new engine, and the game. What only one side
// changed is taken as it is. Where both changed the same lines, the file gets both with <<<<<<< marks, and is listed at the end.
// game/ is never touched. Needs git, and wants everything committed first, so that one command can take it back.
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process'), ROOT = path.join(__dirname, '..'), args = process.argv.slice(2), only = args.includes('--check'), from = args.includes('--from') ? args[args.indexOf('--from') + 1] : '';
const stop = (s) => { console.error(s); process.exit(1); }, git = (dir, a, raw) => { const r = spawnSync('git', a, { cwd: dir, maxBuffer: 1e9, encoding: raw ? 'buffer' : 'utf8' }); return r.status === 0 ? (raw ? r.stdout : r.stdout.trim()) : null; };
const note = path.join(ROOT, 'ENGINE_VERSION'); if (!fs.existsSync(note)) stop('There is no ENGINE_VERSION here. This command belongs in a game made from the engine.');
const text = fs.readFileSync(note, 'utf8'), commit = text.match(/\b[0-9a-f]{40}\b/)?.[0], version = text.match(/^\d+\.\d+\.\d+$/m)?.[0], url = text.match(/^https:\S+$/m)?.[0];
if (!from && !url) stop('ENGINE_VERSION has no address of the engine. Use: npm run update -- --from <folder with the engine>');
if (!only && git(ROOT, ['rev-parse', '--git-dir']) !== null && git(ROOT, ['status', '--porcelain'])) stop('There are changes that are not committed yet. Commit them first, then nothing can get lost.');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-')), repo = from ? path.resolve(process.env.INIT_CWD || process.cwd(), from) : path.join(tmp, 'engine'); process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
if (!from) { console.log('Fetching ' + url); if (git(tmp, ['clone', '--quiet', '--no-checkout', url, repo]) === null) stop('The engine could not be fetched.'); }
const has = (r) => r && git(repo, ['cat-file', '-e', r + '^{commit}']) !== null, tags = (git(repo, ['tag', '--list', 'v*', '--sort=-v:refname']) || '').split('\n').filter(Boolean);
const base = [version && 'v' + version, commit].find(has), next = from ? 'HEAD' : tags[0] || 'HEAD'; if (!base) stop(`The engine there does not know version ${version || ''} ${commit || ''} that this game was made from.`);
const NAMES = { LICENSE: 'ENGINE_LICENSE', 'README.md': 'docs/ENGINE.md', 'CHANGELOG.md': 'docs/CHANGELOG.md' }, mine = (p) => NAMES[p] || p, part = (p) => /^(src|modules|tools|fonts|docs|examples)\//.test(p) || ['build.cjs', 'shell.html', 'tsconfig.json', 'LICENSE', 'README.md', 'CHANGELOG.md', 'tests/run.cjs', 'tests/browser.cjs', 'tests/play.cjs', 'tests/shot.cjs', 'tests/unit.ts', 'tests/settings.ts'].includes(p) || /^tests\/play\/(start|look|sounds|soak)\.cjs$/.test(p);
const list = (r) => git(repo, ['ls-tree', '-r', '--name-only', '-z', r]).split('\0').filter((p) => p && part(p) && !/^tools\/new-game\.cjs$/.test(p)), show = (r, p) => git(repo, ['show', r + ':' + p], true), same = (a, b) => a === b || (!!a && !!b && a.equals(b));
const out = { new: [], updated: [], merged: [], removed: [], clash: [] }, write = (p, b) => { if (only) return; fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); };
for (const p of new Set([...list(base), ...list(next)])) {
  const was = show(base, p), now = show(next, p), file = path.join(ROOT, mine(p)), own = fs.existsSync(file) ? fs.readFileSync(file) : null; if (same(was, now) || same(own, now)) continue;
  if (!now) { if (same(own, was)) { out.removed.push(p); if (!only) fs.rmSync(file); } else out.clash.push(mine(p) + '  (the engine dropped it, this game changed it: kept)'); continue; }
  if (!own) { if (was) out.clash.push(mine(p) + '  (this game removed it, the engine changed it: left out)'); else { out.new.push(p); write(file, now); } continue; }
  if (same(own, was)) { out.updated.push(p); write(file, now); continue; }
  const f = ['own', 'was', 'now'].map((n) => path.join(tmp, n)); [own, was || Buffer.alloc(0), now].forEach((b, i) => fs.writeFileSync(f[i], b)); const r = spawnSync('git', ['merge-file', '-p', '-L', 'this game', '-L', 'old engine', '-L', 'new engine', ...f], { maxBuffer: 1e9 });
  if (r.status === null || r.status > 127) { out.clash.push(mine(p) + '  (could not be merged: kept)'); continue; } write(file, r.stdout); if (r.status) out.clash.push(mine(p) + `  (${r.status} place${r.status > 1 ? "s" : ""} to settle, look for <<<<<<<)`); else out.merged.push(p);
}
const pack = JSON.parse(show(next, 'package.json')); if (!only) fs.writeFileSync(note, [pack.version, git(repo, ['rev-parse', next + '^{commit}']), url || ''].filter(Boolean).join('\n') + '\n');
{ const own = path.join(ROOT, 'package.json'), g = JSON.parse(fs.readFileSync(own, 'utf8')), { new: _n, ...scripts } = pack.scripts; g.scripts = { ...g.scripts, ...Object.fromEntries(Object.entries(scripts).filter(([k]) => !g.scripts?.[k])) }; g.devDependencies = { ...g.devDependencies, ...pack.devDependencies }; if (!only) fs.writeFileSync(own, JSON.stringify(g, null, 2) + '\n'); }
console.log(`Engine ${version || commit?.slice(0, 7)} to ${pack.version}${only ? ', nothing written' : ''}`); for (const [k, what] of [['new', 'new files'], ['updated', 'updated'], ['merged', 'updated, with your changes kept'], ['removed', 'removed']]) if (out[k].length) console.log(`  ${String(out[k].length).padStart(4)} ${what}`);
if (out.clash.length) console.log('\nPlease look at:\n  ' + out.clash.join('\n  ')); console.log(`\nNext: read what the new versions ask for under "To upgrade" in docs/CHANGELOG.md${only ? '' : ', then npm install and npm test'}.`);
