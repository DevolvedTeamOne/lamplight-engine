// The map comes out of the map editor: abbey.json is what "Save and share" gave. `npm run editor -- examples/dungeon` opens it again.
import { rooms } from '../../modules/editor/rooms';
import { landOf, type MapDoc } from '../../modules/towns/index';
import doc from './abbey.json';
import './props';

export const map = landOf(doc as unknown as MapDoc, { inside: rooms() });
export const land = map.land;

/** what the levels are called on the screen, from the ground down */
const FLOORS = ['The Ruined Abbey', 'The Crypt', 'The Frozen Cells', 'The Bell Vault'];
Object.assign(land, { placeAt: () => FLOORS[-((window as any).g?.world.level || 0)] || FLOORS[0] });

/** A marker that was put down in the editor (People, "Marker"), by its name. The rest of the game asks for places here, so moving one in the editor is enough. */
export function at(name: string) {
  const s = map.doc.spots.find((q) => q.tag === name); if (!s) { console.warn(`There is no marker "${name}" in abbey.json`); return { ...land.start, lv: 0 }; } // no error, or the editor could not open the map to add it
  return { x: s.x, y: s.y, lv: (s as { lv?: number }).lv || 0 };
}
/** every marker whose name begins like this */
export const all = (start: string) => map.doc.spots.filter((q) => q.tag.startsWith(start)).map((q) => ({ name: q.tag, ...at(q.tag) }));
