// The rules and the texts of Pebble Cove without a browser. Any examples/x/test.ts runs with `npm test`, or alone with `npm test -- cove`.
import { check as checkFeats } from '../../modules/achievements/rules';
import { check as checkScenes } from '../../modules/cutscenes/check';
import { checkGoods } from '../../modules/items/rules';
import { RULES } from '../../game/stats';
import { check as checkStory } from '../../modules/story/check';
import { check as checkLessons } from '../../modules/tutorials/rules';
import { PROPS } from '../../src/props';
import { T } from '../../src/tex';
import { Rng } from '../../src/util';
import { feats } from './achievements';
import { ITEM, LOOT, RODS } from './data';
import { BOOT, FISH, Fight, biting, pick, size, type Water } from './fish';
import { goods } from './goods';
import { lessons } from './lessons';
import { AT, land, waterAt } from './map';
import { scenes } from './scenes';
import { STATS } from './stats';
import { content } from './story';

let bad = 0;
const ok = (c: unknown, s: string) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad++; };
const none = (L: string[], s: string) => ok(!L.length, s + (L.length ? ': ' + L.join('; ') : ''));

// ---------- the fish ----------
const hours = Array.from({ length: 24 }, (_, hour) => hour), waters: Water[] = ['shore', 'pier', 'pond', 'point'];
const everywhere = waters.flatMap((at) => hours.flatMap((hour) => [false, true].flatMap((rain) => [false, true].map((lit) => ({ at, L: biting(at, { hour, rain, lit, good: false }) })))));
for (const id in FISH) ok(everywhere.some((o) => o.L.some(([k]) => k === id)), `${FISH[id].name} bites somewhere`);
ok(everywhere.filter((o) => o.at !== 'point').every((o) => o.L.some(([k]) => k !== BOOT)), 'there is always a fish to catch from the beach, the pier and at the pond');
ok(!biting('point', { hour: 23, rain: false, lit: false, good: true }).some(([k]) => k === 'moonfin') && !biting('point', { hour: 12, rain: false, lit: true, good: true }).some(([k]) => k === 'moonfin'), 'the moonfin needs the light and the dark');
const chance = (good: boolean) => { const r = new Rng(.3); let n = 0; for (let i = 0; i < 4000; i++) if (pick(r, 'point', { hour: 23, rain: false, lit: true, good }) === 'moonfin') n++; return n / 4000; };
ok(chance(false) > .15 && chance(true) > chance(false), `with the light on it comes often enough: ${chance(false).toFixed(2)}, with better bait ${chance(true).toFixed(2)}`);
{ const r = new Rng(.2); ok(Object.entries(FISH).every(([id, f]) => { for (let i = 0; i < 200; i++) { const cm = size(r, id); if (cm < f.cm[0] || cm > f.cm[1]) return false; } return true; }), 'every fish has a size that fits it'); }

/** how often somebody lands a fish, and how long it takes. late: how many seconds they are behind what happens on the screen */
function fights(pull: number, line: number, late: number, hold = false) {
  const r = new Rng(.7), N = 200; let won = 0, secs = 0;
  for (let i = 0; i < N; i++) { const f = new Fight(r, pull, line), seen: boolean[] = []; while (!f.over && seen.length < 7200) { seen.push(f.dart <= 0 && f.strain < .7); f.tick(1 / 60, hold || seen[Math.max(0, seen.length - 1 - Math.round(late * 60))]); } if (f.over === 'won') { won++; secs += seen.length / 60; } }
  return { won: won / N, secs: secs / Math.max(1, won) };
}
for (const id in FISH) { const f = fights(FISH[id].pull, 1, .25); ok(f.won > .9 && f.secs > 5 && f.secs < 20, `${FISH[id].name} can be landed with the first rod: ${(f.won * 100).toFixed(0)}% in ${f.secs.toFixed(0)} s`); }
ok(Object.values(FISH).every((f) => fights(f.pull, 1.8, .6).won > .9), 'with the best rod slow hands land everything'); ok(fights(FISH.moonfin.pull, 1, .4).won < .5, 'which a moonfin on the first rod does not forgive'); ok(fights(FISH.herring.pull, 1, 0, true).won < .05, 'just holding the key lands nothing');

// ---------- the map ----------
const same = (a: any, b: any) => JSON.stringify(a, (_k, v) => (ArrayBuffer.isView(v) ? [...(v as any)] : v)) === JSON.stringify(b, (_k, v) => (ArrayBuffer.isView(v) ? [...(v as any)] : v));
const cells = [[4, 4], [5, 4], [4, 3], [0, 0], [4, 8]].map(([i, j]) => land.genCell(i, j));
ok(cells.every((c) => same(c, land.genCell(c.ci, c.cj))), 'the map is the same every time'); none([...new Set(cells.flatMap((c) => c.props.map((p) => p.k)))].filter((k) => k !== 'ceil' && !PROPS[k]), 'every thing on it exists');
const dry = (p: { x: number; y: number }) => !waterAt(p.x, p.y); none(Object.entries(AT).filter(([k, p]) => k !== 'pond' && !dry(p)).map(([k]) => k), 'every place is on dry land'); ok(land.genCell(4, 7).mat.every((m) => m === T.water), 'the sea goes on to the edge of the map');
ok(waterAt(AT.pier.x, AT.pier.y + 4) === 'pier' && waterAt(AT.pond.x, AT.pond.y) === 'pond' && waterAt(AT.osk.x - 26, AT.osk.y + 12) === 'shore' && waterAt(AT.tower.x, AT.tower.y + 14) === 'point', 'each kind of water is where the fish book says');

// ---------- the content ----------
none(checkStory(content, ['night', 'rain']), 'the story holds together'); none(checkLessons(lessons), 'so do the lessons'); none(checkFeats(feats), 'and the achievements'); none(checkScenes(scenes), 'and the scenes');
none(checkGoods(goods, { items: ITEM, stat: (k) => !!((STATS as any)[k] || (RULES as any)[k]), weapon: () => false, container: (k) => !!LOOT[k] }), 'and the shop');
none(Object.keys(ITEM).filter((k) => !goods.value[k]), 'every item has a price'); ok(feats.find((f) => f.id === 'all')!.n === Object.keys(FISH).length, 'the whole book is every fish there is'); ok(RODS.every(([k]) => ITEM[k]), 'every rod is an item');
process.exit(bad ? 1 : 0);
