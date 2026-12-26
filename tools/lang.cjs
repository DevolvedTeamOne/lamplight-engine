// Which texts have no translation yet, ready to be pasted into a language pack.
//   npm run lang                     how far every language is
//   npm run lang -- de               what German lacks in game/, and what the engine lacks
//   npm run lang -- de --play        opens the built game as well, walks through its screens and lists what still appeared in English
//   npm run lang -- de --file x.html     another build for --play
// It reads the texts out of the source, so it finds a few that no player ever sees. Leave those out.
const fs = require('fs'), path = require('path'), os = require('os'); const ROOT = path.join(__dirname, '..'), at = (...p) => path.join(ROOT, ...p);

/** Every text in a source file as it would be written as a key: `Take ${n} of ${name}` gives 'Take {a} of {b}'. */
function texts(s) {
  const out = []; let i = 0;
  const quoted = (q, j) => { let t = ''; for (; j < s.length && s[j] !== q && s[j] !== '\n'; j++) t += s[j] !== '\\' ? s[j] : s[++j] === 'n' ? '\n' : s[j]; return [t, j + 1]; };
  /** a template. The texts inside ${...} count as well */
  const template = (j) => { let t = '', n = 0; while (j < s.length && s[j] !== '`') { if (s[j] === '\\') { t += s[j + 1] === 'n' ? '\n' : s[j + 1]; j += 2; } else if (s[j] === '$' && s[j + 1] === '{') { j = code(j + 2, true); t += `{${String.fromCharCode(97 + n++ % 26)}}`; } else t += s[j++]; } out.push(t); return j + 1; };
  /** ordinary code: to the end of the file, or to the } that closes a ${ */
  function code(j, inner) {
    let deep = 0, before = '';
    while (j < s.length) {
      const c = s[j]; if (inner && c === '}' && !deep--) return j + 1; if (c === '{') deep += inner ? 1 : 0;
      if (c === '/' && s[j + 1] === '/') { while (j < s.length && s[j] !== '\n') j++; continue; } if (c === '/' && s[j + 1] === '*') { const e = s.indexOf('*/', j + 2); j = e < 0 ? s.length : e + 2; continue; }
      if (c === '/' && /[(,=:&|!?;{[]|^$/.test(before)) { let set = false; for (j++; j < s.length && s[j] !== '\n' && (s[j] !== '/' || set); j++) { if (s[j] === '\\') j++; else if (s[j] === '[') set = true; else if (s[j] === ']') set = false; } j++; before = '/x'; continue; }
      if (c === "'" || c === '"') { const [t, e] = quoted(c, j + 1); out.push(t); j = e; before = 'x'; continue; } if (c === '`') { j = template(j + 1); before = 'x'; continue; }
      if (/\S/.test(c)) before = c; j++;
    } return j;
  }
  code(i); return out;
}
/** Conversations and cutscenes are written as lines: who: text, [condition] who: text, > choice -> where. What the player reads of them. */
function spoken(t) { if (!t.includes('\n')) return [t]; const out = []; for (let l of t.split('\n')) { l = l.trim().replace(/^(\[[^\]]*\]\s*)+/, ''); const pick = /^>\s*(.+?)\s*->/.exec(l), say = /^[\w*. -]{1,24}:\s+(.+)$/.exec(l); if (pick) out.push(pick[1].replace(/\s#[\w-]+/g, '').trim()); else if (say) out.push(say[1].trim()); } return out; }
/** names of files, colours, shapes of furniture, ids and keys are not for reading */
const readable = (t) => /[A-Za-z]{2}/.test(t.replace(/\{\w+\}/g, '')) && (t.match(/[\d.#]/g) || []).length < t.length / 4 && t === t.trim() && !/^(#|rgba?\(|\.{0,2}\/|data:|https?:)|^[a-z][\w.:/-]*$|^[A-Z_0-9]+$|^[a-z]+[A-Z]\w*$|^(Key|Digit|Arrow|Shift|Control|Alt|Mouse|Num)[A-Z\d]\w*$|\.(ts|png|woff2|js|json|html)$|[<>=;]|px |^[.#|\w]+\||^[.(#]|[*+?[\]]\w|\w[*?] |^(\w+[_-]\w+)+$/.test(t) && !(/^[a-z]/.test(t) && !/\s/.test(t));
/** [file, texts] for all sources of a folder */
function scan(dir) { const out = [], walk = (d) => { for (const f of fs.readdirSync(at(d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = d + '/' + f.name; if (f.isDirectory()) { if (!['lang', 'letters', 'editor', 'devtools'].includes(f.name)) walk(p); } else if (/\.ts$/.test(f.name) && !/\.gen\.ts$|^(test|check)\.ts$|glsl|^lang\.ts$/.test(f.name)) { const list = f.name === 'binds.ts' ? [] : [...new Set(texts(fs.readFileSync(at(p), 'utf8').replace(/new Error\((`[^`]*`|'[^'\n]*')/g, '')).flatMap(spoken).filter(readable))]; if (list.length) out.push([p, list]); } } }; if (fs.existsSync(at(dir))) walk(dir); return out; }

/** src/lang.ts with every pack in it */
function load() {
  const out = path.join(os.tmpdir(), `lang-${process.pid}.cjs`), game = fs.existsSync(at('game/lang/all.ts'));
  require('esbuild').buildSync({ stdin: { contents: `export * from './src/lang'; import a from './src/lang/all'; ${game ? "import b from './game/lang/all';" : 'const b = [];'} import { addLang } from './src/lang'; addLang(...a, ...b);`, resolveDir: ROOT, loader: 'ts' }, bundle: true, platform: 'node', outfile: out, loader: { '.woff2': 'empty' }, logLevel: 'error' });
  try { return require(out); } finally { fs.unlinkSync(out); }
}
/** the fixed ends of texts such as '{a} of Embers'. A game builds names from them, so they are no texts of their own */
const ends = new Map(), parts = (L) => { const p = L.lang.pack; if (!ends.has(p)) ends.set(p, new Set(Object.keys(p.words).filter((k) => /\{\w+\}/.test(k)).map((k) => k.replace(/^\{\w+\} | \{\w+\}$/g, '')))); return ends.get(p); };
/** the words a pack writes with */
const own = new Map(), words = (t) => t.toLowerCase().match(/\p{Script=Latin}{4,}/gu) || [], writes = (L) => { const p = L.lang.pack; if (!own.has(p)) own.set(p, new Set(Object.values(p.words).flatMap(words))); return own.get(p); };
/** a general line such as '{a} and {b}' takes any text with an "and" in it, and leaves the parts in English: "Colors und sounds". Such a text is missing too */
const half = (L, q) => { if (q in L.lang.pack.words) return false; const r = L.tr(q), said = new Set(words(r)); return r !== q && words(q).some((w) => said.has(w) && !writes(L).has(w)); };
/** a text with holes is there if it is there with a number or with a word in them. tr() remembers its answers and notes a missing text once, so nothing is cleared in between */
const lacks = (L, t) => !parts(L).has(t) && ['7', 'Qx'].every((v) => { const q = t.replace(/\{\w+\}/g, v); L.tr(q); return L.lang.missing.has(q) || half(L, q); });
const line = (t) => `    ${JSON.stringify(t).replace(/^"|"$/g, "'").replace(/\\"/g, '"').replace(/(?<=.)'(?=.)/g, "\\'")}: '',`;
module.exports = { texts, spoken, readable, scan, load, lacks, half, line };

/** walks through the screens of the built game and gives back what appeared in English */
async function play(id, file) {
  const { open } = require('../tests/browser.cjs'), b = await open(1280, 720, file);
  try {
    return await b.ev((id) => {
      const see = (f) => { try { ui.closeAll(); f(); step(3); } catch { /* a screen this game does not have */ } }; g.settings.lang = id; api.settings(); api.newGame(); for (let i = 0; i < 30 && ui.screen; i++) { inp.taps.add('Enter'); step(20); } step(30);
      for (const k of ['pause', 'settings', 'controls', 'credits', 'bagOpen', 'bench', 'camp', 'skills', 'map']) see(() => ui[k]()); for (let i = 0; i < 6; i++) see(() => { ui.pause(); step(1); ui.settings(); ui.screen.tab = i; }); const rows = () => g.menuRows.flatMap((f) => f()); for (let i = 0; i < rows().length; i++) see(() => rows()[i][2]());
      return [...lang.missing];
    }, id);
  } finally { await b.browser.close(); }
}
if (require.main === module) (async () => {
  process.stdout.on('error', () => process.exit(0)); // the reader has seen enough: npm run lang -- de | head
  const args = process.argv.slice(2), file = args.includes('--file') ? path.resolve(args[args.indexOf('--file') + 1]) : undefined, id = args.find((a, i) => a[0] !== '-' && args[i - 1] !== '--file'), L = load(), all = L.lang.all.filter(([k]) => k !== 'en');
  const parts = [['game/lang', scan('game')], ['src/lang', [...scan('src'), ...scan('modules')]]], open = (k) => { L.setLang(k); return parts.map(([where, files]) => [where, files.map(([f, list]) => [f, list.filter((t) => lacks(L, t))]).filter(([, l]) => l.length)]); }, count = (files) => files.reduce((n, [, l]) => n + l.length, 0);
  if (!id) { for (const [k, name] of all) { const [a, b] = open(k).map(([, f]) => count(f)); console.log(`${k.padEnd(8)} ${name.padEnd(20)} the game may lack ${String(a).padStart(4)} texts, the engine ${b}`); } console.log('\nnpm run lang -- ' + (all[0]?.[0] || 'de') + ' lists them. Some of them are never shown to a player.'); return; }
  if (!all.some(([k]) => k === id)) { console.error(`There is no language "${id}" yet. There are: ${all.map(([k]) => k).join(', ')}. src/lang/README.md says how to add one.`); process.exit(1); }
  for (const [where, files] of open(id)) { console.log(`\n// ---------- ${where}/${id}.ts: ${count(files)} texts`); for (const [f, list] of files) console.log(`    // ${f}\n${list.map(line).join('\n')}`); }
  if (args.includes('--play')) { const list = await play(id, file); console.log(`\n// ---------- seen in the game: ${list.length}\n${list.map(line).join('\n')}`); }
})().catch((e) => { console.error(e); process.exit(1); });
