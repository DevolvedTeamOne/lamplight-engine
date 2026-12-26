// Checks that need no browser: every name one file uses exists in the file that defines it, and nothing listed is a dead entry.
import { MATTER } from '../src/matter';
import { blow, counts, matterOf, scarOf, toughness, unheld, wasOf, type Post } from '../src/damage';
import { existsSync, readdirSync, readFileSync } from 'fs';
import * as F from '../src/feel';
import { BASES, CHARM, FAFF, FAUNA, ANIMALS, ITEM, LOOT, PRE, RANK, SUF, makeWeapon, wStats, xpFor } from '../game/data';
import { CARDS, CURSE, LINKS, NODES } from '../game/skills';
import { FLOOR, HIT, SWING } from '../game/sounds';
import { RULES, STATS, statText } from '../game/stats';
import { FIGHTER_SCHOOL, HOME_SCHOOL, SCHOOLS, START, TRAIT_SCHOOL } from '../game/theme';
import { content } from '../game/story';
import { land } from '../game/map';
import { check } from '../modules/story/check';
import { checkGoods } from '../modules/items/rules';
import { goods } from '../game/goods';
import { checkFactions } from '../modules/factions/sim';
import { content as sides } from '../game/factions';
import { checkWild } from '../modules/creatures/rules';
import { content as wildlife } from '../game/wild';
import { checkLaw } from '../modules/law/rules';
import { content as rules } from '../game/law';
import { onward, tread } from '../src/stealth';
import { inLine, mark, settle, stray } from '../src/gunfire';
import { checkHacks } from '../modules/hacking/rules';
import { checkEvents } from '../modules/director/rules';
import { drama } from '../game/director';
import { MARKS } from '../src/tex';
import { content as nets } from '../game/hacks';
import { VALUES } from '../modules/story/values';
import { PROPS } from '../src/props';
import { check as checkScenes } from '../modules/cutscenes/check';
import { check as checkLessons } from '../modules/tutorials/rules';
import { check as checkAchievements } from '../modules/achievements/rules';
import { compile } from '../modules/story/expr';
import { CORE } from '../modules/story/engine';
import { EFFECTS } from '../modules/story/effects';
import { indoors, moonOf, sky } from '../src/sky';
import { awake, flame, LAMPS, Lamps, type LampSay } from '../src/lamps';
import { scenes } from '../game/scenes';
import { lessons } from '../game/lessons';
import { feats } from '../game/achievements';
import { ICON, KEYS } from '../src/pix';
import { T } from '../src/tex';
import { mul, Rng, rx, tr, yawFrame } from '../src/util';
import { Parts, STRIDE } from '../src/parts';
import { VOID, World } from '../src/world';
import { hasShore, shoreOf } from '../src/shore';
import { packMarks, touched, unpackMarks } from '../src/marks';
import { Rows } from '../src/rows';
import { MB } from '../src/mesh';
import { plant } from '../src/flora';

declare const SOURCE: Record<string, string>; // every source file as text, put in by run.cjs
let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } };
const code = Object.entries(SOURCE), engine = code.filter(([f]) => !/^game\/(stats|skills|data|theme)\.ts/.test(f)).map(([, t]) => t).join('\n'), all = code.map(([, t]) => t).join('\n');
const stat = (k: string, where: string) => ok(STATS[k] || RULES[k], where + ' uses the stat ' + k + ', which stats.ts does not have');
const read = (k: string) => new RegExp(`['"\`]${k}['"\`]`).test(engine + (SOURCE['game/skills.ts'].match(/g\.stat\('\w+'\)/g) || []).join());

