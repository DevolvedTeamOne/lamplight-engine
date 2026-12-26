// Weapons, the dead, and what lies in their graves. The tables of the demo are changed in place: whatever is not mentioned here stays as it was.
import type { Look } from '../../src/api';
import type { Rng } from '../../src/util';
import { ANIMALS, BASES, FAFF, FAUNA, ITEM, LOOT, PRE, RANK, SUF, foeLook as clothes } from '../../game/data';
export * from '../../game/data';

// ---------- weapons ----------
// The keys stay, because the engine picks the model by them. No powder and no shells down here, only a crossbow.
for (const k of ['pistol', 'shotgun', 'rifle', 'crowbar']) delete BASES[k];
const as = (k: string, o: Partial<(typeof BASES)[string]>) => Object.assign(BASES[k], o);
as('machete', { name: 'Short sword', dmg: 19 }); as('bat', { name: 'Oak club' }); as('axe', { name: 'Woodcutter’s axe' }); as('sledge', { name: 'War hammer' }); as('crossbow', { mag: 1, dmg: 52, w: 7 });

const word = (t: typeof PRE, k: string, name: string, line: string) => Object.assign(t[k], { name, line });
word(PRE, 'wired', 'Humming', 'It answers when the bell rings.'); word(PRE, 'taped', 'Balanced', 'Somebody practised with this, every day.'); word(PRE, 'chained', 'Long', 'It keeps going after you stop.'); word(PRE, 'sawtooth', 'Barbed', 'It does not come out the way it went in.');
word(SUF, 'night', 'of the Long Night', 'It has never seen a sunrise.'); word(SUF, 'road', 'of the Pilgrim', 'Notches on the grip, one for each day of walking.'); word(SUF, 'crowds', 'of the Procession', 'A ribbon from a feast day.'); word(SUF, 'guarding', 'of the Watch', 'Two keys on one chain.');

// ---------- the dead ----------
/** A short game: more to learn from every fight, and blows that count */
export const FDMG = 11; for (const [k, xp] of [['common', 20], ['marked', 60], ['grim', 170]] as const) RANK[k].xp = xp;
Object.assign(FAFF.shielded, { name: 'Shieldbearer', wood: '#6a4a34' }); Object.assign(FAFF.caller, { name: 'Chanting', info: 'Wakes the others' }); Object.assign(FAFF.frozen, { name: 'Frostbound' }); Object.assign(FAFF.toxic, { name: 'Bloated' }); Object.assign(FAFF.silent, { name: 'Shade' });
export const foeName = (r: Rng) => 'Brother ' + r.pick(['Anselm', 'Cuthbert', 'Odo', 'Lambert', 'Wystan', 'Benno', 'Ivo']);
const ROBES = ['#5a4636', '#4a3e44', '#5c5244', '#443a34'];
/** Monks, long dead. Traits keep the colours they have in the demo, so that they can be told apart at a glance. */
export function foeLook(r: Rng, affix: string[]): Look {
  const skin = r.pick(['#cfcab0', '#b9bda6', '#a8b0a4']), robe = { topKind: 'coat', legs: '#3a322e', shoes: '#3a2c24', skin, hairStyle: r.ch(0.6) ? 'bald' : 'thin', hair: '#8a8580', hat: undefined, glasses: false } as Partial<Look>;
  if (!affix.length) return { ...clothes(r, []), ...robe, top: r.pick(ROBES), top2: '#2e2622', cloth: undefined, bag: undefined, harness: undefined, stripe: undefined, build: r.r(0.8, 0.95) } as Look;
  return { ...clothes(r, affix), topKind: 'coat', hat: affix.includes('shielded') ? 'helmet' : undefined, stripe: undefined, legs: robe.legs, shoes: robe.shoes } as Look;
}
// only what lives in a graveyard at night
for (const k in FAUNA) FAUNA[k] = [['crow', 5], ['owl', 4], ['rat', 6]].filter(([a]) => ANIMALS[a as string]) as [string, number][];

// ---------- finds ----------
for (const k of ['rounds', 'shells', 'fuel', 'battery', 'repairkit', 'meat']) delete ITEM[k];
Object.assign(ITEM.scrap, { name: 'Silver', icon: 'coin', info: 'Pays the sexton, and mends blades at a fire' }); Object.assign(ITEM.food, { name: 'Bread', info: 'Keeps you going for a while' });
Object.assign(ITEM, { ironkey: { name: 'Iron key', icon: 'star', info: 'It belongs to the gate at the end of the crypt' }, bonekey: { name: 'Bone key', icon: 'star', info: 'Small, and carved with a bell' } });
for (const k in LOOT) LOOT[k].rows = LOOT[k].rows.filter(([item]) => !['rounds', 'shells', 'fuel', 'battery', 'repairkit'].includes(item));
Object.assign(LOOT, {
  coffin: { empty: 0.2, n: [1, 2], rows: [['scrap', 9, 2, 5], ['bandage', 4, 1, 1], ['bolts', 4, 2, 4]], card: 0.16, weapon: 0.2 },
  niche: { empty: 0.35, n: [1, 1], rows: [['scrap', 8, 1, 4], ['bolts', 5, 2, 5], ['cloth', 3, 2, 4]], card: 0.12, weapon: 0.05 },
  body: { empty: 0.6, n: [1, 1], rows: [['scrap', 6, 1, 3], ['bolts', 3, 1, 3], ['bandage', 1, 1, 1]], card: 0, weapon: 0 },
} satisfies typeof LOOT);
