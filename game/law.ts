// The demo's law: one force, its station, where it answers, and laws that can be bought. The fields are explained in modules/law/types.ts. Replace everything here for a new game.
import type { Look } from '../src/api';
import type { Content } from '../modules/law/types';
import { HOME_AT, SHOP_AT, STATION_AT } from './map';

const wear = (o: Partial<Look>): Look => ({ skin: '#c89068', hair: '#3a2a20', hairStyle: 'short', top: '#2c4470', top2: '#c8ccd8', topKind: 'uniform', legs: '#232a3c', shoes: '#15161c', hat: 'cap', hatCol: '#1c2a48', ...o });
const looks = [wear({}), wear({ skin: '#8a5a3c', hair: '#1c1818' }), wear({ skin: '#e0b088', hair: '#8a4a28', hairStyle: 'bun' }), wear({ skin: '#a87048', hair: '#2a2420', beard: '#2a2420', build: 1.1 })];
/** once around a block, on the pavement */
const block = (c: { x: number; y: number }) => [[3.6, 3.6], [60.4, 3.6], [60.4, 60.4], [3.6, 60.4]].map(([x, y]) => ({ x: c.x + x, y: c.y + y }));

export const content: Content = {
  pay: 'scrap', call: 'phone', secs: 6, forget: 48, jail: { hours: 2, takes: 'unpaid' }, crimes: [],
  forces: [{
    id: 'watch', name: 'The Constables', one: 'a constable', color: '#6f9ae8', looks, kits: ['club'], armed: ['pistol', 'club', 'pistol', 'shotgun'], honest: 0.5, price: 60, days: 5, replace: 24, car: { model: 'wagon', cols: ['#e8ecf2', '#1c2436'] },
    tiers: [
      { from: 10, n: 1, act: 'stop', name: 'Wanted for a word', search: 25 }, { from: 25, n: 2, act: 'arrest', name: 'Wanted', search: 40 },
      { from: 55, n: 4, act: 'shoot', name: 'Wanted, dangerous', search: 60 }, { from: 85, n: 7, act: 'shoot', name: 'Everybody is out for you', search: 80 },
    ],
    says: { stop: ['A word, if you please.', 'Hold on. Something was reported.'], arrest: ['Stop! In the name of the town!', 'You are coming with me.'], shoot: ['Drop it! Now!', 'Down on the ground!'], lost: ['Where did they go?', 'They were just here.'], found: ['There! That fits!', 'That is the one!'], bribed: ['Must have been somebody else.'], honest: ['Put that away. That is another line on the form.'], desk: ['Forms are on the left.', 'Take a number. It is one.'] },
  }],
  stations: [
    { id: 'house', force: 'watch', name: 'Old Quarter station', ...STATION_AT, staff: 6, beats: [block(HOME_AT), block(SHOP_AT)], posts: [{ x: 0, y: 0, a: Math.PI / 2 }, { x: 2, y: 0.2, a: Math.PI / 2 }, { x: -6.5, y: -3.4, a: -Math.PI / 2 }, { x: -3.9, y: -3.4, a: -Math.PI / 2 }, { x: 0, y: 0, a: Math.PI / 2 }, { x: 6.6, y: -4.8, a: 0 }], desk: { x: 0, y: 1.9 }, out: { x: 0.9, y: 9.4 }, locker: { x: 7, y: -5.7 } },
    { id: 'squad', force: 'watch', name: 'The back room', x: STATION_AT.x + 5, y: STATION_AT.y - 5, staff: 3, from: 3, looks: [wear({ top: '#22262e', topKind: 'vest', hat: 'helmet', hatCol: '#20242c' })], kits: ['rifle', 'shotgun', 'rifle'], tough: 2 },
  ],
  areas: [{ id: 'old', name: 'Old Quarter', force: 'watch', districts: ['old'] }, { id: 'market', name: 'Market Side', force: 'watch', districts: ['market'] }, { id: 'fields', name: 'The Fields', districts: ['fields'] }],
  laws: [
    { id: 'curfew', name: 'Curfew', about: 'Nobody on the street between ten at night and five in the morning.', crime: 'broke', price: 40, warn: 'There is a curfew. Off the street.', grace: 8, when: (g) => (g.hour >= 22 || g.hour < 5) && !g.world.indoor(g.player.x, g.player.y) },
    { id: 'hands', name: 'No weapons in hand', about: 'Carry what you like, but keep it down in town.', crime: 'broke', price: 30, warn: 'Weapon down, please.', grace: 5, when: (g) => !!g.player.weapon && (g.player as any).ready > 0.5 && !(g as any).hot },
    { id: 'shots', name: 'No shooting in town', about: 'Whatever you are shooting at.', crime: 'broke', price: 50, event: 'noise', test: (_g, e) => e.src === 'gun' },
  ],
  buyers: [{ id: 'lamps', name: 'The Lanterns', side: 'f:lamps', income: 12, wants: { curfew: true } }, { id: 'dogs', name: 'The Copper Dogs', side: 'f:dogs', income: 9, wants: { curfew: false, hands: false } }],
};
