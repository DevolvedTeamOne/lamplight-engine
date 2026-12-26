// Which recording becomes which sound. tools/pack.mjs reads this next to a folder of raw takes.
// The folder holds raw/<id>.mp3 and index.json, which looks like { "<id>": { "prompt": "the words it was made from" } }.
// [sound name, how the prompt starts, options]
//   p      pack file it goes in: core is loaded first; places and music get one file per sound
//   n      cut the take into up to n separate hits; max: longest one in seconds
//   loop   make it seamless; s: keep it stereo; under: play the code-made version below it, this many dB louder or softer
//   bus    sfx low foe ui amb voice music; db: how loud; r: how far it carries, in metres
// A name that code already makes is replaced by the recording. A new name just works: sound.play('its.name').
export const MAP = [
  // ['door.open', 'A heavy wooden door opens', { p: 'core', n: 3, max: 1.2, bus: 'sfx', db: -6, r: 24 }],
  // ['bed.city', 'Distant city traffic at night', { p: 'places', loop: 1, s: 1, bus: 'amb', db: -12, r: 0 }],
];
export const MUSIC = [
  // ['music.calm', 'Slow synth pads', { p: 'music', music: 1, loop: 1, bus: 'music', db: 0, r: 0 }],
];
