// Look at a map without starting the game, and hear what is wrong with it.
//   node tools/map.cjs examples/towns/map.ts                     the whole map to dist/map.png, a list of what is on it, and all checks
//   node tools/map.cjs game/map.ts --at 1000,1000,300 --px 3     300 x 300 m around a point, 3 pixels for a metre
//   --out file.png   --town id   a town with some land around it   --quick   no checks
//   node tools/map.cjs game/world.json                          a map file from the editor or from tools/world.cjs
// The file has to export `land`. When it also exports `map` (from modules/towns), buildings and streets are counted too.
const esbuild = require('esbuild'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), args = process.argv.slice(2), opt = (n) => { const i = args.indexOf('--' + n); return i < 0 ? null : args[i + 1]; }, file = args[0] && !args[0].startsWith('--') ? args[0] : 'game/map.ts';
/** a PNG from RGB bytes */
function png(w, h, data) {
  const row = w * 3, raw = Buffer.alloc((row + 1) * h); for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * row, row).copy(raw, y * (row + 1) + 1);
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(zlib.crc32(b) >>> 0, b.length + 4); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
exports.png = png; if (require.main === module) look();
function look() {
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'map-')), out = path.join(tmp, 'map.cjs'), from = path.resolve(file);
try {
  esbuild.buildSync({ stdin: { contents: `${/\.json$/.test(from) ? `import doc from ${JSON.stringify(from)}; import { landOf } from './modules/towns/index'; ${fs.existsSync(path.join(ROOT, 'modules/worldgen/props.ts')) ? "import './modules/worldgen/props';" : ''} const map = landOf(doc as any); export const made = { map, land: map.land };` : `export * as made from ${JSON.stringify(from)};`} export { checkMap } from './modules/towns/check'; export { picture } from './modules/towns/picture';`, resolveDir: ROOT, loader: 'ts' }, bundle: true, platform: 'node', outfile: out, loader: { '.woff2': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' }, logLevel: 'error' });
  let t = Date.now(); const { made, checkMap, picture } = require(out), { land, map } = made, S = land.N * 64; console.log(`${file}: ${S} x ${S} m, laid out in ${Date.now() - t} ms`);
  if (map) { const n = {}; for (const b of map.buildings) { const k = b.town || 'country'; (n[k] ||= {})[b.kind] = (n[k][b.kind] || 0) + 1; } for (const k in n) console.log(`  ${k}: ${Object.values(n[k]).reduce((a, b) => a + b)} buildings (${Object.entries(n[k]).sort((a, b) => b[1] - a[1]).map((e) => e.join(' ')).join(', ')})`); console.log(`  ${map.streets.length} streets, ${map.nodes.length} crossings and ends, ${map.sites.length} landmarks and places: ${map.sites.map((s) => s.id).join(' ')}`); for (const m of map.notes || []) console.log('  NOTE ' + m); }
  let [x, y, w] = [0, 0, S]; const town = opt('town') && map?.doc.towns.find((q) => q.id === opt('town')); if (opt('town') && !town) throw new Error('No town called ' + opt('town')); if (town) { w = town.r * 2 + 90; x = town.x - w / 2; y = town.y - w / 2; } if (opt('at')) { const [cx, cy, s = 256] = opt('at').split(',').map(Number); w = s; x = cx - s / 2; y = cy - s / 2; }
  const px = +(opt('px') || (w > 2400 ? 1600 / w : w > 700 ? 1 : 3)), to = path.resolve(opt('out') || path.join(ROOT, 'dist/map.png')), p = picture(land, x, y, w, w, px); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, png(p.w, p.h, p.data)); console.log(`  picture: ${to}, ${p.w} x ${p.h}`);
  if (!args.includes('--quick')) { t = Date.now(); const bad = checkMap(land); for (const m of bad) console.log('  WRONG ' + m); console.log(bad.length ? `  ${bad.length} things to fix` : `  every door, landmark and place can be reached on foot (checked in ${Date.now() - t} ms)`); process.exitCode = bad.length ? 1 : 0; }
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