// numbers
for (const k in STATS) { ok(read(k), `stat ${k} is promised to the player but nothing reads it`); ok(STATS[k].includes('{v}') || k === 'burnShove', `stat ${k} never shows its value`); }
for (const k in RULES) ok(read(k), `rule ${k} is promised to the player but nothing reads it`);
for (const [id, a] of [...Object.entries(PRE), ...Object.entries(SUF)]) { for (const k in a.stats) stat(k, 'trait ' + id); ok(SCHOOLS[TRAIT_SCHOOL[id]], `trait ${id} has no school in TRAIT_SCHOOL`); }
for (const id in SUF) ok(CHARM[id], `trait ${id} has no CHARM`);
for (const id in FAFF) ok(SCHOOLS[FAFF[id].region], `foe trait ${id} has no school`); ok(SCHOOLS[HOME_SCHOOL] && SCHOOLS[FIGHTER_SCHOOL], 'HOME_SCHOOL and FIGHTER_SCHOOL are schools');
for (const s in SCHOOLS) ok(SCHOOLS[s].icon.split('|').length === 9 && SCHOOLS[s].icon.split('|').every((r) => r.length === 9), `icon of ${s} is nine by nine`);
for (let l = 1; l < 60; l++) ok(xpFor(l + 1) > xpFor(l), 'levels cost more and more');
{ const R = new Rng(0.5); for (let i = 0; i < 400; i++) { const w = makeWeapon(R), s = wStats(w); ok(Object.values(s).every(Number.isFinite), 'weapon numbers are numbers'); for (const k in s) if (!statText(k, s[k]) || statText(k, s[k]).includes('??')) ok(false, 'weapon text for ' + k); } }

// loot and animals
for (const k in LOOT) for (const r of LOOT[k].rows) ok(ITEM[r[0]], `loot ${k} holds ${r[0]}, which is no ITEM`); for (const k in START.items) ok(ITEM[k], 'START item ' + k); for (const w of START.weapons) ok(BASES[w.base], 'START weapon ' + w.base);
for (const k in FAUNA) for (const [a] of FAUNA[k]) ok(ANIMALS[a], `fauna ${k} lists ${a}`); for (const k in PROPS) if (PROPS[k].cont) ok(LOOT[PROPS[k].cont!], `prop ${k} opens loot ${PROPS[k].cont}, which does not exist`);

// the skill web
const ids = new Set(NODES.map((q) => q.id)); ok(ids.size === NODES.length, 'node ids are unique'); for (const [a, b] of LINKS) ok(ids.has(a) && ids.has(b), `link ${a} to ${b}`);
{ const seen = new Set(['core']), todo = ['core']; while (todo.length) { const q = todo.pop()!; for (const [a, b] of LINKS) for (const [x, y] of [[a, b], [b, a]]) if (x === q && !seen.has(y)) { seen.add(y); todo.push(y); } } ok(seen.size === NODES.length, `every node can be reached: ${seen.size} of ${NODES.length}`); }
for (const q of NODES) { ok(SCHOOLS[q.school], 'school of node ' + q.id); for (const k in q.stats) stat(k, 'node ' + q.id); for (const r of q.rules || []) ok(RULES[r], `node ${q.id} uses the rule ${r}`); for (const o of NODES) if (o !== q) ok(Math.hypot(o.x - q.x, o.y - q.y) > 18, `nodes ${q.id} and ${o.id} overlap`); }
for (const id in CARDS) { ok(SCHOOLS[CARDS[id].school], 'school of card ' + id); for (const k in CARDS[id].pin) stat(k, 'card ' + id); ok(!/NaN|undefined/.test(CARDS[id].text(1.45)), 'text of card ' + id); } for (const k in CURSE) stat(k, 'CURSE');

