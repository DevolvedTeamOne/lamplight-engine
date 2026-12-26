// What this module is given and what it gives back. Types only.
import type { Game, Look, Module, Person } from '../../src/api';

/** Metres. A line is a list of [x, y]. */
export type XY = [number, number];
export type StreetClass = 'main' | 'side' | 'highway' | 'road' | 'track';
/** The road network: crossings and ends (nodes), and the stretches between them (links). Same shape as the map of the town tools, so that one fits as it is. */
export interface RoadNet {
  streets: { id: number; cls: StreetClass; look: { /** half the width of the roadway */ half: number; /** parked cars along the kerb: the lanes keep clear of them */ cars?: number; /** lanes each way, 1 when missing */ lanes?: number; /** metres a second, instead of the one for its class */ speed?: number } }[];
  nodes: { id: number; x: number; y: number; links: number[] }[];
  links: { id: number; a: number; b: number; street: number; len: number; pts: XY[] }[];
}

/** One vehicle, as the vehicles module keeps it. Only what is used here. */
export interface Car { uid: string; model: string; seed: number; x: number; y: number; a: number; hp: number; wrecked: boolean; lights: boolean; owned: boolean; guest?: boolean; paint?: [string, string]; parts: { id: string; mk: number }[] }
export interface CarLive { u: number; w: number; yaw: number; steer: number; throttle: number; brake: number; wheel: number; kick: number; rpm: number }
export interface CarInput { throttle: number; brake: number; steer: number; hand: boolean }
export interface CarDef { kind: string; L: number; W: number; wb: number; top: number; accel: number; brake: number; grip: number; seats: number; mass: number }
/** What this module needs from the vehicles module. modules/vehicles fits as it is. */
export interface Cars {
  fleet(): Car[]; live(v: any): CarLive; spawn(model: any, x: number, y: number, a: number): Car; remove(v: any): void;
  /** moved by physics with this input */ driven: Map<string, CarInput>; /** set down by us every frame */ rails: Set<string>;
  VEHICLES: Record<string, CarDef>; roofOf(model: any): number;
}

export interface TrafficOptions {
  roads: RoadNet; cars: Cars;
  /** vehicle models with weights: { wagon: 6, bus: 1 } */ mix?: Record<string, number>;
  /** drive on the left */ left?: boolean;
  /** most cars on the road at once. 0 for none, and only pursuits use the roads */ most?: number;
  /** 0 to 1: how busy it is now. Left out: a curve over the day, less in heavy rain */ busy?: (g: Game) => number;
  /** which crossings have lights. Left out: where a main street or highway meets at least three others */ lights?: (node: RoadNet['nodes'][number], net: RoadNet) => boolean;
  /** somebody to put on the street when the player takes a car. Left out: the driver is not seen */ driver?: (car: Car) => { look: Look } & Partial<Person>;
}

// ---------- cars with an order: police, rivals, ambulances ----------
/** go: drive there and stop. chase: get to the target. search: look around that point. home: drive back calmly. wait: stand still, for people to get in and out. */
export type Mode = 'go' | 'chase' | 'search' | 'home' | 'wait';
export interface Goal {
  mode: Mode; /** where to; in a chase, where the target was last seen */ x: number; y: number; /** which way it was going there, metres a second */ vx?: number; vy?: number;
  /** the car sees the target and knows it. Only then does the driver use its real position, and only for 0.6 s after the last steer() */ contact?: boolean;
  /** follows; the others cut off and block */ lead?: boolean; /** nobody has reached the target yet: they make up time while they are far out of sight */ haste?: boolean;
}
export interface UnitSpec { id: string; /** where it sets off: a station or a beat */ x: number; y: number; /** whose it is */ force?: string; /** 1 to 5: 1 follows, 2 cuts off, 3 leans on the target and sets up roadblocks, 4 rams, 5 rams hard */ tier?: number; seats?: number; car?: { model?: string; /** body and trim */ cols?: string[]; /** parts by id, up to Mk III */ parts?: Record<string, number>; /** false for no beacon, or its two colours */ beacon?: false | [string, string] } }
export interface UnitAt { x: number; y: number; a: number; speed: number; stopped: boolean; /** seconds that the target's vehicle has been held in */ boxed: number; car: Car | null }
export interface Drive {
  /** puts a unit on the road. False when no road is near, so it cannot go by car */ send(g: Game, unit: UnitSpec, goal: Goal): boolean;
  /** a new order, about four times a second */ steer(g: Game, id: string, goal: Goal): void;
  /** null when it is wrecked, taken or gone */ at(g: Game, id: string): UnitAt | null;
  /** 0 to 1: how well somebody in that car could see the player now, from distance, light, fog and what stands between. Says nothing about whether they know who it is */ sees(g: Game, id: string): number;
  /** takes it off the road: at once when out of view, else it drives off first */ recall(g: Game, id: string): void;
}

// ---------- cars on an errand: a taxi, a bus, a delivery ----------
export interface Trips {
  /** Sends a car to a place. It drives with the traffic, keeps to its lane and the lights, pulls over there and waits: 'traffic.arrived' { id, v }. A new id comes from out of sight, a known one gets a new place to go. False when no road leads there */ send(g: Game, id: string, x: number, y: number, model?: string): boolean;
  /** null when it is gone, wrecked or taken */ at(id: string): { car: Car; there: boolean; /** metres of road to go */ left: number } | null;
  /** back into everyday traffic, where it drives off and is forgotten */ release(id: string): void;
}

// ---------- a whole pursuit in one call ----------
export type ChaseEnd = 'lost' | 'caught' | 'off';
export interface ChaseSpec {
  id: string; /** 1 to 5: how many come, and how rough they are */ level?: number;
  /** where units set off, nearest first. Left out: from roads out of sight */ from?: { x: number; y: number }[];
  /** the look of each unit */ unit?: (n: number) => UnitSpec['car']; /** most units at once; 1, 2, 3, 4 and 6 by level when missing */ most?: number;
  /** 0 to 1, what a unit makes of what it sees: known faces, another car. Left out: a changed vehicle is recognised from 0.3 of the distance */ knows?: (g: Game, seen: number, unitId: string) => number;
  /** seconds without anybody seeing the target until it is over; 9 and 3 per level when missing */ patience?: number; /** ends by itself as 'caught' when the target is boxed in for this many seconds. Left out: chase.boxed is sent and the pursuit goes on */ catchAfter?: number;
}
export interface Chase { id: string; level: number; state: 'chase' | 'search'; x: number; y: number; /** seconds since anybody saw the target */ blind: number; units: string[] }
export type TrafficModule = Module & {
  /** on g.drive too */ drive: Drive;
  /** on g.chase too */ chase: { start(spec: ChaseSpec): Chase; end(id: string, how?: ChaseEnd): void; get(id: string): Chase | null };
  /** on g.trips too */ trips: Trips;
  /** another road network, when the map around the player changes. Cars on it find the nearest lane again */ setRoads(net: RoadNet): void;
  /** a way for vehicles, as points along the lanes */ route(x: number, y: number, tx: number, ty: number): { x: number; y: number }[] | null;
  /** the green light for a crossing: null without lights, else 0 or 1 for the direction that may go, or -1 while all wait */ light(node: number): number | null;
  /** what is on the road now */ census(): { cars: number; loose: number; waiting: number; units: number; blocks: number };
};
