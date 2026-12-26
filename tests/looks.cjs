// Can every look in src/styles draw every sign of every language? What its typefaces lack has to stand in `lacks`, so that the ones of game/theme.ts step in.
// Also: words must be easy to tell from what they stand on, in every look.
const fs = require('fs'), path = require('path'), os = require('os'), { signs, read } = require('../tools/letters.cjs'), ROOT = path.join(__dirname, '..'); let bad = 0;
const ok = (c, s) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad++; };
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), lum = (c) => rgb(c).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0), apart = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
(async () => {
  const out = path.join(os.tmpdir(), `looks-${process.pid}.cjs`); await require('esbuild').build({ stdin: { contents: `export { styles } from './src/styles/all'; export * as theme from './game/theme';`, resolveDir: ROOT, loader: 'ts' }, bundle: true, platform: 'node', outfile: out, logLevel: 'error', loader: { '.png': 'empty' }, banner: { js: 'globalThis.window ||= {};' }, plugins: [{ name: 'files', setup(q) { q.onResolve({ filter: /\.woff2$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path), namespace: 'font' })); q.onLoad({ filter: /.*/, namespace: 'font' }, (a) => ({ contents: `export default ${JSON.stringify(a.path)}` })); } }] });
  const { styles, theme } = require(out); fs.unlinkSync(out); const { packs } = await read(), used = new Set(Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')); for (const p of packs) for (const c of p.text) used.add(c);
  for (const s of styles) {
    const lack = new Set(); for (const k in s.fonts) { const own = signs(s.fonts[k][3]), house = signs(theme.FONTS[k][3]); for (const c of used) { const n = c.codePointAt(0); if (n > 32 && !own.has(n) && house.has(n)) lack.add(c); } }
    const miss = [...lack].filter((c) => !(s.lacks || '').includes(c)).join(''); ok(!miss, `${s.name}: every sign has a typeface${miss ? `. Add to lacks: ${miss}` : ''}`);
    const C = { INK: theme.INK, SOFT: theme.SOFT, PAPER: theme.PAPER, CREAM: theme.CREAM, DIM: theme.DIM, LAMP: theme.LAMP, GOOD: theme.GOOD, BAD: theme.BAD, ...s.colors }; const low = [['INK', 'PAPER', 7], ['SOFT', 'PAPER', 4], ['GOOD', 'PAPER', 3], ['BAD', 'PAPER', 3], ['CREAM', 'BOARD', 6], ['DIM', 'BOARD', 3.5], ['LAMP', 'BOARD', 4.5], ['PICKED', 'PICK', 3]].filter(([a, b, n]) => C[a][0] === '#' && C[b]?.[0] === '#' && apart(C[a], C[b]) < n).map(([a, b]) => `${a} on ${b} ${apart(C[a], C[b]).toFixed(1)}`); ok(!low.length, `${s.name}: words stand out ${low.join(', ')}`);
  }
  // a line such as '{a} and {b}' takes any text with an "and" in it: "Colors und sounds". The menus have to be translated whole
  const lang = require('../tools/lang.cjs'), L = lang.load(), menus = ['src/front', 'modules/building'].flatMap(lang.scan).flatMap(([, list]) => list).filter((t) => !t.includes('{')), mixed = [];
  for (const [id] of L.lang.all) if (id !== 'en') { L.setLang(id); for (const t of menus) if (lang.half(L, t)) mixed.push(`${id}: ${L.tr(t)}`); } ok(!mixed.length, `no text in the menus is half English ${mixed.slice(0, 12).join(' | ')}`);
  process.exit(bad ? 1 : 0);
})();