// surfaces, props and sounds by name
const usesT = code.filter(([, t]) => /import \{[^}]*\bT\b[^}]*\} from '[^']*tex'/.test(t)).map(([, t]) => t).join('\n');
for (const m of new Set([...usesT.matchAll(/\bT\.([a-zA-Z]\w*)\b(?!\()/g)].map((q) => q[1]))) ok(T[m] !== undefined, `surface T.${m} is used but not listed in game/art.ts`);
for (const k in FLOOR) ok(T[k] !== undefined, `FLOOR names the surface ${k}`); for (const k in BASES) if (BASES[k].kind !== 'gun') ok(HIT[k] && SWING[k], 'sounds of weapon ' + k);

// the story: every name leads somewhere and every job can end
for (const m of check(content, Object.keys(VALUES))) ok(false, 'story, ' + m); ok(content.script.length, 'there is a script');

// cutscenes, lessons and achievements only wait for events that somebody sends
{ const event = (e: string) => ['newGame', 'loaded'].includes(e) || all.includes(`emit('${e}'`), effect = (s: string) => { const w = s.split(/\s+/), need = CORE[w[0]] ?? EFFECTS[w[0]]?.words ?? content.effects?.[w[0]]?.words; return need !== undefined && w.length > need; }, cond = (c: string) => { try { compile(c); return null; } catch (e) { return (e as Error).message; } };
  for (const m of checkScenes(scenes, { event: (e) => event(e) || !/^[\w.]+$/.test(e), effect, cond })) ok(false, 'scene ' + m); for (const m of checkLessons(lessons, { event, action: (a) => !!KEYS[a] })) ok(false, 'lesson ' + m); for (const m of checkAchievements(feats, { event, icon: (i) => !!(ICON[i] || SCHOOLS[i]) })) ok(false, 'achievement ' + m);
  for (const m of content.script.matchAll(/~ scene ([\w.]+)/g)) ok(scenes.script.includes(':: ' + m[1] + ' ') || scenes.script.includes(':: ' + m[1] + '\n'), `the story plays the scene ${m[1]}`); }

// clothes, tables, recipes and shops
for (const m of checkGoods(goods, { items: ITEM, stat: (k) => !!(STATS[k] || RULES[k]), weapon: (k) => !!BASES[k], container: (k) => !!LOOT[k] })) ok(false, 'goods, ' + m); for (const k in ITEM) ok(goods.value[k], `item ${k} has a value`); for (const s in goods.slots) ok(ICON[goods.slots[s].icon], 'icon of slot ' + s); for (const k in ICON) ok(ICON[k].split('|').length === 9 && ICON[k].split('|').every((r) => r.length === 9), `icon ${k} is nine by nine`);
for (const k in STATS) ok(!/^-\d+% (less|harder|cheaper|quieter|longer|faster|stronger|better|wider)/.test(statText(k, -3)), `stat ${k} reads badly when it is lowered: ${statText(k, -3)}`);

// factions and the places they hold
for (const m of checkFactions(sides, { item: (k) => !!ITEM[k], kit: (k) => ['club', 'blade', 'pistol', 'shotgun', 'rifle', 'fire', 'bomb'].includes(k) })) ok(false, 'factions, ' + m);
// how animals live and foes think
for (const m of checkWild(wildlife, ANIMALS, [...Object.keys(RANK), ...Object.keys(FAFF)])) ok(false, 'creatures, ' + m);
// gunfire: a shot follows the line it was aimed along, the mark tells the truth, and quick shots stray
ok(inLine(0, 0, 10, 0, 10, 0.3) && !inLine(0, 0, 10, 0, 10, 0.9) && !inLine(0, 0, 10, 0, -3, 0), 'whoever steps out of the line is missed');
ok(stray(1, 0, 0) < stray(0, 0, 0) && stray(0, 0, 0) < stray(0, 1, 0) && stray(1, 0, 1) > stray(1, 0, 0) && settle(1, 2) < 0.01, 'aiming steadies a gun, walking and quick shots do not');
{ const b = [{ x: 6, y: 0.1, r: 0.3 }], on = (a: number, wall: number, want?: number) => mark(0, 0, a, wall, 0, b, want).on; ok(on(0, 18, 6) === 'hit' && on(0, 3, 6) === 'blocked' && on(0.4, 18, 6) === 'clear' && on(Math.PI, 18) === 'clear' && on(0, 5.9) === 'hit', 'the mark says what the shot meets'); }
// sneaking: the ground counts, and a search goes on the way somebody ran
ok(tread('carpet') < tread('grass') && tread('grass') < tread('asphalt') && tread('asphalt') < tread('gravel') && tread('asphalt') === 1, 'gravel is loud and carpet is not');
{ const far = (_x: number, _y: number, n: number) => n, a = onward(5, 5, 4, 0, far), b = onward(5, 5, 0.1, 0, far), c = onward(5, 5, 4, 0, () => 2); ok(a.x > 9 && a.y === 5 && b.x === 5 && c.x === 6.5, 'they look where the player was heading, and no further than the next wall'); }
// networks and what hangs on them
for (const m of checkHacks(nets)) ok(false, 'hacks, ' + m);
// a game that starts from a sample has the demo's game/director.ts without using it, and other items
if (readFileSync('game/main.ts', 'utf8').includes('modules/director')) for (const m of checkEvents(drama, { animal: (k) => !!ANIMALS[k], item: (k) => !!ITEM[k], prop: (k) => !!PROPS[k], mark: (k) => MARKS.includes(k) })) ok(false, 'director, ' + m);
// the law, its stations and what can be bought
for (const m of checkLaw(rules, { item: (k) => !!ITEM[k], kit: (k) => ['club', 'blade', 'pistol', 'shotgun', 'rifle', 'fire', 'bomb'].includes(k), district: (k) => land.districts.some((d) => d.id === k) })) ok(false, 'law, ' + m);

// the README is how a game finds out what is here. A game made from the engine has its own (ENGINE_VERSION marks one)
const engineItself = !existsSync('ENGINE_VERSION');
if (engineItself) { const readme = readFileSync('README.md', 'utf8'), log = readFileSync('CHANGELOG.md', 'utf8'), v = JSON.parse(readFileSync('package.json', 'utf8')).version; for (const m of readdirSync('modules')) { ok(readme.includes('| `modules/' + m + '` |'), `README.md lists modules/${m} in "What is in the box"`); ok(readdirSync('modules/' + m).includes('README.md'), `modules/${m} has a README`); } ok(log.includes('## ' + v + '\n'), `CHANGELOG.md has an entry for ${v}`); }

// the map gives the same cell twice, and only names things that exist
for (const l of [land.start, land.home, ...land.landmarks]) ok(l.x > 0 && l.y > 0 && l.x < land.N * 64 && l.y < land.N * 64, 'start, home and landmarks are on the map'); const bids = new Map<number, string>();
for (let cj = 11; cj < 20; cj++) for (let ci = 11; ci < 21; ci++) {
  const a = land.genCell(ci, cj), b = land.genCell(ci, cj); ok(JSON.stringify(a.props) === JSON.stringify(b.props) && a.mat.every((v, i) => v === b.mat[i]) && a.wn.every((v, i) => v === b.wn[i]), `cell ${ci},${cj} is the same every time`);
  for (const p of a.props) ok(PROPS[p.k], `cell ${ci},${cj} places the prop ${p.k}`); for (const q of a.buildings) { const own = q.x + ',' + q.y; ok(q.id < 16e6 && (!bids.has(q.id) || bids.get(q.id) === own), `building id ${q.id} is its own`); bids.set(q.id, own); ok(T[q.ext] !== undefined, 'wall ' + q.ext); }
}
// levels: every flight of stairs starts and ends on a floor, and a level is the same each time it is made
{ const C = 64, D = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] } as const; let flights = 0; for (let cj = 0; cj < land.N; cj++) for (let ci = 0; ci < land.N; ci++) { const c = land.genCell(ci, cj), again = land.genCell(ci, cj); for (const l in c.floors) ok(c.floors[l].mat.join() === again.floors![l].mat.join(), `level ${l} of cell ${ci},${cj} is the same each time`);
  for (const s of c.stairs || []) { flights++; const len = s.len || 4, [dx, dy] = D[s.up], back = dx + dy < 0, foot = back ? [s.x - dx * len, s.y - dy * len] : [s.x - dx, s.y - dy], head = back ? [s.x + dx, s.y + dy] : [s.x + dx * len, s.y + dy * len], floor = (lv: number, x: number, y: number) => { if (x < 0 || y < 0 || x >= C || y >= C) return true; /* the next cell's */ const m = lv ? c.floors?.[lv]?.mat[y * C + x] : c.mat[y * C + x]; return m !== undefined && m !== VOID; }; ok(floor(s.lv, foot[0], foot[1]), `stairs at ${s.x},${s.y} in cell ${ci},${cj} start on a floor`); ok(floor(s.lv + 1, head[0], head[1]), `stairs at ${s.x},${s.y} in cell ${ci},${cj} end on a floor`); } } ok(!engineItself || flights > 3, 'the demo has stairs'); }
