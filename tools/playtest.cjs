// A bot that plays the built game and writes down what is wrong with it.
//   node tools/playtest.cjs                       four players at once, five game minutes each; the report is dist/playtest/report.md
//   node tools/playtest.cjs --minutes 20 --seeds 1,2,3,4,5,6
//   node tools/playtest.cjs --seeds 3 --until 4120    plays seed 3 again up to frame 4120 and leaves a picture of it
//   --setup "g.setStage(3)"   runs in the game before the bot starts        --file other.html   another build
// It ends with 1 when it found something that must be fixed. Speed is reported, never failed: it depends on the machine.
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process'), esbuild = require('esbuild'), { open } = require('../tests/browser.cjs');
const ROOT = path.join(__dirname, '..'), arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const OUT = path.join(ROOT, 'dist/playtest'), BOT = fs.readFileSync(path.join(__dirname, 'playtest/bot.js'), 'utf8');
/** These must be fixed. Everything else is worth a look. */
const HARD = new Set(['crash', 'broken number', 'no way out', 'left the map', 'text', 'console', 'bot']);

/** One player. Used by tests/play/playtest.cjs as well. */
async function playOne({ seed, frames, setup = '', file, stay = 25, reload = 60, picture = '' }) {
  const seeded = `{ let s = ${seed * 104729 + 17} >>> 0; Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; Date.now = () => 1.7e12; }`;
  const b = await open(1280, 720, file, seeded); let r, heard = 0;
  try {
    await b.ev('window.nodraw = true;0'); await b.page.evaluate(BOT); await b.ev((o) => { botStart(o); }, { seed, setup, stay, reload });
    for (let done = 0; done < frames; done += 300) { r = await b.ev((n) => botRun(n), Math.min(300, frames - done)); for (; heard < b.log.length; heard++) await b.ev((t) => { botProblem('console', t); }, b.log[heard].split('\n')[0].slice(0, 200)); }
    r = await b.ev(() => botRun(0)); if (picture) { await b.ev(() => { window.nodraw = false; step(2); }); await b.page.screenshot({ path: picture }); }
  } catch (e) { r ||= { seed, frames: 0, problems: {}, places: {}, slow: [], modules: {}, screens: {}, events: {}, used: {}, saves: [], sizes: [] }; r.problems['crash: the page'] = { kind: 'crash', what: 'the page: ' + String(e.message).split('\n')[0], n: 1, frame: r.frames }; }
  await b.browser.close().catch(() => {}); return r;
}
function audit() {
  const src = {}, walk = (d) => { for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = d + '/' + f.name; if (f.isDirectory()) walk(p); else if (/\.(ts|js)$/.test(f.name) && !/\.gen\.js$|test\.ts$/.test(f.name)) src[p] = fs.readFileSync(path.join(ROOT, p), 'utf8'); } }; ['src', 'modules', 'game'].forEach(walk);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-')), out = path.join(dir, 'audit.cjs'); esbuild.buildSync({ entryPoints: [path.join(__dirname, 'playtest/audit.ts')], bundle: true, platform: 'node', outfile: out, loader: { '.woff2': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' }, define: { SOURCE: 'globalThis.SOURCE' }, banner: { js: 'globalThis.SOURCE=' + JSON.stringify(src).replace(/</g, '\\u003c') + ';' }, logLevel: 'error' });
  const r = spawnSync(process.execPath, [out], { encoding: 'utf8', maxBuffer: 1e8 }); fs.rmSync(dir, { recursive: true, force: true }); if (r.status) throw new Error(r.stderr.slice(-800)); return JSON.parse(r.stdout);
}
const pct = (times, k) => { const n = times.reduce((a, b) => a + b, 0); let c = 0; for (let i = 0; i < times.length; i++) if ((c += times[i]) >= n * k) return i + 1; return times.length; };
function report(runs, notes, secs) {
  const L = [], all = new Map(), add = (o, k, v) => (o[k] = (o[k] || 0) + v); for (const r of runs) for (const k in r.problems) { const q = r.problems[k], e = all.get(k) || { ...q, n: 0, seeds: [] }; e.n += q.n; e.seeds.push(r.seed + ':' + q.frame); all.set(k, e); }
  const list = [...all.values()].sort((a, b) => HARD.has(b.kind) - HARD.has(a.kind) || b.n - a.n), hard = list.filter((q) => HARD.has(q.kind)), frames = runs.reduce((s, r) => s + r.frames, 0), total = (k) => runs.reduce((s, r) => s + (r[k] || 0), 0);
  L.push('# Playtest report', '', `${runs.length} players, ${(frames / 1800).toFixed(0)} game minutes, played in ${secs} s. ${hard.length ? `**${hard.length} things must be fixed.**` : 'Nothing that must be fixed.'} ${list.length - hard.length + notes.length} more are worth a look.`, '', `They walked ${(total('travelled') / 1000).toFixed(1)} km, took down ${total('kills')}, went down ${total('deaths')} times and pressed ${total('pressed')} keys.`, '');
  const row = (q) => `| ${q.kind} | ${q.what.replace(/\|/g, '/')}${q.near?.length ? ' (near ' + q.near.join(', ') + ')' : ''} | ${q.n} | ${q.x ?? ''}, ${q.y ?? ''} | \`--seeds ${q.seeds[0].split(':')[0]} --until ${q.seeds[0].split(':')[1]}\` |`, head = ['| Kind | What | Times | Where | See it again |', '|---|---|---|---|---|'];
  if (hard.length) L.push('## Must be fixed', '', ...head, ...hard.map(row), ''); if (list.length > hard.length) L.push('## Worth a look', '', ...head, ...list.filter((q) => !HARD.has(q.kind)).map(row), ''); if (notes.length) L.push('## Content that leads nowhere', '', ...notes.map((q) => `- ${q.kind}: ${q.what}`), '');
  const P = {}; for (const r of runs) for (const k in r.places) { const a = r.places[k], b = (P[k] ||= { n: 0, ms: 0, worst: 0, foes: 0, times: new Array(60).fill(0) }); b.n += a.n; b.ms += a.ms; b.worst = Math.max(b.worst, a.worst); b.foes = Math.max(b.foes, a.foes); a.times.forEach((v, i) => (b.times[i] += v)); }
  L.push('## Speed', '', 'Milliseconds of game code for one frame on this machine, without the picture. A game at 60 frames a second has 16 for everything.', '', '| Place | Average | 95 of 100 stay under | Worst | Most foes |', '|---|---|---|---|---|', ...Object.entries(P).sort((a, b) => b[1].ms / b[1].n - a[1].ms / a[1].n).slice(0, 12).map(([k, v]) => `| ${k} | ${(v.ms / v.n).toFixed(1)} | ${pct(v.times, 0.95)} | ${v.worst.toFixed(0)} | ${v.foes} |`), '');
  const M = {}; for (const r of runs) for (const k in r.modules) { const m = (M[k] ||= { avg: 0, worst: 0 }); m.avg += r.modules[k].avg / runs.length; m.worst = Math.max(m.worst, r.modules[k].worst); } L.push('| Module | Average | Worst |', '|---|---|---|', ...Object.entries(M).sort((a, b) => b[1].avg - a[1].avg).map(([k, m]) => `| ${k} | ${m.avg.toFixed(2)} | ${m.worst.toFixed(1)} |`), '');
  const slow = runs.flatMap((r) => r.slow.map((q) => ({ ...q, seed: r.seed }))).sort((a, b) => b.ms - a.ms).slice(0, 8); if (slow.length) L.push('Slowest frames:', '', ...slow.map((q) => `- ${q.ms} ms in ${q.place}, ${q.foes} foes, ${JSON.stringify(q.modules)}, \`--seeds ${q.seed} --until ${q.frame}\``), '');
  const grow = runs.filter((r) => r.sizes.length > 3).map((r) => { const a = r.sizes[1], b = r.sizes[r.sizes.length - 1], m = (b.frame - a.frame) / 1800; return { seed: r.seed, save: (b.save - a.save) / 1024 / m, end: b.save / 1024, heap: b.heap - a.heap }; }); if (grow.length) L.push('## Growth', '', '| Player | Save grows per minute | Save at the end | Memory from start to end |', '|---|---|---|---|', ...grow.map((q) => `| ${q.seed} | ${q.save.toFixed(1)} KB | ${q.end.toFixed(0)} KB | ${q.heap > 0 ? '+' : ''}${q.heap.toFixed(0)} MB |`), '');
  const U = {}, S = {}, E = {}; for (const r of runs) { for (const k in r.used) add(U, k, r.used[k]); for (const k in r.screens) add(S, k, 1); for (const k in r.events) add(E, k, r.events[k]); } const words = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
  L.push('## What they got to', '', 'What is missing here was never tried by the bot.', '', '- **Used:** ' + (words(U) || 'nothing'), '- **Screens:** ' + (Object.keys(S).join(', ') || 'none'), '- **Events:** ' + words(E), ''); return { text: L.join('\n'), hard, list };
}
async function main() {
  const t = Date.now(), until = +arg('until', 0), frames = until || Math.round(+arg('minutes', 5) * 1800), seeds = String(arg('seeds', '1,2,3,4')).split(',').map(Number), file = arg('file') ? path.resolve(arg('file')) : undefined; if (!file) spawnSync(process.execPath, [path.join(ROOT, 'build.cjs')], { stdio: 'inherit' });
  fs.mkdirSync(OUT, { recursive: true }); const runs = [], todo = seeds.slice(), lane = async () => { while (todo.length) { const seed = todo.shift(), r = await playOne({ seed, frames, file, setup: arg('setup', ''), picture: path.join(OUT, `player-${seed}.png`) }); runs.push(r); console.log(`player ${seed}: ${r.frames} frames, ${Object.keys(r.problems).length} kinds of trouble`); } };
  await Promise.all(Array.from({ length: Math.min(seeds.length, Math.max(1, os.cpus().length)) }, lane)); runs.sort((a, b) => a.seed - b.seed); let notes = []; if (!file && !until) try { notes = audit(); } catch (e) { console.log('The content check could not run: ' + e.message); }
  const r = report(runs, notes, Math.round((Date.now() - t) / 1000)); fs.writeFileSync(path.join(OUT, 'report.md'), r.text); fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ runs, notes }, null, 1)); console.log('\n' + r.text.split('\n## Speed')[0] + '\ndist/playtest/report.md has the rest.'); process.exit(r.hard.length ? 1 : 0);
}
module.exports = { playOne, audit, report, HARD }; if (require.main === module) main();
