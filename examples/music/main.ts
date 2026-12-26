// The music of the engine on one page: six bands, five moods, every tune, signal and ending, and a radio to walk away from.
//   node build.cjs examples/music     makes dist/music.html
// It runs the real band from modules/music and the real mixer, only the conductor is you.
import { STATIONS, STYLES, THEMES } from '../../modules/music/index';
import { Player } from '../../modules/music/player';
import { Book, Radios, type Set0 } from '../../modules/music/radio';
import { Room } from '../../modules/music/room';
import type { Finish, Heat, Sting } from '../../modules/music/types';
import { Mixer } from '../../modules/sound/src/mixer';
import { Edge } from '../../src/api';
import jersey from '../../fonts/jersey-20-latin-400-normal.woff2';
import slab from '../../fonts/zilla-slab-latin-600-normal.woff2';

const MOODS: [string, string, string][] = [['Calm', 'Nobody minds you', '#17333f'], ['Uneasy', 'Something is off', '#33294a'], ['Hunted', 'They are after you', '#5c3420'], ['Fight', 'Here they come', '#7a1f28'], ['Swarm', 'Far too many', '#98151b']];
const ENDS: [Finish, string][] = [['won', 'You win'], ['away', 'You get away'], ['down', 'You go down'], ['rest', 'It just ends']], SIGNALS: [Sting, string][] = [['find', 'A find'], ['rare', 'A rare find'], ['level', 'Level up'], ['done', 'Job done'], ['place', 'A new place'], ['wonder', 'A wonder'], ['danger', 'Danger'], ['boss', 'A named foe'], ['grief', 'A friend is lost']];
const BAND: Record<string, string> = { dusk: 'Piano, vibraphone, strings, brushes', harbor: 'Guitar, flute, accordion, marimba', neon: 'Slow synthesizers, a gated snare', hollow: 'Steel strings, pump organ, boots', deep: 'Voices, bells, bowed iron', coin: 'Four voices of an old console' };
const TUNES: Record<string, string> = { road: 'Road', harbor: 'Harbor', neon: 'Neon', hollow: 'Hollow', deep: 'Deep', coin: 'Coin', home: 'Home', wild: 'Open country', menace: 'Menace', grief: 'Grief' }, WHEN: [string, string][] = [['night', 'Night'], ['rain', 'Rain'], ['drive', 'Driving']];
const PLAYS: Record<string, string> = { felt: 'Piano', epiano: 'Electric piano', vibe: 'Vibraphone', box: 'Music box', bell: 'Bells', marimba: 'Marimba', guitar: 'Guitar', pick: 'Plucked synth', stac: 'Short strings', upright: 'Double bass', synbass: 'Synth bass', cello: 'Cello', strings: 'Strings', shiver: 'Trembling strings', pad: 'Synth pad', air: 'Air', harmonium: 'Pump organ', accordion: 'Accordion', choir: 'Choir', flute: 'Flute', brass: 'Brass', lead: 'Synth lead', sub: 'Low note', iron: 'Bowed iron', chip: 'Square wave', chiptri: 'Triangle wave', drum: 'Drums' };

