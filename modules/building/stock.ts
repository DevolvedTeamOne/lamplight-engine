// The standard materials and pieces. A game takes these, changes them, or writes its own.
import type { Material, Piece } from './types';

export const MATERIALS: Material[] = [
  { id: 'wood', name: 'Wood', matter: 'wood', tough: 150, wall: 'planks', col: '#b98d5e', floor: 'planks', tint: 1, item: 'scrap', cost: 1 },
  { id: 'brick', name: 'Brick', matter: 'brick', tough: 130, wall: 'brick', col: '#b0654e', floor: 'cobble', tint: 7, item: 'scrap', cost: 2 },
  { id: 'concrete', name: 'Concrete', matter: 'concrete', tough: 220, wall: 'block', col: '#a7a9ad', floor: 'concrete', tint: 7, item: 'scrap', cost: 3 },
  { id: 'steel', name: 'Steel', matter: 'metal', tough: 420, wall: 'plate', col: '#8c98a6', floor: 'plate', tint: 15, item: 'scrap', cost: 4 },
];

export const PIECES: Piece[] = [
  { id: 'room', name: 'Room', info: 'Drag out a whole room: walls, floor, roof and a door', tab: 'walls', how: 'room' },
  { id: 'wall', name: 'Wall', info: 'Drag to draw a row of them', tab: 'walls', how: 'edge', code: 1 },
  { id: 'door', name: 'Door', info: 'You and your friends open it, claws have to break it', tab: 'walls', how: 'edge', code: 4 },
  { id: 'window', name: 'Window', info: 'Light and a view, and the weakest part of a wall', tab: 'walls', how: 'edge', code: 2 },
  { id: 'arch', name: 'Doorway', info: 'A way through without a door', tab: 'walls', how: 'edge', code: 12 },
  { id: 'fence', name: 'Fence', info: 'Slows them down. You can climb it', tab: 'walls', how: 'edge', code: 6, of: ['wood'], size: 0.5 },
  { id: 'chain', name: 'Chain fence', info: 'You see through it and nobody climbs it', tab: 'walls', how: 'edge', code: 7, of: ['steel'], size: 0.5 },
  { id: 'rail', name: 'Railing', info: 'For the edge of a roof', tab: 'walls', how: 'edge', code: 9, of: ['steel'], size: 0.25 },

  { id: 'floor', name: 'Floor', info: 'Drag to cover an area', tab: 'floors', how: 'floor', size: 0.5 },
  { id: 'roof', name: 'Flat roof', info: 'You can walk on it and build another storey', tab: 'floors', how: 'roof', size: 0.5 },
  { id: 'gable', name: 'Pitched roof', info: 'Drag it over a whole house', tab: 'floors', how: 'gable', size: 0.5 },
  { id: 'stairs', name: 'Stairs', info: 'Four metres long, up to the next level', tab: 'floors', how: 'stairs', size: 3, of: ['wood', 'concrete', 'steel'] },

  { id: 'bed', name: 'Bed', info: 'Sleep here, and wake up here when you go down', tab: 'home', how: 'thing', prop: 'b.bed', does: 'bed', hp: 60, of: [], needs: { scrap: 3 } },
  { id: 'store', name: 'Storage chest', info: 'Opens your storage wherever you put it', tab: 'home', how: 'thing', prop: 'b.chest', does: 'store', hp: 90, of: [], needs: { scrap: 3 } },
  { id: 'bench', name: 'Workbench', info: 'Rework weapons without going home', tab: 'home', how: 'thing', prop: 'b.bench', hp: 90, of: [], needs: { scrap: 5 } },
  { id: 'fire', name: 'Campfire', info: 'Warmth, light and rest', tab: 'home', how: 'thing', prop: 'campfire', does: 'fire', hp: 40, of: [], needs: { scrap: 1 } },
  { id: 'table', name: 'Table', info: 'Somewhere to put your elbows', tab: 'home', how: 'thing', prop: 'table', hp: 40, of: [], needs: { scrap: 1 } },
  { id: 'chair', name: 'Chair', info: 'For company', tab: 'home', how: 'thing', prop: 'chair', hp: 20, of: [], needs: { scrap: 1 } },

  { id: 'generator', name: 'Generator', info: 'Plenty of power, but it drinks fuel and they can hear it', tab: 'power', how: 'thing', prop: 'genset', does: 'generator', hp: 120, of: [], needs: { scrap: 6 }, gives: 12 },
  { id: 'solar', name: 'Solar panel', info: 'Silent, and only by day', tab: 'power', how: 'thing', prop: 'b.solar', does: 'solar', hp: 40, of: [], needs: { scrap: 5 }, gives: 4 },
  { id: 'battery', name: 'Battery box', info: 'Keeps what is left over for the night', tab: 'power', how: 'thing', prop: 'b.battery', does: 'battery', hp: 60, of: [], needs: { scrap: 4 }, keeps: 40 },
  { id: 'lamp', name: 'Lamp', info: 'A warm light for a room', tab: 'power', how: 'thing', prop: 'b.lamp', does: 'lamp', hp: 15, of: [], needs: { scrap: 1 }, takes: 1 },
  { id: 'flood', name: 'Floodlight', info: 'Lights up the yard so you see them coming', tab: 'power', how: 'thing', prop: 'b.flood', does: 'flood', hp: 50, of: [], needs: { scrap: 3 }, takes: 3 },
  { id: 'switch', name: 'Switch', info: 'Cuts off everything behind it', tab: 'power', how: 'thing', prop: 'b.switch', does: 'switch', hp: 25, of: [], needs: { scrap: 1 } },
  { id: 'wire', name: 'Wire', info: 'Click one thing, then another. Do it again to cut the wire', tab: 'power', how: 'wire', of: [] },

  { id: 'barrel', name: 'Rain barrel', info: 'Fills in the rain and waters the plants around it', tab: 'garden', how: 'thing', prop: 'b.barrel', does: 'barrel', hp: 50, of: [], needs: { scrap: 2 } },
  { id: 'planter', name: 'Vegetable bed', info: 'Grows food while you do something better', tab: 'garden', how: 'thing', prop: 'b.plant0', does: 'planter', hp: 40, of: [], needs: { scrap: 2 } },

  { id: 'boards', name: 'Barricade', info: 'Nail up to three boards over any door or window', tab: 'defence', how: 'boards', of: ['wood'] },
  { id: 'plates', name: 'Metal plates', info: 'Bolt sheets of metal onto any wall or door', tab: 'defence', how: 'plates', of: ['steel'], size: 0.5 },
  { id: 'bags', name: 'Sandbags', info: 'Cover that stops bullets', tab: 'defence', how: 'thing', prop: 'sandbags', hp: 220, of: [], needs: { scrap: 2 } },
  { id: 'spikes', name: 'Spikes', info: 'Hurts and slows whoever walks over them', tab: 'defence', how: 'thing', prop: 'b.spikes', does: 'spikes', hp: 260, of: [], needs: { scrap: 2 } },
  { id: 'alarm', name: 'Alarm bell', info: 'Rings when something comes near', tab: 'defence', how: 'thing', prop: 'alarmbell', does: 'alarm', hp: 40, of: [], needs: { scrap: 2 } },
  { id: 'shock', name: 'Shock plate', info: 'Needs power. Stuns whoever steps on it', tab: 'defence', how: 'thing', prop: 'b.shock', does: 'shock', hp: 120, of: [], needs: { scrap: 3 }, takes: 2 },
  { id: 'sentry', name: 'Sentry gun', info: 'Needs power and rounds. Shoots what comes for you', tab: 'defence', how: 'thing', prop: 'b.sentry', does: 'sentry', hp: 120, of: [], needs: { scrap: 8 }, takes: 3 },
  { id: 'post', name: 'Guard post', info: 'A friend stands guard here and mends what breaks', tab: 'defence', how: 'thing', prop: 'b.post', does: 'post', hp: 60, of: [], needs: { scrap: 2 } },

  { id: 'mend', name: 'Mend', info: 'Makes damaged and broken pieces whole again', tab: 'tools', how: 'mend', of: [] },
  { id: 'remove', name: 'Take down', info: 'You get everything back. Furniture you find gives scrap too', tab: 'tools', how: 'remove', of: [] },
];
export const TABS: [Piece['tab'], string][] = [['walls', 'Walls'], ['floors', 'Floors'], ['home', 'Home'], ['power', 'Power'], ['garden', 'Garden'], ['defence', 'Defence'], ['tools', 'Tools']];
