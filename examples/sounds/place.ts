// The small place of the sound board: woods, a field, a pond, a street, a house, a warehouse, and the cellar under the house, drawn beside it.
import { Edge } from '../../src/api';
export const W = 50, H = 24;
export interface Room { x: number; y: number; w: number; h: number; floor: string; type: string }
const ROOMS: Room[] = [
  { x: 26, y: 1, w: 8, h: 8, floor: 'carpet', type: 'house' }, { x: 34, y: 1, w: 7, h: 5, floor: 'tile', type: 'house' }, { x: 38, y: 6, w: 3, h: 2, floor: 'planks', type: 'house' }, { x: 26, y: 9, w: 15, h: 4, floor: 'planks', type: 'house' }, { x: 34, y: 6, w: 4, h: 3, floor: 'planks', type: 'house' }, { x: 38, y: 8, w: 3, h: 1, floor: 'planks', type: 'house' },
  { x: 26, y: 15, w: 23, h: 8, floor: 'concrete', type: 'warehouse' }, { x: 43, y: 1, w: 6, h: 11, floor: 'stone', type: '' },
];
/** stairs: one end in the hallway, the other in the cellar */ export const STAIRS: [number, number][] = [[40, 11], [44, 10]];
export const doors: { x: number; y: number; d: 'n' | 'w'; open: boolean; big?: boolean }[] = [{ x: 26, y: 11, d: 'w', open: false }, { x: 30, y: 9, d: 'n', open: false }, { x: 36, y: 6, d: 'n', open: false }, { x: 38, y: 7, d: 'w', open: false }, { x: 26, y: 18, d: 'w', open: false, big: true }, { x: 26, y: 19, d: 'w', open: false, big: true }];
const WINDOWS = new Set(['26,4,w', '29,1,n', '37,1,n', '26,21,w']);
const at = (x: number, y: number) => ROOMS.findIndex((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h), PART = (i: number) => (i === 4 || i === 5 ? 3 : i); // the hallway has a corner
export const room = (x: number, y: number): Room | null => ROOMS[at(Math.floor(x), Math.floor(y))] || null, indoor = (x: number, y: number) => !!room(x, y);
export function edge(x: number, y: number, d: 'n' | 'w'): number {
  const o = doors.find((q) => q.x === x && q.y === y && q.d === d); if (o) return o.open ? Edge.DoorOpen : o.big ? Edge.Garage : Edge.Door; if (WINDOWS.has(`${x},${y},${d}`)) return Edge.Window;
  return PART(at(x, y)) === PART(d === 'n' ? at(x, y - 1) : at(x - 1, y)) ? Edge.None : Edge.Wall;
}
const pond = (x: number, y: number) => ((x - 6.5) / 5.6) ** 2 + ((y - 19.5) / 3.3) ** 2 < 1;
export const zoneOf = (x: number, y: number) => { const r = room(x, y); return r ? (r.type || 'cellar') : x >= 41 && y < 14 ? 'nowhere' : x < 18 ? (y < 12 ? 'woods' : x < 13 && y > 15 ? 'pond' : 'field') : 'street'; };
export function floorAt(x: number, y: number): string { const r = room(x, y); if (r) return r.floor; if (x >= 42 && y < 13) return ''; if (x < 18) return pond(x, y) ? 'water' : x >= 10 && x < 11.5 && y > 11 ? 'gravel' : y < 12 ? 'leaflitter' : 'grass'; return x >= 19.5 && x < 24.5 ? 'asphalt' : x < 19.5 ? 'grass' : 'sidewalk'; }
/** nobody walks here */ export const solid = (x: number, y: number) => !floorAt(x + 0.5, y + 0.5);
export const trees: { x: number; y: number }[] = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) { const k = Math.sin(i * 12.9 + j * 78.2) * 43758.5, r = k - Math.floor(k); if (r > 0.25) trees.push({ x: 1 + i * 1.95 + r, y: 1 + j * 1.85 + ((r * 7) % 1) }); }
