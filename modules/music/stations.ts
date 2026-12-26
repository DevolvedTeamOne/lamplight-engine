// What is on the radio. A song is a style, a theme and a speed, so a station of your own needs no recordings.
import type { Station } from './types';
export const STATIONS: Station[] = [
  { id: 'coast', name: 'Coast Radio', songs: [{ title: 'Slack Tide', style: 'harbor', theme: 'harbor', bpm: 104 }, { title: 'Copper Kettle', style: 'hollow', theme: 'hollow', bpm: 92 }, { title: 'Porch Light', style: 'harbor', theme: 'home', bpm: 96 }, { title: 'Nine Miles of Barley', style: 'hollow', theme: 'wild', bpm: 100, shift: 2 }] },
  { id: 'night', name: 'Night Drive', songs: [{ title: 'Low Beams', style: 'neon', theme: 'neon', bpm: 100 }, { title: 'Redline', style: 'neon', theme: 'neon', bpm: 124, heat: 3 }, { title: 'Exit 14', style: 'neon', theme: 'road', bpm: 96 }, { title: 'Insert Coin', style: 'coin', theme: 'coin', bpm: 128 }] },
  { id: 'blue', name: 'The Blue Hour', songs: [{ title: 'Last Table', style: 'dusk', theme: 'road', bpm: 84 }, { title: 'Umbrella Weather', style: 'dusk', theme: 'home', bpm: 78 }, { title: 'What the Tide Took', style: 'dusk', theme: 'grief', bpm: 72 }, { title: 'Halfway There', style: 'dusk', theme: 'wild', bpm: 88, shift: -2 }] },
];
