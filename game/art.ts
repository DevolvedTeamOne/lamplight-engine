// Every picture the world is built from, by name. The engine draws all of them in code, so the game runs with no image files.
// Painted sheets replace them later without touching anything else: see SHEETS at the bottom and tools/cut.cjs.
// Limits: 128 surfaces, and 255 layers in total (surfaces + fronts + marks / 4).

/** Ground, wall, roof and cloth surfaces, 2 metres to a tile.
 *  name, average colour when it is used as ground, pattern to draw (its own name when left out), and how it takes prints: soft, or deep (every step shows). */
export const SURFACES: [name: string, ground: string, like?: string, prints?: 'soft' | 'deep'][] = [
  // the engine looks these up by name: keep them all, in any order after plain and cloth
  ['plain', '#777777'], ['cloth', '#777777'], ['asphalt', '#475370'], ['concrete', '#80808f'], ['grass', '#4b683b', undefined, 'soft'], ['dirt', '#6f5941', undefined, 'soft'], ['brick', '#7a4a3e'], ['siding', '#777777'], ['planks', '#8a6a48'], ['tile', '#aaa79c'], ['carpet', '#5a5e78'], ['shingle', '#777777'], ['corrugated', '#777777'], ['glass', '#777777'], ['bark', '#777777'], ['leaves', '#777777'], ['metal', '#7c8388'], ['wallpaper', '#777777'], ['gravel', '#85837c', undefined, 'soft'], ['water', '#1f3a48'], ['crop', '#8a7440', undefined, 'soft'], ['tar', '#33364a'], ['plaster', '#777777'], ['stone', '#7b7c7c'], ['frost', '#9fb4c8', undefined, 'deep'], ['mud', '#4c4432', undefined, 'deep'], ['char', '#3a3432'], ['rug', '#6a6072'], ['cobble', '#6e6a70'], ['fur', '#777777'], ['needles', '#777777'], ['stripes', '#777777'], ['spots', '#777777'], ['chainlink', '#777777'], ['sidewalk', '#7f8094'], ['leaflitter', '#7a5a38', undefined, 'soft'], ['fallen', '#777777'], ['coping', '#777777'], ['plaid', '#777777'], ['knit', '#777777'], ['leather', '#777777'], ['tiger', '#777777'],
  ['asphalt2', '#475370'], ['brick2', '#a39a98'], ['siding2', '#777777'], ['logs', '#7a4e36'], ['block', '#80808f'], ['rust', '#777777'], ['slate', '#777777'], ['checker', '#a49a94'], ['floor', '#8a5c3a'], ['panel', '#777777'], ['floral', '#777777'], ['lino', '#b0a284'], ['moss', '#5a6a2a', 'grass', 'soft'], ['snow', '#c2d2ec', 'frost', 'deep'], ['plow', '#5e3a30', 'crop', 'deep'], ['plate', '#6e7686'],
  // extra ones, free to use, rename or drop
  ['sand', '#cfa678', 'dirt', 'deep'], ['ash', '#5f5b68', 'dirt', 'deep'], ['ice', '#79b0d6', 'glass'], ['grating', '#4c5262'], ['hazard', '#a08030'], ['steelpanel', '#7e8498'], ['hexfloor', '#6a7088'], ['circuit', '#2c4650'], ['labtile', '#c4c8d0', 'tile'], ['rubble', '#6a6668', 'gravel', 'soft'], ['solar', '#2a3c66'], ['resin', '#38405c', 'plaster'],
];

/** Flat pictures that stand upright: doors, windows, furniture faces, posters. One per layer, drawn in a 48 x 52 cell from its top left corner.
 *  name, width, height, then the part to use when only the door leaf is wanted (x0 y0 x1 y1). */
export const FRONTS: [name: string, w: number, h: number, crop?: [number, number, number, number]][] = [
  ['doorhouse', 24, 50], ['doorshop', 26, 50], ['doorbarn', 34, 50], ['doorsteel', 26, 50], ['doorjail', 28, 50], ['doorchurch', 26, 50], ['doorscreen', 24, 50],
  // the eight windows: a lit one and a dark one for homes, broken, boarded, shop, tall, ward, arched
  ['winblinds', 40, 45], ['wincurtain', 40, 45], ['winbroken', 40, 45], ['winboards', 40, 45], ['winshop', 45, 44], ['winglass', 32, 46], ['winward', 43, 45], ['winarch', 42, 46],
  ['poster1', 34, 38], ['poster2', 34, 38], ['poster3', 34, 38], ['poster4', 34, 38], ['poster5', 34, 38], ['poster6', 34, 38],
  // for props: use the name as a box's surface in def()
  ['vending', 32, 50], ['terminal', 36, 30], ['serverrack', 28, 50], ['monitors', 46, 34], ['shutter', 46, 48], ['lockers', 46, 48], ['airlock', 44, 48], ['adboard', 46, 26],
];
/** A piece of a front under a name of its own: [name, front it borrows, x0, y0, x1, y1]. */
export const PARTS: [string, string, number, number, number, number][] = [['locker1', 'lockers', 0, 0, 15, 48]];

/** Flat pictures for the ground, for world.mark() and cell decals. 48 x 48 each, four to a layer, so keep the count a multiple of four. */
export const MARKS = ['tiretracks', 'boottracks', 'redfootprints', 'pawtracks', 'hooftracks', 'redpool', 'redspatter', 'dragtrail', 'casings', 'brokenglass', 'scorch', 'crater', 'puddle', 'mudpuddle', 'oil', 'papers', 'bulletholes', 'crackedground', 'manhole', 'draingrate', 'roadarrow', 'leaves', 'cables', 'chalkcircle',
  // left by modules/ground
  'mudprints', 'reddrops', 'skidmarks', 'wheelmud'];

/** Painted sheets that replace the drawn pictures. Eight cells to a row; names in reading order; '-' skips a cell.
 *  Make them with tools/cut.cjs, then for example:
 *    import surfaces from './art/surfaces.png';
 *    export const SHEETS = [{ kind: 'surface', url: surfaces, names: 'asphalt concrete - brick'.split(' ') }];
 *  Fronts and marks may have any size up to the cell: it is read from the transparent edge. */
export const SHEETS: { kind: 'surface' | 'front' | 'mark'; url: string; names: string[] }[] = [];

// ---------- the palette of the built world ----------
/** tree crowns, bushes and the leaves on the ground pick from these */ export const LEAVES = ['#4f8a4a', '#6a9a48', '#3f7a52', '#7fa04a', '#5a8f3c'];
/** how many leaves lie around: 1 is late autumn, 0 is none */ export const LITTER = .25;
/** the two ends of the grass colour */ export const GRASS = ['#456a38', '#78964c'];
/** pulls every wall of a kind towards one colour, by a share, so a street holds together */ export const WALL_PULL: Record<string, [string, number]> = { brick: ['#8a4c4a', .35], siding: ['#a9aeb0', .2], corrugated: ['#5c6f88', .3], concrete: ['#7d7f92', .3], stone: ['#7a7a92', .3], planks: ['#8a5c3c', .3] };
/** the same for roofs: pitched, then flat */ export const ROOF_PULL: [string, number][] = [['#555a80', .4], ['#3a4058', .6]];
export const AWNINGS = ['#c8323a', '#2f6f63', '#2f5f9a', '#7a4a9a', '#b9742a'], DOORS = ['#85332b', '#3b5c6b', '#4d6b4d', '#735438'];
/** pictures that turn up on walls, inside and outside */ export const POSTERS = ['poster1', 'poster2', 'poster3', 'poster4'], POSTERS_OUT = ['poster5', 'poster6', 'poster2'];
