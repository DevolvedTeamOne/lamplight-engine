// Seven places in seven styles, joined by roads, on 3 x 3 km. This whole map is the text below.
import { rooms } from '../../modules/editor/rooms';
import { townMap } from '../../modules/towns/index';

export const map = townMap({
  seed: 4, cells: 48, region: 'home', country: { name: 'The Lowlands', region: 'wild' }, land: 'green',
  start: 'inn', home: 'home', drive: { models: ['wagon', 'pickup', 'muscle'], share: 0.12 },
  rivers: [{ w: 22, pts: [[1180, 0], [1240, 420], [1130, 900], [1260, 1380], [1190, 1900], [1420, 2400], [1380, 3072]] }], lakes: [{ x: 2350, y: 1560, rx: 170, ry: 120 }],
  towns: [
    { id: 'ashford', name: 'Ashford', style: 'midtown', x: 700, y: 1500, r: 190, streets: ['Main Street'], landmarks: [{ id: 'home', name: 'Your place', kind: 'house', at: [40, 60], sign: false }, { id: 'green', name: 'Founders Green', ground: 'park', at: 'nw' }, { id: 'hall', name: 'Town Hall', kind: 'hall' }, { id: 'clinic', name: 'Ashford Clinic', kind: 'clinic', at: 'e' }, { id: 'inn', name: 'The Halfway Inn', kind: 'inn', at: [20, 0] }] },
    { id: 'stonegate', name: 'Stonegate', style: 'oldtown', x: 820, y: 560, r: 150, landmarks: [{ id: 'market', name: 'Old Market', ground: 'marketplace' }, { id: 'minster', name: 'The Minster', kind: 'church', at: 'n' }, { id: 'graves', name: 'Minster Yard', ground: 'graves', at: 'nw' }] },
    { id: 'lightwell', name: 'Lightwell', style: 'neon', x: 1900, y: 620, r: 210, region: 'gun', quarters: [{ id: 'core', name: 'The Core', at: 'centre' }, { id: 'docks', name: 'Cargo Side', at: 'e', look: 'works', mix: { warehouse: 5, factory: 2, garage: 1, flats: 1 } }, { id: 'warrens', name: 'The Warrens', at: 'sw', mix: { flats: 6, shop: 2, bar: 1, arcade: 1 } }], landmarks: [{ id: 'plaza', name: 'Halo Plaza', ground: 'square' }, { id: 'depot', name: 'Night Depot', ground: 'yard', at: 'e' }] },
    { id: 'kanal', name: 'Kanal', style: 'canals', x: 1660, y: 1540, r: 170, landmarks: [{ id: 'fishmarket', name: 'Fish Market', ground: 'marketplace', at: 'n' }] },
    { id: 'bellmont', name: 'Bellmont', style: 'rings', x: 2420, y: 2320, r: 200, landmarks: [{ id: 'crown', name: 'Crown Square', ground: 'square' }, { id: 'station', name: 'Bellmont Station', kind: 'station', at: 's' }] },
    { id: 'larkfield', name: 'Larkfield', style: 'suburb', x: 860, y: 2380, r: 200, landmarks: [{ id: 'school', name: 'Larkfield School', kind: 'school' }, { id: 'playpark', name: 'Lark Park', ground: 'park', at: 'se' }] },
    { id: 'millbrook', name: 'Millbrook', style: 'village', x: 340, y: 980, r: 130, landmarks: [{ id: 'chapel', name: 'Millbrook Chapel', kind: 'church' }] },
  ],
  places: [{ id: 'farm', name: 'Rook Farm', x: 420, y: 1960, ground: 'farm' }, { id: 'camp', name: 'Ridge Camp', x: 2700, y: 1100, ground: 'camp' }, { id: 'scrapyard', name: 'The Scrapyard', x: 1560, y: 2250, ground: 'yard' }],
}, { inside: rooms() });
export const land = map.land;