// ---------- the page
document.title = 'Game music, live'; document.getElementById('c')?.remove(); document.getElementById('s')?.remove();
for (const [n, u] of [['Jersey', jersey], ['Slab', slab]]) new FontFace(n, `url(${u})`).load().then((f) => document.fonts.add(f), () => {});
const css = document.createElement('style'); css.textContent = `
:root{color-scheme:dark;--mood:#17333f;--ink:#fbf1dc;--dim:#dccfc4;--key:rgba(10,8,16,.42);--hot:#ffd166}
*{box-sizing:border-box;min-width:0}html,body{height:auto;overflow:visible;background:var(--mood);transition:background .7s}body{margin:0;color:var(--ink);font:17px/1.45 Slab,Georgia,serif;overflow-x:clip}
.in{max-width:1240px;margin:auto;padding:0 max(16px,3vw)}header.in{display:flex;flex-wrap:wrap;gap:10px 24px;align-items:center;justify-content:space-between;padding-block:18px 10px}
h1,h2,button,label,output,select,#now,#band{font-family:Jersey,ui-monospace,monospace;font-weight:400}h1{font-size:44px;line-height:1;margin:0}h2{font-size:27px;line-height:1.1;margin:0 0 8px}p{margin:0 0 12px;max-width:64ch;color:var(--dim)}
button,select{font-size:20px;line-height:1.1;min-height:44px;padding:8px 14px;border:0;border-bottom:4px solid rgba(0,0,0,.35);background:var(--key);color:var(--ink);cursor:pointer;touch-action:manipulation}button:hover{background:rgba(10,8,16,.62)}button:active{border-bottom-width:1px;margin-top:3px;min-height:41px}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--ink);outline-offset:2px}button[aria-pressed=true]{background:var(--hot);color:#2b1606}
canvas{display:block;width:100%;height:clamp(230px,40vh,400px);background:rgba(8,6,14,.34)}#now{font-size:22px;min-height:32px;padding-top:12px}#band{font-size:18px;color:var(--dim);display:flex;flex-wrap:wrap;gap:0 16px;min-height:52px;align-content:start}#band b{font-weight:400;color:var(--hot)}
#moods{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:8px 0 10px}#moods button{min-height:74px;font-size:28px;padding:8px 6px}#moods small{display:block;font:15px/1.25 Slab,Georgia,serif;margin-top:3px}
.row{display:flex;flex-wrap:wrap;gap:8px}.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr));gap:30px 44px;padding-block:30px}#styles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}#styles button{text-align:left}#styles small{display:block;font:15px/1.25 Slab,Georgia,serif;margin-top:3px}
label{font-size:20px;display:block}input[type=range]{width:100%;height:28px;accent-color:var(--hot);margin:0;display:block}.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px 20px;margin-top:12px;align-items:end}
.gives{display:grid;grid-template-columns:max-content minmax(0,1fr) 62px;gap:6px 12px;align-items:center;font:20px/1.2 Jersey,monospace;margin-top:14px}.gives i{display:block;height:14px;background:rgba(8,6,14,.4)}.gives i b{display:block;height:100%;width:0;background:var(--hot)}.gives span:nth-child(3n){text-align:right}
footer{padding-bottom:40px}@media(max-width:620px){h1{font-size:36px}#moods{grid-template-columns:repeat(6,minmax(0,1fr))}#moods button{grid-column:span 2;font-size:24px;min-height:66px}#moods button:nth-child(n+4){grid-column:span 3}#moods small{font-size:14px}}@media(prefers-reduced-motion:reduce){html,body{transition:none}}`; document.head.append(css);
const app = document.createElement('div'); document.body.append(app); app.innerHTML = `
<header class="in"><h1>Game music, live</h1><div class="row"><button id="play">Play</button><button id="tale">Play a whole night</button></div></header>
<canvas id="roll" aria-label="The notes as they are played, high ones above and low ones below, drums at the bottom."></canvas>
<main class="in"><div id="now" aria-live="polite">Press Play, then change the mood.</div><div id="band"></div><div id="moods"></div>
<div class="row" id="ends"></div>
<div class="cols">
<section><h2>Who plays</h2><div id="styles"></div><label style="margin:12px 0">Tune<select id="tune" style="width:100%"></select></label><div class="row" id="when"></div></section>
<section><h2>Short signals</h2><p>They take their notes from the chord that sounds right now. Try one in the middle of a fight.</p><div class="row" id="signals"></div><h2 style="margin-top:26px">Volume</h2><div class="pair"><label>Music<input id="vm" type="range" min="0" max="1" step="0.01" value="1"></label><label>Everything<input id="va" type="range" min="0" max="1" step="0.01" value="0.9"></label></div></section>
<section><h2>Make room</h2><p>The music steps back for whatever matters more.</p><div class="row"><button id="talk">Somebody talks</button><button id="engine" aria-pressed="false">Big engine</button><button id="blast">Blast</button></div>
<div class="gives"><span>Voice range</span><i><b id="gm"></b></i><span id="tm">0 dB</span><span>Bass</span><i><b id="gl"></b></i><span id="tl">0 dB</span><span>All of it</span><i><b id="ga"></b></i><span id="ta">0 dB</span></div></section>
<section><h2>Radio in the world</h2><p>A radio plays the same songs in its own small speaker, and the score keeps quiet meanwhile.</p><div class="row" id="stations"></div><div class="row" id="kinds" style="margin:8px 0"></div><div class="pair"><button id="wall" aria-pressed="false">Wall in between</button><label>Distance <output id="farOut"></output><input id="far" type="range" min="1" max="28" step="0.5" value="2"></label></div></section></div>
<footer>Keys 1 to 5 change the mood, 0 is silence. Everything is made in code while you listen. Loudness, tuning and the beat were set by meter, so your ears have the last word.</footer></main>`;
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E, press = (id: string, on: (b: HTMLElement, i: number) => boolean) => [...$(id).children].forEach((b, i) => b.setAttribute('aria-pressed', String(on(b as HTMLElement, i))));
const add = (id: string, label: string, note: string, go: () => void) => { const b = document.createElement('button'); b.textContent = label; if (note) { const s = document.createElement('small'); s.textContent = note; b.append(s); } b.onclick = go; $(id).append(b); return b; };

