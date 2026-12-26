// What a style, a theme and a radio station are made of. All of it is plain data: see README.md for the short notations.
/** how hot things are: 0 nobody minds you, 1 something is off, 2 hunted, 3 a fight, 4 a big one */
export type Heat = 0 | 1 | 2 | 3 | 4;

/** What one player of the band does. Patterns have one sign for each sixteenth of a bar, and bars are parted by |. */
export type Part =
  /** held chords, or struck where the pattern has an x */ | { k: 'chord'; p?: string; /** seconds between the notes of a strum */ strum?: number; /** only so many notes of the chord, from the top */ top?: number }
  /** a bass line or a ground that repeats: 1 the root of the chord, 3 its third, 5, 7, 8 an octave up, n a step that leads to the next chord, - holds, . rests */ | { k: 'line'; p: string }
  /** the notes of the chord one after the other: 0 the lowest, 1 the next, and so on */ | { k: 'arp'; p: string; /** let them ring to the end of the bar */ ring?: boolean }
  /** the tune of the theme. under: a second voice below it */ | { k: 'tune'; under?: boolean; /** only the first bar of four, as a memory of the tune */ bit?: boolean }
  /** root and fifth without end */ | { k: 'drone'; fifth?: boolean }
  /** drums, each with its own pattern: X loud, x normal, o soft, - very soft, ? sometimes. fill takes the place of p in the last bar of four */ | { k: 'beat'; p: Record<string, string>; fill?: Record<string, string> }
  /** a recording, or any other sound the mixer knows, that is `bars` bars long and starts on the first beat */ | { k: 'loop'; sound: string; bars: number };

export interface Layer {
  id: string; /** a name from NOTES in modules/sound/src/recipes/notes.js. Drums and loops need none */ inst?: string; part: Part;
  /** from and to which heat it plays */ on: [Heat, Heat];
  /** how full the piece has to be, 0 to 3. A piece starts empty, fills up and thins out again */ full?: number;
  /** only while this is true: 'night', 'day', 'rain', 'snow', 'storm', 'inside', 'drive', or a word of your own from tags() */ only?: string;
  /** dB */ vol: number; /** -1 left to 1 right */ pan?: number; /** how much of it goes into the room, 0 to 1 */ room?: number; /** the lowest and highest MIDI note it may play */ at?: [number, number];
}
export interface Style {
  name: string; /** beats per minute for each heat */ bpm: [number, number, number, number, number]; /** 0 straight, 0.33 a shuffle */ swing?: number; /** how loosely they play, in seconds */ loose?: number;
  /** seconds the room rings, and how much of it is heard */ room: [number, number];
  layers: Layer[]; /** what plays the short signals and the endings */ sting: { bright: string; big: string; sad: string; hold: string; low: string };
  /** the theme it was made with */ theme: string; /** dB for each heat, so that all styles are equally loud. Measured, see test.ts */ trim?: [number, number, number, number, number];
}
/** Chords are steps of the scale: 1 to 7, b2 a half step lower, 5M major, 4m minor, 1.5 only root and fifth, 4.7 with the seventh, 1.9 with the ninth, 5.4 with the fourth instead of the third. One for each bar. */
export interface Piece { chords: string; /** one sign for each eighth: 1 to 7 a step of the scale, ' an octave higher, , an octave lower, # and b, - holds, . rests */ tune?: string }
export interface Theme { key: string; scale: Scale; beats: 3 | 4; calm: Piece[]; tense: Piece; fight: Piece[]; /** it ends in major, even if it is a minor tune */ bright?: boolean }
export type Scale = 'major' | 'minor' | 'dorian' | 'mixolydian' | 'phrygian';

/** One note or drum of a bar. t and d are in beats. */
export interface Note { t: number; d: number; id: string; m: number; v: number; layer: string; pan?: number; /** ends by itself */ ring?: boolean }
export type Sting = 'find' | 'rare' | 'level' | 'place' | 'danger' | 'wonder' | 'grief' | 'boss' | 'done';
export type Finish = 'won' | 'away' | 'down' | 'rest';

/** heat 3 makes a fast song out of the music for a fight. shift: half steps up or down */
export interface Song { title: string; style: string; theme: string; bpm?: number; shift?: number; heat?: Heat }
export interface Station { id: string; name: string; songs: Song[] }
