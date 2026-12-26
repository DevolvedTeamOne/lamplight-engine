// Letters the game's typefaces do not have. For every language in src/lang and game/lang this finds the signs that game/theme.ts cannot draw,
// cuts them out of an open pixel font and writes fonts/letters/<id>-<typeface>.woff2 and src/lang/letters/<id>.gen.ts.
//   node tools/letters.cjs            all languages
//   node tools/letters.cjs ja         one
//   node tools/letters.cjs --check    only says what is missing, writes nothing
// Writing needs the fonts and a cutter, which are not part of the engine:
//   npm install --no-save subset-font @fontsource/zilla-slab @fontsource/tiny5 @fontsource/jersey-20 @fontsource/fusion-pixel-12px-proportional-{sc,jp,kr} @fontsource/fusion-pixel-8px-proportional-{sc,jp,kr}
const fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os'); const ROOT = path.join(__dirname, '..'), at = (...p) => path.join(ROOT, ...p);

/** every sign a woff2 file can draw, read from its cmap table */
function signs(file) {
  const b = fs.readFileSync(file), TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB']; let p = 48, off = 0, cmap = -1; const len = () => { let v = 0; for (let i = 0; i < 5; i++) { const c = b[p++]; v = (v << 7) | (c & 127); if (!(c & 128)) break; } return v; };
  for (let i = 0, n = b.readUInt16BE(12); i < n; i++) { const f = b[p++], k = f & 63; let tag = TAGS[k]; if (k === 63) { tag = b.toString('latin1', p, p + 4); p += 4; } const v = f >> 6, orig = len(), size = (tag === 'glyf' || tag === 'loca' ? v !== 3 : v !== 0) ? len() : orig; if (tag === 'cmap') cmap = off; off += size; }
  const d = zlib.brotliDecompressSync(b.subarray(p, p + b.readUInt32BE(20))), out = new Set(), n = d.readUInt16BE(cmap + 2);
  for (let i = 0; i < n; i++) { const t = cmap + d.readUInt32BE(cmap + 4 + i * 8 + 4), f = d.readUInt16BE(t);
    if (f === 12) for (let j = 0, m = d.readUInt32BE(t + 12); j < m; j++) { const a = d.readUInt32BE(t + 16 + j * 12), z = d.readUInt32BE(t + 20 + j * 12); for (let c = a; c <= z; c++) out.add(c); }
    if (f === 4) { const m = d.readUInt16BE(t + 6) / 2, end = t + 14, st = end + m * 2 + 2, dl = st + m * 2, ro = dl + m * 2; for (let j = 0; j < m; j++) { const z = d.readUInt16BE(end + j * 2), a = d.readUInt16BE(st + j * 2), r = d.readUInt16BE(ro + j * 2); for (let c = a; c <= z && c < 65535; c++) { const g = r ? d.readUInt16BE(ro + j * 2 + r + (c - a) * 2) : (c + d.readInt16BE(dl + j * 2)) & 65535; if (g) out.add(c); } } } }
  return out;
}
/** the packs as the game sees them, letters included, and the typefaces of theme.ts as files */
async function read() {
  const out = path.join(os.tmpdir(), `letters-${process.pid}.cjs`), dirs = ['src/lang', 'game/lang'].filter((d) => fs.existsSync(at(d))), files = dirs.flatMap((d) => fs.readdirSync(at(d)).filter((f) => /\.ts$/.test(f) && !/^all\.ts$/.test(f)).map((f) => d + '/' + f));
  await require('esbuild').build({ stdin: { contents: files.map((f, i) => `import * as p${i} from './${f}';`).join('\n') + `\nimport { FONTS } from './game/theme'; export const packs = [${files.map((_, i) => `...Object.values(p${i})`).join()}], fonts = FONTS;`, resolveDir: ROOT, loader: 'ts' }, bundle: true, platform: 'node', outfile: out, logLevel: 'error', loader: { '.png': 'empty' }, plugins: [{ name: 'files', setup(q) { q.onResolve({ filter: /\.woff2$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path), namespace: 'font' })); q.onLoad({ filter: /.*/, namespace: 'font' }, (a) => ({ contents: `export default ${JSON.stringify(a.path)}` })); q.onResolve({ filter: /\.gen$/ }, (a) => (fs.existsSync(path.resolve(a.resolveDir, a.path + '.ts')) ? undefined : { path: a.path, namespace: 'none' })); q.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export default undefined' })); } }] });
  const m = require(out); fs.unlinkSync(out); const packs = new Map(); for (const p of m.packs) { if (!p?.words) continue; const o = packs.get(p.id) || { id: p.id, text: '', letters: undefined }; o.letters ||= p.letters; o.text += p.name + Object.values(p.words).map((w) => (typeof w === 'string' ? w.replace(/\{\w+(?::([^}]*))?\}/g, '$1') : String(w))).join(''); packs.set(p.id, o); } return { packs: [...packs.values()], fonts: m.fonts };
}
/** what a language still cannot draw: [typeface, signs] */
function lacking(pack, fonts, own = pack.letters) { const out = []; for (const k of ['body', 'head', 'tiny', 'big']) { const have = signs(fonts[k][3]), more = own?.files[k] ? signs(own.files[k][0]) : new Set(), odd = new Set(own ? [...own.chars] : []); const need = [...new Set(pack.text)].filter((c) => c > ' ' && c !== '|' && !have.has(c.codePointAt(0)) && !(odd.has(c) && more.has(c.codePointAt(0)))); if (need.length) out.push([k, need.sort().join('')]); } return out; }
module.exports = { signs, read, lacking };

// ---------- where letters come from ----------
const EAST = { ja: 'jp', ko: 'kr' }, pixel = (px, id) => [`@fontsource/fusion-pixel-${px}px-proportional-${EAST[id] || 'sc'}`, `fusion-pixel-${px}px-proportional-${EAST[id] || 'sc'}-latin-400-normal`];
/** the same family first, then a pixel font that has nearly every script: [package, file, size, baseline, struck twice to look bold] */
const SOURCES = { body: (id) => [['@fontsource/zilla-slab', 'zilla-slab-latin-ext-600-normal', 14, 11], [...pixel(12, id), 12, 11]], head: (id) => [['@fontsource/zilla-slab', 'zilla-slab-latin-ext-700-normal', 18, 14], [...pixel(12, id), 12, 13, true]], tiny: (id) => [...['latin-ext', 'cyrillic', 'cyrillic-ext', 'greek', 'vietnamese'].map((s) => ['@fontsource/tiny5', `tiny5-${s}-400-normal`, 8, 7]), [...pixel(8, id), 8, 7]], big: (id) => [['@fontsource/jersey-20', 'jersey-20-latin-ext-400-normal', 30, 22], [...pixel(12, id), 24, 22]] };
/** The license of Fusion Pixel keeps its name for the whole font, so a cut one gets another. The notice of its author stays */
function rename(b) { for (const [a, z] of [['Fusion Pixel ', 'Retro Extras '], ['Fusion-Pixel-', 'Retro-Extras-']]) for (const code of [(s) => Buffer.from(s, 'latin1'), (s) => Buffer.from(s, 'utf16le').swap16()]) for (const px of ['8px', '12px']) { const from = code(a + px), to = code(z + px); for (let i = b.indexOf(from); i >= 0; i = b.indexOf(from, i)) to.copy(b, i); } return b; }
async function write(pack, fonts) {
  const need = new Map(), odd = new Set(); for (const [k, s] of lacking(pack, fonts, null)) { need.set(k, s); for (const c of s) odd.add(c); } if (!odd.size) return console.log(`${pack.id}: the game's own letters are enough`);
  const cut = require('subset-font'), files = [], bold = []; let bytes = 0; fs.mkdirSync(at('fonts/letters'), { recursive: true }); fs.mkdirSync(at('src/lang/letters'), { recursive: true });
  // a sign one typeface lacks is taken from the other font in all of them, so a word never changes its look halfway
  for (const k of ['body', 'head', 'tiny', 'big']) { const all = [...odd]; let done = false; for (const [pkg, file, size, base, twice] of SOURCES[k](pack.id)) { const f = path.join(path.dirname(require.resolve(pkg + '/package.json', { paths: [ROOT] })), 'files', file + '.woff2'), have = signs(f), lack = all.filter((c) => !have.has(c.codePointAt(0))); if (lack.length && !file.startsWith('fusion')) continue; if (lack.length) console.log(`${pack.id}: ${file} has no ${lack.join('')}`); const buf = await cut(rename(await require('fontverter').convert(fs.readFileSync(f), 'truetype')), all.join('') + ' ', { targetFormat: 'woff2' }), out = `fonts/letters/${pack.id}-${k}.woff2`; if (k === 'big' && files.some((q) => q[0] === 'body' && q[4] === file)) files.push([k, files.find((q) => q[0] === 'body')[1], size, base, file]); else if (k === 'head' && files.some((q) => q[4] === file)) files.push([k, files.find((q) => q[4] === file)[1], size, base, file]); else { fs.writeFileSync(at(out), buf); bytes += buf.length; files.push([k, out, size, base, file]); } if (twice) bold.push(k); done = true; break; } if (!done) throw new Error(`no font for ${k}`); }
  const names = [...new Set(files.map((q) => q[1]))]; files.push(['logo', files.find((q) => q[0] === 'big')[1], files.find((q) => q[0] === 'big')[2] * 2, 44]);
  fs.writeFileSync(at(`src/lang/letters/${pack.id}.gen.ts`), `// Written by tools/letters.cjs from the words of this language. Do not change it by hand.\nimport type { Letters } from '../../lang';\n${names.map((f, i) => `import f${i} from '../../../${f}';`).join('\n')}\n\nconst letters: Letters = {\n  chars: ${JSON.stringify([...odd].sort().join(''))},\n${bold.length ? `  bold: ${JSON.stringify(bold)},\n` : ''}  files: { ${files.map(([k, f, s, b]) => `${k}: [f${names.indexOf(f)}, ${s}, ${b}]`).join(', ')} },\n};\nexport default letters;\n`);
  console.log(`${pack.id}: ${odd.size} letters, ${Math.round(bytes / 1024)} KB`);
}
if (require.main === module) (async () => {
  if (process.argv.includes('--check') && !/addLang\(/.test(fs.readFileSync(at('game/main.ts'), 'utf8'))) return console.log('This game is in English only.');
  const args = process.argv.slice(2), only = args.filter((a) => a[0] !== '-'), { packs, fonts } = await read(); let bad = 0;
  for (const p of packs) { if (only.length && !only.includes(p.id)) continue; if (!args.includes('--check')) { await write(p, fonts); continue; } for (const [k, s] of lacking(p, fonts)) { bad++; console.log(`${p.id}: ${k} cannot draw ${s.slice(0, 80)}`); } }
  if (args.includes('--check')) { console.log(bad ? 'Run: node tools/letters.cjs' : 'Every language can be drawn.'); process.exit(bad ? 1 : 0); }
})().catch((e) => { console.error(e.code === 'MODULE_NOT_FOUND' ? e.message.split('\n')[0] + '\nThe first lines of tools/letters.cjs say what to install.' : e); process.exit(1); });
