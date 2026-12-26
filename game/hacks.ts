// What can be hacked in the demo: the yard's own network, which has to be broken into, and one street light at home to try it on.
// modules/hacking/README.md explains every field, and types.ts holds the shapes.
import type { Content } from '../modules/hacking/types';
import { HOME_AT, YARD_AT } from './map';

const yard = (x: number, y: number) => ({ net: 'yard', x: YARD_AT.x + x, y: YARD_AT.y + y });
const home = (x: number, y: number) => ({ net: 'home', x: HOME_AT.x + x, y: HOME_AT.y + y });

export const content: Content = {
  nets: [{ id: 'yard', name: 'Yard network', level: 1, camp: 'yard' }, { id: 'home', name: 'Your own network', open: true }],
  devices: [
    { id: 'home.lamp', kind: 'lamp', ...home(21, 38), a: 1.57, name: 'Garden light' },
    { id: 'yard.gate', kind: 'camera', ...yard(29.2, 48.6), a: 1.2, name: 'Gate camera' },
    { id: 'yard.depot', kind: 'camera', ...yard(34.6, 28.6), a: 1.1, name: 'Depot camera' },
    { id: 'yard.lamp', kind: 'lamp', ...yard(25, 40), name: 'Yard light' },
    { id: 'yard.speaker', kind: 'speaker', ...yard(47.5, 42) },
    // the map has these already, so nothing more is drawn
    { id: 'yard.bell', kind: 'bell', ...yard(36, 29.6), body: false },
    { id: 'yard.fuses', kind: 'power', ...yard(46, 18), body: false },
    // a roller door in the wall of the depot: the way in that no guard looks at
    { id: 'yard.door', kind: 'door', ...yard(34.4, 21.6), name: 'Roller door', body: false, edges: [[YARD_AT.x + 34, YARD_AT.y + 22, 'w'], [YARD_AT.x + 34, YARD_AT.y + 23, 'w']] },
    { id: 'yard.terminal', kind: 'terminal', ...yard(29.5, 18.8), a: 1.57, name: 'Office terminal', gives: { items: { scrap: 25 }, flag: 'yard.books', text: 'Deliveries, all of them at night. Twenty-five crates in, none out. Somebody owes the crossroads an explanation.' } },
  ],
};
