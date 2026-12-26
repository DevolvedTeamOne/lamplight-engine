// Which sounds get a line, which way the arrow points, and that nothing is said twice. Run: npm test -- captions
import { captions, way, wordFor, WORDS } from './index';
import { SOUNDS } from '../sound/src/registry.js'; import '../sound/src/mixer';
let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } };
const word = (s: string) => (wordFor(WORDS, s) || [''])[0];
ok(word('foe.scream') === 'Scream' && word('foe.idle.w') === 'Groaning', 'a sound takes the word of the longest start of its name'); ok(!word('ui.ok') && !word('music.fight') && !word('card.flip'), 'menus, cards and music stay quiet');
// the camera looks along the diagonal: +x -y is to the right on screen, +x +y is towards the viewer
ok(way(5, -5) === 0 && way(5, 5) === 2 && way(-5, 5) === 4 && way(-5, -5) === 6, 'arrows point the way it is on screen'); ok(way(10, 0) === 1 && way(0, 10) === 3 && way(-10, 0) === 5 && way(0, -10) === 7, 'also slanted'); ok(way(1, 1) === -1, 'no arrow for what is right here');
// every word belongs to a sound that exists, and every dangerous sound has one
const names = [...SOUNDS.keys()] as string[]; for (const k in WORDS) ok(names.some((s) => s === k || s.startsWith(k + '.')) || /^(foe|man|radio|talk)/.test(k), 'no sound is called ' + k); for (const s of names) if (/^(foe|horde|man)\./.test(s) && !/silent|drop|cut|none|dark|sick|bite/.test(s)) ok(word(s), s + ' has no word');
{ const cap = captions({ words: { 'my.gong': ['Gong', 2] } }), g: any = { settings: { sounds: 1 }, player: { x: 0, y: 0 } }; cap.init!(g);
  cap.hear('glass', { x: 9, y: 0 }); cap.hear('glass', { x: 3, y: 0 }); cap.hear('glass', { x: 30, y: 0 }); ok(cap.lines.length === 1 && cap.lines[0].x === 3, 'the same sound twice is one line, for the nearest'); cap.hear('door.open'); ok(cap.lines.length === 1, 'Important leaves small sounds out'); cap.hear('my.gong'); ok(cap.lines.length === 2, 'a game adds its own');
  g.settings.sounds = 2; cap.hear('door.open'); cap.hear('thunder'); cap.hear('dog.bark'); ok(cap.lines.length === 4, 'never more than four'); for (let i = 0; i < 40; i++) cap.update!(g, 0.1); ok(!cap.lines.length, 'lines go away'); g.settings.sounds = 0; cap.hear('glass'); ok(!cap.lines.length, 'off is off'); }
console.log(`captions: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
