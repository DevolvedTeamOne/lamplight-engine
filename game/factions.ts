// The demo's factions and the squares they fight over. The fields are explained in modules/factions/types.ts. Replace everything here for a new game.
import type { Look } from '../src/api';
import type { Content } from '../modules/factions/types';
import { squares } from './map';

const wear = (o: Partial<Look>): Look => ({ skin: '#c89068', hair: '#3a2a20', hairStyle: 'short', top: '#445566', topKind: 'jacket', legs: '#2f3442', shoes: '#241f1c', ...o });
const crew = (o: Partial<Look>) => [wear({ ...o, skin: '#e0b088', hair: '#7a4a28' }), wear({ ...o, skin: '#8a5a3c', hair: '#1c1818' }), wear({ ...o, skin: '#c08a60', hair: '#4a3226', hairStyle: 'pony' })];

const GIVES: Record<string, Record<string, number>> = { houses: { cloth: 3, food: 1 }, offices: { scrap: 5 }, park: { food: 2 } };

export const content: Content = {
  pay: 'scrap', least: 2, near: 120, reach: 220,
  sites: squares.map((s) => ({ ...s, r: 14, gives: GIVES[s.kind], alarm: { x: s.x + 5, y: s.y - 4 } })),
  factions: [
    {
      id: 'lamps', name: 'The Lanterns', color: '#e8b84a', temper: 'toll', toll: 6, strength: 38, seat: '15.13', likes: ['houses'], about: 'They keep the street lights on, and send you the bill.',
      leader: { name: 'Imke', look: wear({ hair: '#d8c8a8', hairStyle: 'bun', top: '#8a6a24', topKind: 'coat', skin: '#d8a880' }), kit: 'rifle' }, heir: 'Marlow', looks: crew({ top: '#a8842c', top2: '#3a3420', topKind: 'vest', stripe: '#f0d070' }), kits: ['club', 'pistol', 'club', 'shotgun'],
      says: { toll: ['The light costs. Six scrap, please.'], paid: ['Lovely. Mind the kerb.'], hail: ['Evening. Lamp’s lit.'], raid: ['Lights out for you!'] },
    },
    {
      id: 'dogs', name: 'The Copper Dogs', color: '#c8603a', temper: 'raid', strength: 34, seat: '18.17', likes: ['offices'], about: 'They strip the wiring out of anything that stands still.',
      leader: { name: 'Halden', look: wear({ hairStyle: 'mullet', hair: '#c8502c', top: '#5a3028', topKind: 'vest', beard: '#8a3a20' }), kit: 'shotgun' }, looks: crew({ top: '#7a3e2c', top2: '#2c2220', topKind: 'jacket' }), kits: ['blade', 'club', 'pistol', 'club'],
      says: { friend: ['Oi, it’s the useful one.'], raid: ['Take the lot!'] },
    },
    {
      id: 'green', name: 'The Allotment', color: '#6aa858', temper: 'open', strength: 26, seat: '13.15', likes: ['park'], from: 12, about: 'Gardeners with a rota. Do not step on the beans.',
      leader: { name: 'Sunniva', look: wear({ hair: '#2a2420', hairStyle: 'pony', top: '#4a7a44', topKind: 'apron', top2: '#d8d0b0', skin: '#a87048' }), kit: 'pistol' }, heir: 'Old Nev', looks: crew({ top: '#58804a', top2: '#c8c0a0', topKind: 'apron' }), kits: ['club', 'club', 'pistol'],
      says: { hail: ['Mind the beans.'], friend: ['Take a tomato. Go on.'] },
    },
    {
      id: 'watch', name: 'The Night Watch', color: '#7a8ad8', temper: 'guard', strength: 30, reserve: true, about: 'Former guards who never stopped guarding.',
      leader: { name: 'Captain Ruiz', look: wear({ top: '#2c3a6a', topKind: 'uniform', hat: 'cap', hatCol: '#22305a' }), kit: 'rifle' }, looks: crew({ top: '#34406e', top2: '#c8ccd8', topKind: 'uniform' }), kits: ['pistol', 'rifle', 'club'],
    },
  ],
};
