// Languages. The engine and every module write plain English. A language pack maps those English texts to its own, and pix.ts asks
// tr() for every text it measures, wraps or draws. So a module needs nothing special to be translated. README.md in src/lang says how to write a pack.

export interface Pack {
  /** as the browser writes it: 'de', 'pt-BR', 'zh-Hans' */ id: string;
  /** the language's own name for itself */ name: string;
  /** English text to translated text. {n} or {v} in a key stands for a number, any other {word} for a text, which is translated as well.
   * '{n} {n:hour|hours}' picks the form for the number, in the order one, two, few, many, other, without the ones the language does not have.
   * A function gets the numbers and texts, for anything else */
  words: Record<string, string | ((v: Record<string, string>) => string)>;
  /** 18:30 instead of 6:30 pm */ clock24?: boolean;
  /** keep the capitals of a word that English writes small in the middle of a sentence, as German does with nouns */ capitals?: boolean;
  /** letters the game's own typefaces do not have, written by tools/letters.cjs */ letters?: Letters;
}
/** chars: what the files hold. Then for each typeface of game/theme.ts: file, size, baseline */
export interface Letters { chars: string; bold?: string[]; files: Record<string, [string, number, number]> }

type Pattern = { /** only signs between the holes, as in '{a}, {b}': it counts when every part is known, or any sentence with a comma would fit */ list: boolean; re: RegExp; names: string[]; to: string | ((v: Record<string, string>) => string); size: number };
const ENGLISH: Pack = { id: 'en', name: 'English', words: {} };
const packs = new Map<string, Pack>([['en', ENGLISH]]), heard = new Set<(p: Pack) => void>();
let now: Pack = ENGLISH, exact = new Map<string, any>(), small = new Map<string, string>(), patterns: Pattern[] = [], known = new Map<string, string>(), ready = new Set<string>();