// rows of light: a lamp that stays keeps its row and is worked out once, and never do two lights share one
{ const rows = new Rows(8, 2), lamp = (k: string, r = 5) => ({ key: k, r }), torch = { r: 9 }; let w: number[] = []; const give = (L: { key?: string; still?: string; r: number }[], v = 1) => { w = []; const out = rows.give(L, v, (i) => { w.push(i); }); ok(out.every((r) => r >= 0 && r < 8) && new Set(out).size === new Set(L.map((l) => l.key || l.still || l)).size, 'every light has a row of its own: ' + out); return out; };
  const a = give([lamp('a'), torch, lamp('b'), { still: 'fire', r: 4 }]); ok(w.length === 4, 'the first time every row is filled'); const b = give([torch, { still: 'fire', r: 4 }, lamp('b'), lamp('a')]); ok(w.join() === '0', 'after that only the light that moves, in whatever order they come: ' + w); ok(b[3] === a[0] && b[2] === a[2] && b[1] === a[3], 'and the rows stay');
  give([lamp('a'), lamp('b'), { still: 'fire', r: 4 }], 2); ok(w.join() === '0,1', 'when a wall changes the nearest come first'); give([lamp('a'), lamp('b'), { still: 'fire', r: 4 }], 2); ok(w.join() === '2', 'and the rest a frame later'); give([lamp('a', 6), lamp('b')], 2); ok(w.join() === '0', 'a lamp with another reach is filled again');
  for (let k = 0; k < 30; k++) give(Array.from({ length: 8 }, (_, i) => lamp('street' + (k * 3 + i)))); ok(w.length === 3, 'walking down a long street fills only the new ones'); rows.clear(); give([lamp('a')], 2); ok(w.length === 1, 'nothing is left after another world was loaded'); }