// ---------- the band
const mix = new Mixer(); let P: Player, room: Room, radio: Radios, style = 'dusk', tune = '', mood: Heat | -1 = -1, station = -1, kind: Set0['kind'] = 'radio', wall = false, motor = false, tale: [number, string, () => void][] = [], taleT = 0, tuning = false; const tags = new Set<string>(), drawn: { at: number; secs: number; m: number; id: string; v: number }[] = [], lit = new Map<string, number>();
mix.lx = 0.5; mix.ly = 0.5; mix.inside = true; mix.g = { world: { edge: (x: number, _y: number, d: string) => (wall && d === 'w' && x === 1 ? Edge.Wall : Edge.None), indoor: () => true } };
async function wake() { if (!mix.ctx) { mix.start(); mix.volume('master', 0.9); } else mix.start(); if (P! || !mix.ready) return; room = new Room(mix); P = new Player(mix, room.in, STYLES[style], THEMES[STYLES[style].theme]); P.bars = 0; radio = new Radios(mix, new Book(STATIONS, STYLES, THEMES)); P.heard = (n, at, secs) => { drawn.push({ at, secs: n.ring ? Math.max(secs, 0.25) : secs, m: n.m, id: n.id, v: n.v }); lit.set(n.id.startsWith('drum.') ? 'drum' : n.id, at + Math.max(0.35, secs)); if (drawn.length > 900) drawn.splice(0, 300); }; P.over = (_how, until) => { still = until; }; } let still = 0, say = ''; const cut = () => { tale = []; say = ''; };
const theme = () => THEMES[tune || STYLES[style].theme];
async function play(h: Heat, bar = h ? 0 : 4) { await wake(); if (station >= 0) tuneIn(-1); mood = h; show(); const fresh = !P.on; if (fresh) { P.change(STYLES[style], theme()); P.comp.tags = tags; tuning = true; await P.warm(h); tuning = false; if (mood !== h || P.on) return; } P.play(h, 0.1, bar); P.prepare(); show(); }
function swap() { if (!P!) return; const on = P.on, h = P.heat; P.stop(0.2); P.change(STYLES[style], theme()); P.comp.tags = tags; if (on) { tuning = true; P.warm(h).then(() => { tuning = false; if (!P.on && mood === h) { P.play(h, 0.15, h ? 0 : 4); P.prepare(); } }); } show(); }
async function end(how: Finish) { await wake(); mood = -1; P.finish(how); show(); }
function silence() { mood = -1; cut(); P?.stop(0.4); tuneIn(-1); show(); }
async function tuneIn(st: number) { station = st; if (st >= 0) { await wake(); mood = -1; cut(); if (P.on) P.finish('rest'); } show(); }
async function signal(k: Sting) { await wake(); if (!P.on) P.change(STYLES[style], theme()); for (const n of P.comp.sting(k, P.on)) await mix.need(n.id.startsWith('drum.') ? n.id : mix.note(n.id, n.m)!.id); P.sting(k); }
function chat() { wake().then(() => { for (let i = 0; i < 5; i++) setTimeout(() => mix.play('man.chat', { vol: 1.6, late: 3000 }), i * 620); }); }

