// The kinds of plants there are, as numbers. src/flora draws them.
import type { Kind } from './types';

const GOLD = ['#b8562a', '#cc8c2c', '#9e3f2a', '#d6a43a', '#c06a2a'], AMBER = ['#dcb23a', '#e6c456', '#d09a30'], RED = ['#c8372a', '#d8562c', '#b02c30', '#e07a30'];
export const KINDS: Record<string, Kind> = {
  oak: { shape: 'tree', autumn: GOLD, wood: 8 }, birch: { shape: 'tree', thick: 0.2, autumn: AMBER, wood: 5 }, maple: { shape: 'tree', autumn: RED, wood: 7 },
  willow: { shape: 'tree', thick: 0.4, autumn: AMBER, wood: 7 }, poplar: { shape: 'tree', thick: 0.26, autumn: AMBER, wood: 6 },
  apple: { shape: 'tree', name: 'Pick apples', thick: 0.26, autumn: ['#c9a03a', '#b8862e'], blossom: true, fruit: { col: '#cf3a2c', give: 'food', n: 2, from: 0.58, to: 0.82, again: 5 }, wood: 4 },
  cherry: { shape: 'tree', name: 'Pick cherries', thick: 0.24, autumn: ['#d06a3a', '#c4503a'], blossom: true, fruit: { col: '#a81c30', give: 'food', n: 1, from: 0.44, to: 0.58, again: 5 }, wood: 4 },
  scots: { shape: 'tree', green: true, wood: 7 }, pine: { shape: 'tree', green: true, wood: 7 }, fir: { shape: 'tree', green: true, wood: 7 }, palm: { shape: 'tree', green: true, thick: 0.28, wood: 3 }, dead: { shape: 'tree', green: true, wood: 4 }, sapling: { shape: 'tree', thick: 0.08, autumn: AMBER, wood: 1 },
  bush: { shape: 'bush', autumn: ['#a8482c', '#c08a34', '#8a5a30'] }, berry: { shape: 'bush', name: 'Pick berries', autumn: ['#9a3c30', '#b0582e'], fruit: { col: '#b4243c', give: 'food', n: 1, from: 0.5, to: 0.8, again: 3 } }, fern: { shape: 'bush', autumn: ['#8a6a30'] },
  reed: { shape: 'stalk', autumn: ['#a48f58'] }, corn: { shape: 'stalk', name: 'Pick corn', field: true, autumn: ['#c2a14e'], fruit: { col: '#e0b83c', give: 'food', n: 2, from: 0.6, to: 0.84 }, grows: 7 },
  wheat: { shape: 'crop', name: 'Pick wheat', tall: 0.75, leaves: '#8fae4c', autumn: ['#d8b454'], fruit: { col: '#e2c060', give: 'food', n: 1, from: 0.5, to: 0.84 }, grows: 5 }, tomato: { shape: 'crop', name: 'Pick tomatoes', tall: 0.8, leaves: '#4c8a3e', fruit: { col: '#d83c28', give: 'food', n: 2, from: 0.4, to: 0.78 }, grows: 5 },
  cabbage: { shape: 'head', name: 'Pick cabbage', leaves: '#7fae72', fruit: { col: '#a8cc8c', give: 'food', n: 2, from: 0.28, to: 0.9 }, grows: 4 }, pumpkin: { shape: 'head', name: 'Pick pumpkin', tall: 0.34, leaves: '#5f8a44', fruit: { col: '#d87c28', give: 'food', n: 3, from: 0.58, to: 0.9 }, grows: 7 },
};