export const lang = {
  /** the language in use */ get id() { return now.id; }, get pack() { return now; },
  /** every language there is: [id, name] */ get all(): [string, string][] { return [...packs.values()].map((p) => [p.id, p.name]); },
  /** texts that were shown and have no translation, for `npm run lang` */ missing: new Set<string>(),
};
/** Adds a language, or more words to one that is there: the engine brings its own words, and a game adds those for its content. */
export function addLang(...list: Pack[]) { for (const p of list) { const o = packs.get(p.id); packs.set(p.id, o ? { ...o, ...p, name: p.name || o.name, letters: p.letters || o.letters, words: { ...o.words, ...p.words } } : p); } if (packs.get(now.id) !== now) use(packs.get(now.id)!); }
/** Runs whenever the language changes. */
export const onLang = (f: (p: Pack) => void) => { heard.add(f); };
/** Changes the language. An unknown one is English. */
export function setLang(id: string) { const p = packs.get(id) || ENGLISH; if (p !== now) use(p); }
/** The best language there is for what the browser asks for, such as 'pt' for somebody with 'pt-PT'. */
export function guessLang(wanted: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages || [navigator.language]): string {
  const ids = [...packs.keys()], root = (s: string) => s.toLowerCase().split('-')[0];
  for (const w of wanted) { const k = w.toLowerCase(), hit = ids.find((q) => q.toLowerCase() === k) || (/^zh-(tw|hk|mo|hant)/.test(k) ? ids.find((q) => q === 'zh-Hant') : ids.find((q) => root(q) === root(k))); if (hit) return hit; } return 'en';
}
function use(p: Pack) {
  now = p; rules = null; exact = new Map(); small = new Map(); patterns = []; known = new Map(); ready = new Set(); lang.missing.clear();
  for (const k in p.words) {
    const to = p.words[k]; if (!/\{\w+\}/.test(k)) { exact.set(k, to); if (typeof to === 'string' && !small.has(k.toLowerCase())) small.set(k.toLowerCase(), to); continue; }
    const names: string[] = [], re = k.split(/(\{\w+\})/).map((q) => { const m = /^\{(\w+)\}$/.exec(q); if (!m) return q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); names.push(m[1]); return /^[nmv]\d?$/.test(m[1]) ? '([+-]?\\d[\\d.,:]*)' : '(.+?)'; }).join('');
    patterns.push({ list: !/\p{L}/u.test(k.replace(/\{\w+\}/g, '')), re: new RegExp('^' + re + '$', 'is'), names, to, size: k.replace(/\{\w+\}/g, '').length * 100 - names.length });
  }
  patterns.sort((a, b) => b.size - a.size); for (const f of heard) f(p);
}
const FORMS = ['zero', 'one', 'two', 'few', 'many', 'other']; let rules: Intl.PluralRules | null = null;
/** '1' and 'час|часа|часов' gives 'час' */
function plural(n: string, forms: string[]) { rules ||= new Intl.PluralRules(now.id); const have = rules.resolvedOptions().pluralCategories.slice().sort((a, b) => FORMS.indexOf(a) - FORMS.indexOf(b)); return forms[Math.min(forms.length - 1, have.indexOf(rules.select(Math.abs(parseFloat(n) || 0))))] ?? ''; }
const fill = (to: string, v: Record<string, string>) => to.replace(/\{(\w+)(?::([^}]*))?\}/g, (_, n, f) => (f === undefined ? v[n] ?? '' : plural(v[n], f.split('|'))));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function find(s: string, deep: number): string | null {
  const e = exact.get(s); if (e !== undefined) return typeof e === 'string' ? e : e({});
  const o = small.get(s.toLowerCase()); if (o !== undefined) return s === s.toLowerCase() ? (now.capitals ? o : o.toLowerCase()) : s === capital(s) ? capital(o) : o;
  for (const q of patterns) { const m = q.re.exec(s); if (!m) continue; const v: Record<string, string> = {}; let half = false;
    q.names.forEach((n, i) => { const w = m[i + 1]; if (half) return; if (!/[^\d.,:+-]/.test(w) || deep > 6) v[n] = w; else { const r = find(w, deep + 1); if (r === null && (q.list || w.split(' ').length > 4)) half = true; else v[n] = r ?? look(w, 9); } }); if (half) continue; // '{a} and {b}' is for two names, not for a sentence nobody translated: half of it in English is worse than all of it
    const r = typeof q.to === 'string' ? fill(q.to, v) : q.to(v); return s[0] !== s[0].toLowerCase() ? capital(r) : r; }
  const c = /^([+-]?\d[\d.,]*) (.+)$/s.exec(s); if (c) { const r = find(c[2], deep + 1); if (r !== null) return c[1] + ' ' + r; } // "3 scrap"
  return null;
}
function look(s: string, deep = 0): string { const r = find(s, deep); if (r !== null) return r; if (/\p{L}{2}/u.test(s) && lang.missing.size < 4000) lang.missing.add(s); return s; }

/** The text in the language of the player. Asking again for something that tr() or wrap() gave back does no harm. */
export function tr(s: string): string {
  if (now === ENGLISH || !s || ready.has(s)) return s; let r = known.get(s); if (r === undefined) { r = look(s); if (known.size > 8000) known.clear(); known.set(s, r); } return r;
}
/** Marks a text as finished, so it is never looked up: a part of a translated text, or a name the player typed. */
export function done(s: string): string { if (now !== ENGLISH) { if (ready.size > 30000) ready.clear(); ready.add(s); } return s; }

// ---------- where a line may break ----------
const EAST = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/, NOT_FIRST = /[、。，．！？：；）」』】〉》〕…‥・ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ々%％\])}!?.,:;]/, NOT_LAST = /[（「『【〈《〔\[({]/;
/** Cuts a paragraph into the pieces that must stay together: [piece, whether a space stood before it]. Chinese and Japanese may break between most signs. */
export function pieces(s: string): [string, boolean][] {
  const out: [string, boolean][] = []; for (const w of s.split(' ')) {
    if (!EAST.test(w)) { out.push([w, true]); continue; } let q = '', first = true; const signs = [...w];
    signs.forEach((c, i) => { q += c; const n = signs[i + 1]; if (n !== undefined && ((!EAST.test(c) && !EAST.test(n)) || NOT_FIRST.test(n) || NOT_LAST.test(c))) return; out.push([q, first]); q = ''; first = false; });
  } if (out.length) out[0][1] = false; return out;
}