MOODS.forEach(([a, b], h) => add('moods', a, b, () => { cut(); play(h as Heat); })); ENDS.forEach(([k, l]) => add('ends', l, '', () => { cut(); end(k); })); add('ends', 'Silence', '', silence);
for (const k in STYLES) add('styles', STYLES[k].name, BAND[k] || '', () => { style = k; swap(); if (mood < 0 && station < 0) play(0); }); SIGNALS.forEach(([k, l]) => add('signals', l, '', () => signal(k))); WHEN.forEach(([k, l]) => add('when', l, '', () => { tags.has(k) ? tags.delete(k) : tags.add(k); show(); if (mood !== 0) { cut(); play(0); } }));
add('stations', 'Off', '', () => tuneIn(-1)); STATIONS.forEach((s, i) => add('stations', s.name, '', () => tuneIn(i))); (['radio', 'jukebox', 'car'] as const).forEach((k) => add('kinds', { radio: 'Radio', jukebox: 'Jukebox', car: 'Car' }[k], '', () => { kind = k; show(); }));
$('tune').innerHTML = '<option value="">The one it was written for</option>' + Object.keys(THEMES).map((k) => `<option value="${k}">${TUNES[k] || k}</option>`).join(''); $('tune').onchange = () => { tune = $<HTMLSelectElement>('tune').value; swap(); };
$('play').onclick = () => (mood >= 0 || station >= 0 ? silence() : play(0)); $('talk').onclick = chat; $('blast').onclick = () => { wake().then(() => mix.play('blast', { late: 4000 })); }; $('engine').onclick = () => { motor = !motor; wake().then(show); }; $('wall').onclick = () => { wall = !wall; show(); };
const far = $<HTMLInputElement>('far'); far.oninput = () => { $('farOut').textContent = far.value + ' m'; }; far.oninput(null as any); $('vm').oninput = () => mix.volume('music', +$<HTMLInputElement>('vm').value); $('va').oninput = () => mix.volume('master', +$<HTMLInputElement>('va').value);
// a night in a minute and a half
$('tale').onclick = async () => { await wake(); silence(); taleT = 0; tale = [[0.1, 'You walk home.', () => play(0)], [17, 'Someone tells you something.', chat], [24, 'A window breaks somewhere.', () => { mix.play('glass', { vol: 0.5, lp: 3000 }); play(1); }], [37, 'They have seen you.', () => play(2)], [48, 'They are here.', () => play(3)], [60, 'A car blows up.', () => mix.play('blast.car', { late: 4000 })], [62, 'And now all of them.', () => play(4)], [75, 'You win.', () => end('won')], [84, 'In the pocket of the last one, something rare.', () => signal('rare')], [92, 'You walk on.', () => play(0)], [100, '', () => {}]]; P.prepare(); show(); };
addEventListener('keydown', (e) => { if ((e.target as HTMLElement).matches('select,input') || e.metaKey || e.ctrlKey) return; if (e.key >= '1' && e.key <= '5') { cut(); play((+e.key - 1) as Heat); } if (e.key === '0') silence(); });

function show() {
  press('moods', (_b, i) => i === mood); press('styles', (_b, i) => Object.keys(STYLES)[i] === style); press('when', (_b, i) => tags.has(WHEN[i][0])); press('stations', (_b, i) => i - 1 === station); press('kinds', (b) => b.textContent!.toLowerCase() === kind); $('engine').setAttribute('aria-pressed', String(motor)); $('wall').setAttribute('aria-pressed', String(wall));
  document.documentElement.style.setProperty('--mood', MOODS[Math.max(0, mood)][2]); $('play').textContent = mood >= 0 || station >= 0 ? 'Stop' : 'Play';
}
show();