// breaking, by the rules alone: no world, no drawing, the same answer every time
{ let p = { code: 1, scar: 0, worn: 0 }, seen: number[] = []; const T = toughness(MATTER.wood, 1); for (let k = 0; k < 10; k++) { const q = blow(p, T, T * 0.17); if (q.stage) seen.push(q.stage); p = q; } ok(seen.join() === '1,2,3' && p.code === 12 && wasOf(p.scar) === 1, 'a wall cracks, gets a hole, then opens, and remembers that it was a wall');
  const late = blow({ code: 3, scar: scarOf(1, 2), worn: 0 }, 100, 40); ok(late.stage === 3, 'a loaded wall goes on from its scar, without what else was known about it'); ok(blow({ code: 2, scar: 0, worn: 0 }, 4, 9).code === 3 && blow({ code: 6, scar: 0, worn: 0 }, 40, 90).code === 0, 'a window loses its pane, and nothing is left of a fence');
  ok(counts('brick', 500, 'melee') === 0 && counts('brick', 90, 'blast') > 0 && counts('glass', 90, 'acid') === 0 && counts('metal', 50, 'acid') > counts('wood', 50, 'acid') && counts('wood', 90, 'tree') === counts('wood', 90, 'car') && counts('wood', 90, 'car', 0) === 0, 'materials take each kind of blow in their own way'); ok(matterOf(1, null, { type: 'house', ext: 'steelpanel' }) === 'metal' && matterOf(1, null, { type: 'house', ext: 'brick' }) === 'brick', 'the outside of a house says what it is made of');
  const walls = (gap: number): Post[] => { const L: Post[] = []; for (let k = 0; k < 10; k++) for (const [x, y, d] of [[k, 0, 'n'], [k, 10, 'n'], [0, k, 'w'], [10, k, 'w']] as const) { const gone = y === 0 && d === 'n' && k < gap; L.push({ x, y, d, outer: true, gone, holds: !gone }); } return L; }, floor: [number, number][] = []; for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) floor.push([x, y]);
  const few = unheld(walls(3), floor, false), some = unheld(walls(6), floor, false), high = unheld(walls(4), floor, true), all = unheld(walls(10).map((q) => ({ ...q, gone: q.d === 'n' || q.x === 0, holds: false })), floor, false); ok(!few.length && !high.length && some.length > 3 && some.length < 50 && some.every(([, y]) => y < 6) && all.length === 100, `a narrow gap holds, a wide one takes the roof beside it, and a house without walls comes down (${few.length}, ${high.length}, ${some.length}, ${all.length})`); }
