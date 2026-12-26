// What a game hands to the hacking module, and what the module keeps in a save. Types only.
import type { Edge, Game } from '../../src/api';

/** What a device is. A game can add kinds of its own in `Content.kinds`. */
export type Kind = 'camera' | 'lamp' | 'door' | 'speaker' | 'bell' | 'power' | 'terminal' | (string & {});

export interface Device {
  id: string; kind: Kind; /** the network it hangs on */ net: string; x: number; y: number; /** level, 0 when missing */ lv?: number;
  /** shown in the list. Left out: the name of its kind */ name?: string;
  /** which way it looks, in radians: cameras and lamps */ a?: number;
  /** camera: metres it sees (13), half its angle of view (0.45), how far it swings to each side (0.6) */ range?: number; half?: number; sweep?: number;
  /** door: the edges it moves, each a tile and its side. x, y is only where the device itself hangs */ edges?: [number, number, 'n' | 'w'][];
  /** door: what stands there when shut (a garage door) and when open (an open door) */ shut?: Edge; open?: Edge;
  /** false when the map already has a prop for it and nothing has to be drawn */ body?: boolean;
  /** terminal: what copying its data brings, once */ gives?: { items?: Record<string, number>; flag?: string; text?: string };
  /** anything a kind of your own needs */ data?: any;
}

export interface Net {
  id: string; name: string; /** 1 to 3: how large the way in is, and how many watchers sit in it */ level?: number;
  /** a camp of armed people (see camp() in humans.ts): they come when a camera sees the player or a trace is finished */ camp?: string;
  /** nobody has to break in: its devices can be used at once */ open?: boolean;
}

/** One thing to do with a device. */
export interface Act {
  id: string; label: string; /** what it does, in one line */ about: string; /** charge it takes, of 100 */ cost: number; /** seconds until it works */ secs: number; /** how much of the trace it fills, 0 to 1 */ trace: number;
  /** left out: always possible */ can?(g: Game, d: Device, s: DeviceState): boolean;
  /** for a kind of your own. The kinds that come with the module do their work themselves */ run?(g: Game, d: Device, s: DeviceState): void;
}
export interface KindDef { name: string; /** an icon from pix.ICON */ icon?: string; acts: Act[] }

export interface Content { nets: Net[]; devices: Device[]; kinds?: Record<string, KindDef> }

export interface Options {
  /** 0 to 100 and more: how much charge fits, 100 when missing */ most?(g: Game): number; /** charge that comes back a second, 4 when missing */ regen?(g: Game): number;
  /** metres to a device in plain sight, 20 when missing */ range?(g: Game): number;
  /** from 0 up: every point takes one watcher out of the way in */ skill?(g: Game): number;
  /** may the player hack at all, or what is missing. Left out: always */ can?(g: Game): true | string;
  /** does this camera mind the player being there. Left out: always, unless its camp is beaten */ minds?(g: Game, d: Device): boolean;
  /** more devices that come and go, such as cars nearby. Asked twice a second */ more?(g: Game): Device[];
}

// ---------- state ----------
export interface DeviceState { /** switched off */ off?: boolean; /** a door that stands open */ open?: boolean; /** a camera shows an old picture until this moment (Game.t) */ loop?: number; /** once for each act that works only once */ done?: string[] }
export interface NetState { /** the player is in */ in?: boolean; /** 0 to 1: how close they are to finding the player */ trace: number; /** nobody gets in until this moment (Game.t) */ shut?: number }
export interface State { charge: number; nets: Record<string, NetState>; devices: Record<string, DeviceState> }