// ---------- the picture: time runs from right to left, the line is now
const cv = $<HTMLCanvasElement>('roll'), c = cv.getContext('2d')!, HUE: Record<string, string> = {}; const FAMILY: [RegExp, string][] = [[/^(felt|epiano|vibe|box|bell|marimba|chip)$/, '#ffd166'], [/^(guitar|pick|stac)$/, '#f4a259'], [/^(upright|synbass|sub|chiptri)$/, '#7fd1c7'], [/^(cello|flute|brass|lead|accordion)$/, '#ff8a6b'], [/./, '#b9a9e8']]; for (const k in PLAYS) HUE[k] = FAMILY.find(([r]) => r.test(k))![1];
function paint(now: number) {
  const k = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); } c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); const line = w * 0.9, sec = Math.max(70, w / 9), floor = h - 46, y = (m: number) => floor - 8 - ((m - 30) / 62) * (floor - 22);
  if (P!) for (const b of P.log) { const x = line + (b.t - now) * sec; if (x < 0 || x > w) continue; c.fillStyle = b.bar % 4 ? 'rgba(251,241,220,.10)' : 'rgba(251,241,220,.26)'; c.fillRect(x, 0, b.bar % 4 ? 1 : 2, h); }
  c.fillStyle = 'rgba(8,6,14,.3)'; c.fillRect(0, floor, w, h - floor);
  for (const n of drawn) { const x = line + (n.at - now) * sec, l = n.secs * sec; if (x > w || x + l < 0) continue; const on = n.at <= now && n.at + Math.min(n.secs, 0.9) > now, past = n.at + n.secs < now; if (n.id.startsWith('drum.')) { const low = /kick|boom|taiko|stomp|tom|heart/.test(n.id), mid = /snare|clap|rim|clack|anvil|block|brush/.test(n.id), r = 2 + n.v * 5; c.fillStyle = Math.abs(n.at - now) < 0.09 ? '#fff' : `rgba(251,241,220,${past ? 0.45 : 0.85})`; c.fillRect(x - r / 2, floor + (low ? 34 : mid ? 21 : 9) - r / 2, r, r); continue; }
    c.globalAlpha = (past ? 0.42 : on ? 1 : 0.7) * (0.45 + n.v * 0.55); c.fillStyle = on ? '#fff6e0' : HUE[n.id] || '#fff'; const t = 3 + n.v * 4; c.beginPath(); c.roundRect(x, y(n.m) - t / 2, Math.max(3, l - 2), t, 2); c.fill(); c.globalAlpha = 1; }
  c.fillStyle = '#fbf1dc'; c.fillRect(line, 0, 2, h); if (!drawn.length) { c.font = '26px Jersey, monospace'; c.textAlign = 'center'; c.fillText('Silence', w * 0.4, h * 0.45); }
}
let last = performance.now(), nt = 0;
function tick(t: number) {
  const dt = Math.min(0.1, (t - last) / 1000); last = t; if (P!) {
    const now = mix.ctx.currentTime; room.tick(dt); P.tick(); if (tale.length) { taleT += dt; while (tale.length && tale[0][0] <= taleT) { const q = tale.shift()!; say = q[1]; const rest = tale; q[2](); tale = rest; } }
    radio.sets.clear(); if (station >= 0) { const d = +far.value; radio.sets.set('a', { x: kind === 'car' ? 0.5 : 0.5 + d, y: 0.5, st: station, r: kind === 'jukebox' ? 44 : 30, vol: kind === 'jukebox' ? 0.95 : 0.62, near: kind === 'car', kind }); } radio.tick(now, 1); mix.loop('engine', 'engine.truck', motor ? { vol: 1, pitch: 0.9 + Math.sin(now * 0.7) * 0.25 } : null);
    if ((nt -= dt) < 0) { nt = 0.12; const G = room.gives, set = (b: string, l: string, v: number) => { $(b).style.width = Math.min(100, (-v / 12) * 100) + '%'; $(l).textContent = Math.round(v) + ' dB'; }; set('gm', 'tm', G.mid); set('gl', 'tl', G.low); set('ga', 'ta', G.all);
      const who = (say ? say + ' ' : '') + (station >= 0 ? `${STATIONS[station].name}: ${radio.title('a', now) || 'between two songs'}` : P.on ? `${STYLES[style].name} plays ${TUNES[tune || STYLES[style].theme]}, ${Math.round((P.beat && 60 / P.beat) || 0)} beats a minute` : now < still ? 'The last chord' : tuning ? 'The band is tuning up' : 'Silence'); if ($('now').textContent !== who) $('now').textContent = who;
      const L = [...lit].filter(([, u]) => u > now).map(([k]) => PLAYS[k] || k); $('band').innerHTML = [...lit].filter(([, u]) => u > now - 3).map(([k]) => PLAYS[k] || k).sort().map((n) => (L.includes(n) ? `<b>${n}</b>` : `<span>${n}</span>`)).join(''); }
    paint(now);
  } else paint(0);
}
Object.assign(window as any, { mix, ready: true, play, end, signal, tuneIn, now: () => ({ band: P, radio, room }) }); // for tests and the console
const run = (t: number) => { tick(t); requestAnimationFrame(run); }; requestAnimationFrame(run); addEventListener('visibilitychange', () => { if (document.hidden) setTimeout(function later() { if (!document.hidden) return; P?.tick(1.6); setTimeout(later, 500); }, 200); });