// the light of the world
{ const lum = (v: number[]) => v[0] * 0.3 + v[1] * 0.55 + v[2] * 0.15, all = (h: number, w = {}, day = 1) => { const s = sky(h, w, day); return lum(s.c) + lum(s.a); }; let jump = 0;
  for (let m = 0; m < 1440; m++) { const a = sky(m / 60, {}, 3), b = sky(((m + 1) % 1440) / 60, {}, m === 1439 ? 4 : 3); jump = Math.max(jump, ...[0, 1, 2].map((i) => Math.max(Math.abs(a.c[i] - b.c[i]), Math.abs(a.a[i] - b.a[i])))); const turned = Math.hypot(...a.d.map((v, i) => v - b.d[i])); ok(turned < 0.02 || lum(a.c) + lum(b.c) < 0.08, `at minute ${m} the shadows jump while they can be seen`); ok(Math.abs(Math.hypot(...a.d) - 1) < 1e-6 && a.d[2] > 0.1, `at minute ${m} the light comes from above`); }
  ok(jump < 0.06, 'light never jumps from one minute to the next: ' + jump.toFixed(3)); ok(all(13) > all(7) && all(7) > all(23), 'noon is brighter than morning, and morning than night'); ok(sky(12.51).d.join() === sky(12.515).d.join(), 'the sun stands still within a minute');
  const grey = sky(13, { over: 0.9, rain: 1 }), clear = sky(13); ok(lum(grey.c) < lum(clear.c) * 0.2 && grey.size > 3 && lum(grey.a) > lum(clear.a) * 0.6, 'clouds take the sun but not the daylight'); ok(moonOf(1) > moonOf(8) && moonOf(8) > moonOf(15) && moonOf(15) > 0, 'the moon wanes'); ok(lum(indoors(sky(23), 1, true)) > lum(indoors(sky(23), 1, false)), 'a power cut makes rooms darker');
  const lamp = (kind: string, x = 0) => ({ x, y: 0, z: 3, r: 9, c: [1, 0.6, 0.3], i: 1, kind, bid: 5, wk: 0, key: 'k' + x }), say = (o: Partial<LampSay> = {}): LampSay => ({ t: 50, hour: 22, night: 1, dark: 1, power: true, since: 99, stage: 0, inside: 5, win: 1, ...o }), L = new Lamps(), lit = (k: string, o = {}) => Array.from({ length: 60 }, (_, i) => L.light(lamp(k, i * 7), say(o))).filter(Boolean).length;
  for (const k in LAMPS) for (let i = 0; i < 40; i++) { const o = L.light(lamp(k, i), say({ t: i * 1.7 })); ok(!o || o.i > 0 && o.i < 4 && [...o.c, o.x, o.y].every(Number.isFinite), `a ${k} lamp gives sound numbers`); }
  ok(lit('street') > 50 && lit('street', { dark: 0 }) === 0, 'street lamps shine at night only'); const half = lit('street', { dark: 0.25 }); ok(half > 5 && half < 55, 'and come on one after the other: ' + half); ok(lit('street', { power: false }) === 0 && lit('tube', { power: false }) === 0 && lit('fire', { power: false }) === 60, 'without power only fires burn');
  ok(L.light(lamp('beacon'), say())?.i === 1, 'a kind nobody has written simply shines'); L.mains(true, 5); ok(L.mains(true, 9) > 90 && L.mains(false, 10) === 0 && L.mains(false, 12) === 2, 'the mains remember when the power went'); ok(awake(3) < awake(20), 'fewer windows are lit at night than in the evening');
  let lo = 9, hi = 0; for (let t = 0; t < 60; t += 0.05) { const f = flame(t, 0.4); lo = Math.min(lo, f); hi = Math.max(hi, f); } ok(lo > 0.4 && hi < 1.15 && hi - lo > 0.2, 'a flame flickers but does not go out'); }
