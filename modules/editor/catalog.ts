// What the palettes offer, sorted into drawers. Everything comes from the engine's and the game's own lists, so a prop or surface that a game adds turns up by itself under "More".
import { ANIMALS } from '../../game/data';
import { MARKS } from '../../game/art';
import { Edge } from '../../src/api';
import { PROPS } from '../../src/props';
import { TEX } from '../../src/tex';
import { SCENERY } from '../../src/mesh';
import { VEHICLES } from '../vehicles/data';
import { KINDS } from '../towns/kinds';
import { nice } from '../../src/kit';

export type Drawer = [title: string, names: string[]];
function sort(all: string[], drawers: Record<string, string>): Drawer[] { const left = new Set(all), out: Drawer[] = []; for (const t in drawers) { const n = drawers[t].split(' ').filter((k) => left.delete(k)); if (n.length) out.push([t, n]); } if (left.size) out.push(['More', [...left]]); return out; }

export const props = (): Drawer[] => sort(Object.keys(PROPS).filter((k) => k !== 'bush'), {
  Street: 'streetlamp lantern bench hydrant mailbox phone kiosk newsrack vending adsign neonbar planter trashbags dumpster powerbox acunit utility barrier flagpole floodlight statue fountain well signpost',
  Garden: 'campfire hay logs rock boulder cragrock cragrock2 cragspire cragstone snowrock snowspire cairn driftwood cart trough cactus tent scarecrow swing slide cafetable stall',
  'Parked cars': 'parked parked2 parked3 parked4 parked5 wreck truck',
  'Living room': 'sofa armchair tv table chair bookshelf floorlamp nightlamp ceil bulb stash mapwall radio',
  Bedroom: 'bed dbed wardrobe dresser',
  'Kitchen and bath': 'fridge stove counter sink toilet bath basin',
  'Shop and bar': 'shelf register bar stool booth screen',
  Office: 'desk terminal monitors serverrack locker lockers tubelight',
  Workshop: 'workbench toolbox machine genset barrel crate pallet spool pump canopy vat antenna',
  'Clinic and camp': 'gurney medcab milcrate sandbags barricade firebarrel alarmbell tower silo',
});
export const surfaces = (): Drawer[] => sort(TEX.filter((n) => !['plain', 'cloth', 'glass', 'bark', 'leaves', 'siding', 'siding2', 'shingle', 'slate', 'curtain', 'leather', 'wallpaper', 'floral', 'panel', 'corrugated', 'plaster', 'awning', 'water', 'solar', 'metal', 'resin', 'rust', 'logs'].includes(n)), {
  Nature: 'grass dirt sand gravel moss leaflitter pinefloor mud snow frost ice ash rubble crop plow',
  Street: 'asphalt asphalt2 sidewalk concrete cobble stone brick brick2 block tar hazard grating',
  Floors: 'planks floor tile checker labtile lino carpet hexfloor plate steelpanel circuit',
});
export const trees = ['oak', 'maple', 'birch', 'poplar', 'willow', 'cherry', 'apple', 'pine', 'fir', 'scots', 'palm', 'dead', 'sapling', 'bush', 'berry', 'fern', 'flower', 'grass', 'reed', 'shroom', 'corn', 'wheat', 'tomato', 'cabbage', 'pumpkin'];
export const walls: [number, string][] = [[Edge.Wall, 'Wall'], [Edge.Window, 'Window'], [Edge.Door, 'Door'], [Edge.Arch, 'Opening'], [Edge.Garage, 'Garage door'], [Edge.Fence, 'Wooden fence'], [Edge.Chain, 'Wire fence'], [Edge.Hedge, 'Hedge'], [Edge.HighWall, 'High wall'], [Edge.Gate, 'Gate'], [Edge.Rail, 'Railing'], [Edge.Boarded, 'Boarded window']];
export const cars = (): [string, string][] => Object.keys(VEHICLES).map((k) => [k, (VEHICLES as any)[k].name || nice(k)]);
export const animals = () => Object.keys(ANIMALS);
export const marks = () => [...MARKS];
export const kinds = (): Drawer[] => sort(Object.keys(KINDS), {
  Homes: 'house cottage villa rowhouse flats shack', 'Shops and food': 'shop market bakery diner bar inn arcade', 'Work': 'office tower garage workshop warehouse factory barn', 'For everybody': 'hall school clinic police church station',
});
/** colours a wall or roof usually has */ export const isCar = (k: string) => !!SCENERY[k];
