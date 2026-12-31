// node build.cjs            one playable file, dist/index.html
// node build.cjs --watch    rebuild when a source file changes
// node build.cjs --serve    the same, and http://localhost:8000 shows the game and reloads after every change (npm run dev)
// node build.cjs examples/towns   an example instead of the game: its main.ts becomes dist/towns.html. A file it has under the same name as one
//                           in game/ takes that one's place, for the engine too: examples/x/theme.ts is then the theme. All others come from game/
// node build.cjs modules/editor examples/towns   the map editor with the things, foes and looks of that example: dist/towns-editor.html
// The page takes its name from "productName" in package.json and its icon from icon.png.
// Recordings packed by modules/sound/tools/pack.mjs are put inside the same file, so it still plays by double click.
const esbuild = require('esbuild'), fs = require('fs'), path = require('path');
const at = (p) => path.join(__dirname, p), [FROM, FOR] = require.main === module ? process.argv.slice(2).filter((a) => !a.startsWith('--')) : [], NAME = FROM ? (FOR ? path.basename(path.resolve(FOR)) + '-' : '') + path.basename(path.resolve(FROM)) + '.html' : 'index.html', OUT = at('dist/' + NAME), PACKS = at('modules/sound/packs'), has = (f) => process.argv.includes(f);
const text = (p) => (fs.existsSync(at(p)) ? fs.readFileSync(at(p), 'utf8').replace(/\r\n/g, '\n').trim() : ''), html = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** what has to travel with every copy of the page: the licenses of the engine and of the typefaces */
exports.licenses = () => [text('LICENSE') && 'The game\n\n' + text('LICENSE'), text('ENGINE_LICENSE') && 'The engine\n\n' + text('ENGINE_LICENSE'), text('fonts/LICENSES.txt')].filter(Boolean).join('\n\n\n') + '\n';
/** the whole page around the game's code */
const page = exports.page = (code, head = '') => {
  const close = (s) => s.replace(/<\/script/g, '<\\/script'), packs = fs.existsSync(PACKS) ? fs.readdirSync(PACKS).filter((f) => f.endsWith('.js')).sort() : [], icon = fs.existsSync(at('icon.png')) ? `<link rel="icon" href="data:image/png;base64,${fs.readFileSync(at('icon.png')).toString('base64')}">` : '';
  const { productName, name } = JSON.parse(text('package.json')), theme = FROM && path.resolve(FROM, 'theme.ts'), title = theme && fs.existsSync(theme) && /\bTITLE = (\[[^\]]*\])/.exec(fs.readFileSync(theme, 'utf8')); // an example is called what its own theme.ts says
  return text('shell.html').replace(/<!--NAME-->/g, () => html(title ? [...title[1].matchAll(/'([^']*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2]).join(' ') : productName || name)).replace('<!--HEAD-->', () => icon + head).replace('<!--LICENSES-->', () => '<!--\n' + exports.licenses().replace(/--+/g, '==') + '-->')
    .replace('<!--PACKS-->', () => packs.map((f) => `<script>${close(fs.readFileSync(path.join(PACKS, f), 'utf8'))}</script>`).join('\n')).replace('/*GAME*/', () => close(code));
};
const options = exports.options = { entryPoints: [FROM ? path.resolve(FROM, 'main.ts') : at('game/main.ts')], bundle: true, write: false, format: 'iife', target: 'es2022', loader: { '.woff2': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' }, charset: 'utf8', logLevel: 'error', legalComments: 'none', define: { DEV: 'true' }, absWorkingDir: __dirname };
/** lets the files of an example stand in for those of game/. Such a file can still import the one it replaces, and add to it */
const stand = FROM && { name: 'stand', setup(b) {
  const dir = path.resolve(FOR || FROM), game = at('game');
  b.onResolve({ filter: /^\.\.?\// }, (a) => {
    const to = path.resolve(a.resolveDir, a.path), rel = path.relative(game, to); if (rel.startsWith('..') || path.isAbsolute(rel)) return;
    const mine = ['.ts', '/index.ts', ''].map((e) => path.join(dir, rel) + e).find((f) => fs.existsSync(f) && fs.statSync(f).isFile()); if (mine && mine !== a.importer) return { path: mine };
  });
} };
if (stand) options.plugins = [stand];
function write(code, head) { const s = page(code, head); fs.mkdirSync(at('dist'), { recursive: true }); fs.writeFileSync(OUT, s); console.log('dist/' + NAME, Math.round(Buffer.byteLength(s) / 1024) + ' KB'); }

/** a small server for this computer only. The page asks it to be told about new builds */
function serve(port, open = new Set()) {
  require('http').createServer((q, r) => {
    if (q.url === '/built') { r.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }); r.write('\n'); open.add(r); q.on('close', () => open.delete(r)); return; }
    if (!/^\/(index\.html)?(\?.*)?$/.test(q.url) || !fs.existsSync(OUT)) { r.writeHead(404); r.end('Not here'); return; } r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); fs.createReadStream(OUT).pipe(r);
  }).on('error', (e) => { if (e.code !== 'EADDRINUSE' || port > 8020) throw e; serve(port + 1, open); }).listen(port, '127.0.0.1', () => console.log(`Play at http://localhost:${port}  (Ctrl+C stops)`));
  return () => { for (const r of open) r.write('data: new\n\n'); };
}
if (require.main === module) {
  if (has('--watch') || has('--serve')) {
    const tell = has('--serve') ? serve(8000) : () => {}, head = has('--serve') ? '<script>new EventSource("/built").onmessage=()=>location.reload()</script>' : '';
    esbuild.context({ ...options, plugins: [...(options.plugins || []), { name: 'page', setup(b) { b.onEnd((r) => { if (r.errors.length) return; write(r.outputFiles[0].text, head); tell(); }); } }] }).then((c) => c.watch());
  } else esbuild.build(options).then((r) => write(r.outputFiles[0].text), () => process.exit(1));
}
