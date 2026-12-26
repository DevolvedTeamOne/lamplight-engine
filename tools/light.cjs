// The lighting of this version beside that of another one, on the same scenes.
//   npm run light                              dist/light/index.html: main on the left, what is in this folder on the right
//   npm run light -- --old v1.4.0              another version on the left: any branch, tag or commit
//   npm run light -- --new some-branch         and on the right
//   npm run light -- --shots                   pictures of every scene as well, dist/light/shots/<scene>.png, old above new
//   npm run light -- --shots neon fire         only these scenes. --hour 6 sets the clock
//   npm run light -- --time                    what a frame costs here, in turn. Without a graphics card that is a software one, so only the direction counts
// Open the page on the computer the game is for: it measures the real card by itself.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'), { open } = require('../tests/browser.cjs');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'dist/light'), read = (f) => fs.readFileSync(path.join(__dirname, 'light', f), 'utf8'), close = (s) => s.replace(/<\/script/g, '<\\/script');
const argv = process.argv.slice(2), opt = {}, only = []; for (let i = 0; i < argv.length; i++) if (['--old', '--new', '--hour'].includes(argv[i])) opt[argv[i].slice(2)] = argv[++i]; else if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = true; else only.push(argv[i]);
const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28 });

/** the game of a version as one page; '' is this folder as it is */
function build(ref) {
  let dir = ROOT, tmp = ''; if (ref) { dir = tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'light-')); execFileSync('tar', ['-x', '-C', tmp], { input: git('archive', ref) }); fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmp, 'node_modules')); }
  try { execFileSync(process.execPath, [path.join(dir, 'build.cjs')], { cwd: dir }); return fs.readFileSync(path.join(dir, 'dist/index.html'), 'utf8'); } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
}
/** the game with the scenes inside, and with a store of its own, so that it never touches a real save */
function side(html, name) {
  const first = close(fs.readFileSync(path.join(__dirname, 'bench/before.js'), 'utf8').replace("'bench.'", `'light.${name}.'`)), last = close(`const SIDE = '${name}';\n${read('scenes.js')}\n${read('frame.js')}`), cut = html.lastIndexOf('</body>');
  return html.slice(0, cut).replace('<canvas', () => `<script>${first}</script><canvas`) + `<script>${last}</script>` + html.slice(cut);
}
const label = (ref) => (ref ? git('log', '-1', '--format=%h', ref).toString().trim() : 'this folder');

async function shots(files) {
  const dir = path.join(OUT, 'shots'); fs.mkdirSync(dir, { recursive: true }); const pics = {}, one = async (s) => {
    const b = await open(1280, 720, files[s]); await b.page.waitForFunction('window.lightScenes'); const ids = await b.ev(() => lightScenes.scenes.map((s) => s.id));
    for (const id of ids) { if (only.length && !only.includes(id)) continue; await b.ev(([id, h]) => { lightScenes.open(id, 4); if (h !== undefined) lightScenes.hour = +h; for (let i = 0; i < 45; i++) lightScenes.tick(1 / 60, false); lightScenes.tick(1 / 60); }, [id, opt.hour]); (pics[id] ||= {})[s] = path.join(dir, `${id}-${s}.png`); await b.page.screenshot({ path: pics[id][s] }); }
    const errs = [...b.log, ...Object.entries(await b.ev(() => window.g?.errs || {})).map((e) => e.join(': '))]; if (errs.length) console.log(s + ' logged: ' + errs.slice(0, 4).join('\n')); await b.browser.close();
  }; await Promise.all(['old', 'new'].map(one));
  console.log(`${Object.keys(pics).length} scenes, old and new, in dist/light/shots`);
}
const mid = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
async function times(files) {
  const tab = {}; for (const s of ['old', 'new']) { tab[s] = await open(1280, 720, files[s]); await tab[s].page.waitForFunction('window.lightScenes'); }
  const ids = (await tab.old.ev(() => lightScenes.scenes.map((s) => s.id))).filter((i) => !only.length || only.includes(i)); console.log('\nMilliseconds for a whole frame, ' + (await tab.new.ev(() => gfx.card)) + '\n'); console.log('scene'.padEnd(10) + 'old'.padStart(8) + 'new'.padStart(8) + 'change'.padStart(9));
  for (const id of ids) { const T = { old: [], new: [] }; for (const s of ['old', 'new']) await tab[s].ev((id) => lightScenes.open(id, 4), id); for (let r = 0; r < 4; r++) for (const s of r & 1 ? ['new', 'old'] : ['old', 'new']) T[s].push(...await tab[s].ev(() => { const gl = gfx.gl, px = new Uint8Array(4), out = [], one = () => { lightScenes.tick(1 / 60); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; one(); for (let i = 0; i < 6; i++) { const a = performance.now(); one(); one(); out.push((performance.now() - a) / 2); } return out; })); const a = mid(T.old), b = mid(T.new); console.log(id.padEnd(10) + a.toFixed(1).padStart(8) + b.toFixed(1).padStart(8) + ((b / a - 1) * 100).toFixed(0).padStart(8) + '%'); }
  for (const s of ['old', 'new']) await tab[s].browser.close();
}
async function main() {
  const refs = { old: opt.old || 'origin/main', new: opt.new || '' }; fs.mkdirSync(OUT, { recursive: true }); const files = {}, names = {};
  for (const s of ['old', 'new']) { files[s] = path.join(OUT, s + '.html'); names[s] = label(refs[s]); fs.writeFileSync(files[s], side(build(refs[s]), s)); }
  fs.writeFileSync(path.join(OUT, 'index.html'), read('page.html').replace('/*NAMES*/', () => 'const NAMES = ' + JSON.stringify(names) + ';')); console.log(`dist/light/index.html: ${names.old} beside ${names.new}`);
  if (opt.shots) await shots(files); if (opt.time) await times(files);
}
module.exports = { side }; if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