// marks in a save
{ const page = [3, 0, 512, 91, 92, 7, 511, 8463, 1, 125], all = { '3,4': page, '-2,0@-1': [1, 2, 3, 4, 5] }, text = JSON.stringify(packMarks(all)); ok(JSON.stringify(unpackMarks(JSON.parse(text))) === JSON.stringify(all), 'marks come back as they were'); ok(!text.includes('\\'), 'and need no escapes'); ok(unpackMarks({ a: page }).a === page, 'the lists of older saves still load'); page.push(1, 2, 3, 4, 5); touched(page); ok(unpackMarks(packMarks(all))['3,4'].length === 15, 'a page that changed is written again'); }
// how movement and hits feel: src/feel.ts
{ const run = (sp: number, secs: number, p: any = { vx: 0, vy: 0 }) => { let way = 0, t = 0; for (; t < secs - 1e-9; t += 1 / 60) { F.walk(p, sp, 0, 1 / 60); way += p.vx / 60; } return { p, way }; };
  ok(Math.abs(run(2.75, .1).p.vx - 2.75) < .01, 'walking is at full speed within a tenth of a second'); const s = run(5.1, .34); ok(Math.abs(s.p.vx - 5.1) < .01 && run(5.1, .12).p.vx < 4.4, 'a sprint builds up, and is there after a third of a second');
  const stop = run(0, .3, s.p); ok(stop.p.vx === 0 && stop.way > .3 && stop.way < .8, 'it takes half a metre to stop ' + stop.way); const hit: any = { vx: 3, vy: 0 }; let way = 0; for (let i = 0; i < 60; i++) { F.walk(hit, 0, 0, 1 / 60); way += hit.vx / 60; } ok(Math.abs(way - .25) < .03, 'a push carries as far as it always did ' + way);
  // a foot that is down stays where it is while the body moves on
  for (const [v, k, r] of [[2.75, 2.75, 0], [5.1, 1.75, 1], [1.95, F.rate(1.95), 0]]) { const o: any = {}; F.feet(o, v, r, k); const G = o.gait, n = 200, len = G.on * Math.PI * 2 / k; let slip = 0; for (let i = 0; i <= n; i++) { const u = G.on * i / n, foot = G.st * (1 - 2 * u / G.on) + len * i / n; slip = Math.max(slip, Math.abs(foot - G.st)); } ok(slip < .02, `feet stay put at ${v} m/s, they slide ${slip.toFixed(3)} m`); }
  const b = new F.Spring(20, .42, .5); b.push(.3); let most = 0; for (let i = 0; i < 120; i++) { b.step(1 / 60); most = Math.max(most, b.x); } ok(most > .2 && most < .36 && Math.abs(b.x) < .001, 'a blow bends a body and it comes back ' + most); const slow = new F.Spring(24, .5); slow.push(1); for (let i = 0; i < 40; i++) slow.step(.05); ok(Math.abs(slow.x) < .001, 'also at 20 pictures a second');
  const q = new F.Presses(); q.feed(.016, { attack: true }, F.KEEP); for (let i = 0; i < 10; i++) q.feed(.016, {}, F.KEEP); ok(q.has('attack'), 'a press waits for its turn'); for (let i = 0; i < 4; i++) q.feed(.016, {}, F.KEEP); ok(!q.has('attack'), 'but not for long'); q.feed(.016, { attack: true }, 0); ok(q.has('attack'), 'plain takes a press'); q.feed(.016, {}, 0); ok(!q.has('attack'), 'only in the moment it comes');
  ok(F.over(1) === 1 && F.over(0) === 0 && Math.abs(F.over(F.LAND) - 1) < 1e-9, 'a fall ends on the ground'); ok(F.bend('light', .46) === .46 && Math.abs(F.bend('heavy', 1) - 1) < 1e-9, 'a bent swing ends when it always did'); }
// whatever is tall enough to hide the player opens in front of them (the see-through line in src/gfx.ts asks for this mark)
for (const [k, tall] of [['corn', 1], ['reed', 1], ['fir', 1], ['oak', 1], ['bush', 1], ['flower', 0], ['fern', 0]] as [any, number][]) { const m = new MB(); plant(m, 4, 4, { x: 4, y: 4, k, s: 1 } as any); let open = 0; for (let i = 0; i < m.q; i++) open += +((m.u[i * 28 + 5] >> 16 & 255) > 0); ok(m.q > 0 && (tall ? open === m.q : !open), `${k} opens in front of the player: ${open} of ${m.q} faces`); }
// how far it is to the bank: across the seam between two cells, and the open sea without any
{ const cells = new Map<string, any>(), at = (land: (x: number, y: number) => boolean) => (ci: number, cj: number) => { const k = ci + ',' + cj; let c = cells.get(k); if (!c) { const mat = new Uint8Array(64 * 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) mat[y * 64 + x] = land(ci * 64 + x, cj * 64 + y) ? T.sand : T.water; cells.set(k, c = { ci, cj, mat }); } return c; };
  let cell = at((x) => x < -2), c = cell(0, 0); ok(!hasShore(c), 'nobody has asked about this shore yet'); let d = shoreOf(c, cell); ok(hasShore(c) && d[0] === 5 && d[1] === 7 && d[40] === 31 && shoreOf(cell(-1, 0), cell)[60] === 0, `half metres to a bank in the next cell: ${d.slice(0, 3)}`);
  cells.clear(); cell = at(() => false); d = shoreOf(cell(0, 0), cell); ok(d.every((v) => v === 31), 'the open sea has no bank'); cells.clear(); cell = at((x, y) => x === 66 && y === 66); d = shoreOf(cell(0, 0), cell); ok(d[64 * 64 - 1] < 10 && d[0] === 31, 'one rock beyond the corner is found'); }
