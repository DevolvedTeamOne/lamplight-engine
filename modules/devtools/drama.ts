// The page about the director: how tense it is, what phase it is in, what it would choose now and why not. Only there in games that have one.
import { button, check, choice, clear, el, nice, range, section } from '../../src/kit';
import type { Live } from './look';

const PH: [string, string][] = [['calm', 'Calm'], ['build', 'Build'], ['peak', 'Peak'], ['breathe', 'Breathe']], SHADE: Record<string, string> = { calm: '#7fe0a01c', build: '#ffc16328', peak: '#ff6a6a3a', breathe: '#8fd0ff28' }, TONE: Record<string, string> = { danger: '#ff6a6a', plea: '#ffc163', gift: '#7fe0a0', wonder: '#c9a2ff', grief: '#8fa0b8', hush: '#8fd0ff' };
const time = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.max(0, Math.round(s))} s`);

/** Draws tension and danger over the last minutes into a canvas. */
export function graph(cv: HTMLCanvasElement, D: any, pulse: { tension: number; danger: number }) {
  const c = cv.getContext('2d')!, w = cv.width, h = cv.height, T: any[] = [...D.trail, { ...pulse, tension: pulse.tension, danger: pulse.danger, phase: D.phase }], n = 181, X = (i: number) => w - (T.length - 1 - i) * (w / n), Y = (v: number) => h - 6 - v * (h - 26); c.clearRect(0, 0, w, h);
  T.forEach((q, i) => { c.fillStyle = SHADE[q.phase]; const a = Math.round(X(i) - w / n); c.fillRect(a, 0, Math.round(X(i)) - a, h); }); c.fillStyle = '#ffffff22'; for (const v of [0, 0.5, 1]) c.fillRect(0, Y(v), w, 1);
  for (const [k, col, thick] of [['danger', '#ff6a6a', 2], ['tension', '#ffc163', 4]] as const) { c.strokeStyle = col; c.lineWidth = thick; c.lineJoin = 'round'; c.beginPath(); T.forEach((q, i) => (i ? c.lineTo(X(i), Y(q[k])) : c.moveTo(X(i), Y(q[k])))); c.stroke(); }
  T.forEach((q, i) => { if (!q.id) return; c.fillStyle = TONE[q.tone] || '#fff'; c.beginPath(); c.arc(X(i), 9, 6, 0, 7); c.fill(); });
}

export function drama(G: any, live: Live, draw: () => void): (Node | null)[] {
  const D = G.director, cv = el('canvas' as 'canvas', { width: 596, height: 200, style: 'width:298px;height:100px;display:block;margin-bottom:6px' }), say = el('p'), runs = el('div.vals'), why = el('div.vals'), fits = el('div.list'), rests = el('div.list'), book = el('div.vals'), pair = (a: string, b: string, col = '') => el('div.flat', {}, el('span', { title: a, style: col ? 'color:' + col : '' }, a), el('i', { title: b }, b)), name = (id: string) => D.judge.by.get(id)?.name || id, tone = (id: string) => TONE[D.judge.by.get(id)?.tone] || '';
  let phases: HTMLElement, last = '', first = true;
  const paint = () => {
    if (!cv.isConnected && !first) return false; first = false; const P = G.pulse, S = D.judge.S, held = D.on ? D.held() : 'it only watches'; graph(cv, D, D.facts()); if (last && last !== D.phase) { last = D.phase; setTimeout(draw); return true; } last = D.phase;
    clear(say, held ? `Waits: ${held}.` : S.gap > 0 ? `Looks for the next event in ${time(S.gap)}.` : 'Looks for an event that fits.', ` In this phase for ${time(S.t)}, usually about ${time(D.pace(D.phase))}.`);
    clear(runs, ...(D.running.length ? D.running.map((r: any) => pair(name(r.id), (r.end ? 'ended: ' + r.end : `for ${time(r.age)}`) + `, ${Math.round(Math.hypot(r.x - G.player.x, r.y - G.player.y))} m away`, tone(r.id))) : [el('p', {}, 'Nothing at the moment.')]));
    const from = Object.entries({ ...P.from.danger, ...Object.fromEntries(Object.entries(P.from.need).map(([k, v]) => ['need: ' + k, v])) } as Record<string, number>).filter(([, v]) => v > 0.005).sort((a, b) => b[1] - a[1]); clear(why, pair('Tension', P.tension.toFixed(2), '#ffc163'), pair('Danger', P.danger.toFixed(2), '#ff6a6a'), pair('Need', P.need.toFixed(2)), pair('Last scare', P.quiet > 599 ? 'long ago' : time(P.quiet) + ' ago'), ...from.map(([k, v]) => pair(nice(k), v.toFixed(2))));
    const T = D.table(), sum = T.reduce((a: number, v: any) => a + v.score, 0) || 1, line = (v: any) => { const b = button(el('span', { style: `color:${tone(v.id)}` }, name(v.id)), () => { const no = D.trigger(v.id); G.ui.toast(no ? `Not now: ${no}.` : `${name(v.id)} begins.`); }, { title: 'Make it happen now' }); b.append(el('small', {}, v.score ? Math.round((100 * v.score) / sum) + ' %' : v.why)); return b; };
    if (!fits.matches(':hover') || !fits.childElementCount) clear(fits, ...(T.some((v: any) => v.score) ? T.filter((v: any) => v.score).map(line) : [el('p', {}, 'Nothing fits here and now.')])); if (!rests.matches(':hover') || !rests.childElementCount) clear(rests, ...T.filter((v: any) => !v.score).map(line));
    clear(book, ...D.past.slice(-12).reverse().map((p: any) => pair(name(p.id), p.end || 'goes on', tone(p.id)))); return true;
  };
  live.add(paint); setTimeout(paint); phases = choice(D.phase, PH, (v) => { D.go(v); draw(); });
  return [section('Mood', cv, el('p', {}, el('b', { style: 'color:#ffc163' }, 'Tension'), ' and ', el('b', { style: 'color:#ff6a6a' }, 'danger'), ' in the last six minutes. Dots are events.'), phases, say, range('Kind to cruel', +D.mood.toFixed(2), (v) => D.tune(v), { min: 0, max: 1, step: 0.05 }), check('It may act', D.on, (v) => { D.on = v; }), el('div.btns', {}, button('Choose something now', () => D.hurry(), { className: 'go' }), button('End what goes on', () => { for (const r of [...D.running]) D.end(r.id); }))),
    section('Goes on now', runs), section('What it would choose', fits), section('Why it is this tense', why), section('What has happened', book), section('What does not fit', el('p', {}, 'And the reason. A click makes it happen anyway.'), rests)];
}
