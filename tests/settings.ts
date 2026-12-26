// Checks for languages, buttons and colours that need no browser. The words themselves are checked too: a pack with a broken {n} shows it to players.
import { Binds, BINDS, label } from '../src/binds';
import { helpColours, SEEN } from '../src/comfort';
import { addLang, guessLang, lang, pieces, setLang, tr, type Pack } from '../src/lang';
import engine from '../src/lang/all';
import { OPTIONS, PAGES, startValues } from '../src/options';

declare const require: any; let game: Pack[] = []; try { game = require('../game/lang/all').default; } catch { /* a game from before there were languages */ }

let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } }, is = (a: any, b: any, what: string) => ok(a === b, `${what}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);

// the packs: every hole of the English text is filled, and none is made up
const holes = (s: string) => [...s.matchAll(/\{(\w+)(:[^}]*)?\}/g)];
for (const [where, packs] of [['src', engine], ['game', game]] as [string, Pack[]][]) for (const p of packs) {
  ok(/^[a-z]{2,3}(-[A-Za-z]+)?$/.test(p.id) && p.name, `${where}/lang: ${p.id} is no name of a language`); const cases = new Intl.PluralRules(p.id).resolvedOptions().pluralCategories.length;
  for (const [k, v] of Object.entries(p.words)) {
    ok(k.trim() && k === k.trim(), `${where}/lang/${p.id}: "${k}" has spaces around it, but texts are looked up whole`); if (typeof v !== 'string') continue; ok(v.trim(), `${where}/lang/${p.id}: "${k}" is empty`);
    const want = new Set(holes(k).map((m) => m[1])), have = holes(v), got = new Set(have.map((m) => m[1])); ok(![...got].some((h) => !want.has(h)), `${where}/lang/${p.id}: "${v}" has a {} that "${k}" does not`);
    for (const h of want) ok(got.has(h), `${where}/lang/${p.id}: "${v}" lost {${h}}`); for (const m of have) if (m[2]) ok(m[2].split('|').length <= cases, `${where}/lang/${p.id}: "${m[0]}" has more forms than the language, which has ${cases}`);
  }
}

// how a text is found
const test: Pack = { id: 'ru', name: 'Test', words: { Hello: 'Привет', 'Day {n}': 'День {n}', '{n} hours ago': '{n} {n:час|часа|часов} назад', 'Take the {thing}': 'Взять: {thing}', lamp: 'лампа', 'Fire {thing}': 'Огненная {thing}', 'Stop now': 'Стой', Name: (v) => 'И' + Object.keys(v).length } };
addLang(test); setLang('ru'); is(tr('Hello'), 'Привет', 'a whole text'); is(tr('Day 12'), 'День 12', 'a number'); is(tr('1 hours ago'), '1 час назад', 'the form for one'); is(tr('23 hours ago'), '23 часа назад', 'the form for few'); is(tr('11 hours ago'), '11 часов назад', 'the form for many');
is(tr('Take the lamp'), 'Взять: лампа', 'a text inside a text'); is(tr('Fire lamp'), 'Огненная лампа', 'a made up name'); is(tr('hello'), 'привет', 'small letters stay small'); is(tr('Lamp'), 'Лампа', 'and capitals capital'); is(tr('stop NOW'), 'Стой', 'any mix of letters'); is(tr('Name'), 'И0', 'a function');
is(tr('Nobody wrote this'), 'Nobody wrote this', 'an unknown text stays'); ok(lang.missing.has('Nobody wrote this'), 'and is written down'); is(tr(tr('Hello')), 'Привет', 'asking twice does no harm'); ok(![...lang.missing].includes('12'), 'a number needs no words');
addLang({ id: 'ru', name: '', words: { '{a} and {b}': '{a} и {b}' } }); is(tr('Lamp and Robin'), 'Лампа и Robin', 'a name without a translation stays inside'); is(tr('Stay in the house and keep the lights off tonight'), 'Stay in the house and keep the lights off tonight', 'a sentence is translated whole or not at all');
addLang({ id: 'ru', name: '', words: { '{a}, {b}': '{a}; {b}', '{a} x{n}': '{a} ×{n}', 'Seen: {a}': 'Видели: {a}' } }); is(tr('Seen: lamp, hello, lamp x2, lamp, hello'), 'Видели: лампа; привет; лампа ×2; лампа; привет', 'a list of any length'); is(tr('Well, hello'), 'Well, hello', 'a sentence with a comma is no list'); ok(lang.missing.has('Well, hello'), 'and is noted whole');
addLang({ id: 'ru', name: '', words: { Hello: 'Здравствуйте' } }); is(tr('Hello'), 'Здравствуйте', 'a game can say it another way'); is(tr('Day 3'), 'День 3', 'and keeps the rest'); is(lang.pack.name, 'Test', 'and the name');
setLang('en'); is(tr('Hello'), 'Hello', 'back to English'); setLang('xx'); is(lang.id, 'en', 'an unknown language is English'); addLang(...engine.map((p) => ({ ...p, letters: undefined })));
is(guessLang(['de-AT', 'en']), 'de', 'Austria reads German'); is(guessLang(['pt-PT']), 'pt-BR', 'Portugal gets the Portuguese there is'); is(guessLang(['zh-TW', 'ja']), 'ja', 'traditional Chinese does not get simplified'); is(guessLang(['nl', 'sv']), 'en', 'English when there is nothing'); is(guessLang(['zh-CN']), 'zh-Hans', 'China gets simplified');
is(pieces('one two').length, 2, 'English breaks at spaces'); ok(pieces('街上很安静。你好').every(([p]) => !p.startsWith('。')), 'no line begins with a full stop'); ok(pieces('街上很安静。你好').length > 4, 'Chinese breaks between signs');

// buttons
const b = new Binds(); b.set(); is(b.key('KeyE', false), 'KeyE', 'a key is itself'); b.move('keys', 'KeyE', 'KeyF'); is(b.key('KeyF', false), 'KeyE', 'F now uses'); is(b.key('KeyE', false), 'KeyF', 'and E got the job of F'); is(b.keyFor('KeyE'), 'KeyF', 'the prompt says F');
b.move('keys', 'KeyE', 'KeyE'); is(JSON.stringify(b.keys), '{}', 'moved back leaves nothing behind'); b.move('keys', 'KeyE', 'KeyO'); is(b.key('KeyE', false), '', 'a key that lost its job does nothing'); b.move('keys', 'KeyW', 'ArrowUp'); is(b.key('ArrowUp', true), 'ArrowUp', 'arrows always work in menus'); is(b.key('ArrowUp', false), 'KeyW', 'and walk outside');
b.set({ KeyE: 'KeyO', KeyQ: 'KeyO' }); is(JSON.stringify(b.keys), '{}', 'a saved choice with one key for two things is dropped'); b.set(null as any, 5 as any); is(b.pad('a'), 'a', 'nonsense in a save does no harm'); b.move('pads', 'a', 'y'); is(b.pad('y') + b.pad('a'), 'ay', 'buttons change places'); 
{ const q = new Binds(); q.set({ KeyE: 'Backslash', KeyR: 'KeyU' }); BINDS.push({ id: 'new', name: 'New', key: 'Backslash' }); q.set({ KeyE: 'Backslash', KeyR: 'KeyU' }); is(q.key('Backslash', false) + ' ' + q.key('KeyE', false) + ' ' + q.keyFor('KeyR'), 'KeyE Backslash KeyU', 'a new action takes the key that was left, and nothing the player chose is lost'); BINDS.pop(); }
is(label('use', 'A', true, { binds: b, family: 'xbox' }), 'Y', 'the prompt knows the button'); is(label('ok', 'A', true, { binds: b, family: 'nintendo' }), 'B', 'the lower button of a Nintendo pad is B'); is(label('ok', 'A', true, { binds: b, family: 'xbox', swapOk: true }), 'B', 'yes and no can change places');
for (const k of ['id', 'key', 'pad'] as const) { const l = BINDS.map((q) => q[k]).filter(Boolean); is(new Set(l).size, l.length, 'every ' + k + ' of BINDS is there once'); }

// settings
is(new Set(OPTIONS.map((o) => o.key)).size, OPTIONS.length, 'every setting has a key of its own'); for (const o of OPTIONS) { ok(!!o.choices !== !!o.range, o.key + ' has either choices or a range'); ok(o.name && o.note, o.key + ' says what it is'); ok(o.choices ? o.choices[o.start] !== undefined : o.start >= o.range![0] && o.start <= o.range![1], o.key + ' starts with a value it can have'); }
ok(OPTIONS.every((o) => PAGES.includes(o.page)), 'every setting is on a page there is'); const old = startValues({ master: 0.4, zoom: 1, rumble: 0 }); is(old.master + old.zoom + old.rumble, 1.4, 'settings of an older game are kept'); is(old.subs, 1, 'and the new ones start as they should'); is(startValues(null).text, 0, 'nothing is changed for a new player');

// colour help: two colours that look alike to somebody get further apart, and grey stays grey
const mul = (m: number[], c: number[]) => [0, 1, 2].map((r) => Math.min(1, Math.max(0, m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]))), far = (a: number[], q: number[]) => Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2]);
for (const [kind, p, q] of [['red', [0.7, 0.25, 0.2], [0.35, 0.42, 0.18]], ['green', [0.7, 0.4, 0.2], [0.45, 0.55, 0.2]], ['blue', [0.3, 0.5, 0.8], [0.3, 0.6, 0.5]]] as [string, number[], number[]][]) { const h = helpColours(kind) as number[], eye = SEEN[kind] as number[]; ok(far(mul(eye, mul(h, p)), mul(eye, mul(h, q))) > far(mul(eye, p), mul(eye, q)) * 1.1, `the help for ${kind} pulls two colours apart`); const g = mul(h, [0.5, 0.5, 0.5]); ok(Math.max(...g) - Math.min(...g) < 0.02, `the help for ${kind} leaves grey alone`); }

console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