// parts that are kept and put somewhere else: Parts.stamp in src/parts.ts
{ const draw = (P: Parts, F: any) => { for (let i = 0; i < 700; i++) P.box(F, i * 0.01, 0.2, 0.5, 1, 0.4, 0.3, '#c06030', i % 3 / 2, i % 5); P.ball(F, 0.3, -1, 0.7, 0.2, 0.3, 0.4, '#112233', 0.5, 7); P.limb(F, [0, 0, 1], [0.4, 0.3, 0.2], 0.1, 0.2, '#ffffff', 2); P.cone(F, 1, 1, 1, 0.5, 0.9, '#80ff00'); };
  const state = (P: Parts) => { P.indoor = 1; P.dissolve = 0.25; P.flash = 0.5; P.shadow = 0; P.lift = 3; }, F = mul(yawFrame(41, 23, 0.5, 0.7), mul(tr(0.1, 0, 0), rx(0.3))), own = new Parts(), here = new Parts(), there = new Parts(); draw(own, tr(0, 0, 0)); const was = own.buf.map((b) => b.slice());
  for (const P of [here, there]) { P.box(F, 0, 0, 0, 1, 1, 1, '#ff0000'); state(P); } draw(here, F); there.tint = [0, 1, 0]; there.tintK = 1; there.stamp(F, own); let off = 0; for (let k = 0; k < 4; k++) for (let i = 0; i < here.n[k] * STRIDE; i++) off = Math.max(off, Math.abs(here.buf[k][i] - there.buf[k][i]));
  ok(there.n.join() === here.n.join() && there.n.join() === '701,1,1,1', `a stamp adds every part once, behind what is there: ${there.n}`); ok(off < 1e-4, `parts that are stamped lie where they would have been drawn: ${off}`); ok(own.buf.every((b, k) => b.every((v, i) => v === was[k][i])) && own.n[0] === 700, 'the kept ones stay as they are');
  there.clear(); there.stamp(tr(0, 0, 0), own); ok([0, 1, 2, 3].every((k) => there.buf[k].subarray(0, own.n[k] * STRIDE).every((v, i) => v === was[k][i])), 'and stamped on their own spot they are the same to the last bit'); there.stamp(F, { n: [0, 0, 0, 0], buf: [] }); ok(there.n[0] === 700 && there.n[1] === 1, 'nothing kept adds nothing'); }
// who looks after prints hears of every mark: World.prints in src/world.ts
{ const said: string[] = [], w: any = { marks: {}, cur: 0, markQ: new Set(), prints: null, idx: () => -1, room: () => [] }, put = (k: string, x: number) => World.prototype.mark.call(w, k, x, 1, 0.1, 0); put(MARKS[0], 1); const plain = JSON.stringify(w.marks), page = Object.keys(w.marks)[0];
  w.marks = {}; w.prints = { take: (k: string) => k === MARKS[1], made: (p: string, i: number) => said.push(`+${p}/${i}`), lost: (p: string, n: number) => said.push(`-${p}/${n}`), left: () => 1 }; put(MARKS[1], 2); ok(!w.marks[page] && !said.length, 'a print that is taken leaves no mark'); put(MARKS[0], 1); ok(JSON.stringify(w.marks) === plain && said.join() === `+${page}/0`, 'any other lies there as ever, and is told: ' + said);
  w.marks[page] = Array.from({ length: 450 }, () => 0); said.length = 0; put(MARKS[2], 3); ok(w.marks[page].length === 450 && said.join() === `+${page}/450,-${page}/1`, 'when a page is full the oldest mark goes, and that is told too: ' + said); }
console.log(bad ? `${bad} of ${n} checks failed` : `${n} checks passed`); process.exit(bad ? 1 : 0);
