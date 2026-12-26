// A Recipe is what a designer sets, a Plot is the plan of the country (quick, for previews), and a MapDoc from modules/towns is the finished map.
import type { Region } from '../../src/api';
import type { XY } from '../towns/geo';
import type { LieDoc, MapDoc, MapSpec, PlaceSpec, TownSpec } from '../towns/types';

export type Kind = 'temperate' | 'desert' | 'jungle' | 'snow' | 'islands' | 'mixed';
export interface Recipe {
  v: 1; /** another number gives another country */ seed: number; /** side of the map in cells of 64 m, 12 to 128 */ cells: number; kind: Kind;
  /** 0 to 1: how much of the map is sea */ sea: number; /** 0 to 1 */ hills: number; /** 0 to 1: rain, for rivers, lakes, marsh and woods */ wet: number;
  /** how many of each. What does not fit is left out, and `notes` say so */ towns: number; farms: number; caves: number; marks: number;
  /** the school of the whole country */ region: Region; name?: string; /** cars somebody may take, as in MapSpec */ drive?: MapSpec['drive'];
  /** put there by the designer, never moved. Everything else keeps out of the way */ pins?: Pin[];
  /** 64 m squares as cj * 4096 + ci that belong to changes made by hand: nothing new is planned there */ keep?: number[];
}
export type Pin = { town: TownSpec } | { place: PlaceSpec };
/** Square grids of n x n samples, one for every STEP metres */
export interface Ground { n: number; /** metres, the sea is at 0 */ high: Float32Array; /** metres to the shore, above 0 in water */ sea: Float32Array; /** height of the water where it would stand, never below high */ level: Float32Array; /** 0 land, 1 sea, 2 lake */ water: Uint8Array; /** where water flows from here, -1 out of the map or into the sea */ down: Int32Array; /** the squares in the order water leaves them, sea first */ order: Int32Array }
/** A stretch of river without a joining. Points run downstream and z, the height of the water, never rises. */
export interface River { pts: XY[]; w: number; z: number[]; /** the river it runs into, 'sea', 'lake' or 'edge' */ into: number | 'sea' | 'lake' | 'edge' }
export interface Way { from: string; /** a town or place, or a point on an older road */ to: string | XY; pts: XY[]; look: 'highway' | 'road' | 'track'; name: string; /** the first and last point of each bridge */ bridges: [XY, XY][] }
export interface CaveSpot { id: string; name: string; x: number; y: number; seed: number }
export interface Plot {
  recipe: Recipe; ground: Ground; rivers: River[]; /** names from LANDS, and which one each square has */ looks: string[]; clime: Uint8Array;
  towns: TownSpec[]; places: PlaceSpec[]; caves: CaveSpot[]; ways: Way[]; /** where the player begins in a country without a town */ start?: XY; lie: LieDoc; notes: string[];
}
export type { MapDoc };
