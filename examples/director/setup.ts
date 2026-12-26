// Changes the setup of the game in game/ before it starts, see `before` in src/boot.ts: nothing is saved, no lessons, no title screen, and a panel beside the picture.
// It works with any game: one that has no director yet gets one with the events that come with the engine.
import { graph } from '../../modules/devtools/drama';
import { director } from '../../modules/director/index';
import { stock } from '../../modules/director/events';
import type { Module } from '../../src/api';
import { before } from '../../src/boot';
import { button, check, clear, el, range, root, section } from '../../src/kit';

const MOODS: Record<string, string> = { calm: 'Calm. Ordinary life.', build: 'Building up. Things begin to happen.', peak: 'The peak. This is the worst of it.', breathe: 'Letting you breathe. Nobody wants anything from you.' };
const TONES: [string, string, string][] = [['danger', 'Trouble', '#ff8a7a'], ['plea', 'Somebody needs you', '#ffc163'], ['gift', 'Good luck', '#7fe0a0'], ['wonder', 'Things to see', '#c9a2ff'], ['hush', 'Nothing at all', '#8fd0ff'], ['grief', 'Consequences', '#a9b8cc']];
const CSS = `
.play .feels{right:0;top:0;bottom:0;width:320px;overflow-y:auto;padding:14px;border-width:0 0 0 1px;scrollbar-width:thin;scrollbar-color:#3c4a62 transparent}.play .feels.shut{width:auto;bottom:auto;overflow:hidden}.play .feels.shut>*:not(.top){display:none}
.play .top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}.play .top b{font-size:15px;color:var(--lamp)}.play canvas{width:290px;height:110px;display:block;margin:6px 0;background:#121925}.play .feel{min-height:38px;margin:0 0 8px}
.play .kinds{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 10px}.play .kinds button{min-height:28px;padding:3px 8px;font-size:12px}.play .kinds button.no{opacity:.45}.play h4{margin:8px 0 4px;font-size:12px;font-weight:600}
.play .now div{display:flex;gap:9px;align-items:center;min-height:28px;border-top:1px solid #253045}.play .now i{font-style:normal;color:var(--dim);margin-left:auto;white-space:nowrap}.play .way{display:inline-block;width:14px;text-align:center}
.play .loose{width:100%;min-height:44px;font-size:15px;margin-bottom:6px}.play .loose.on{background:#c8443a;border-color:#c8443a;color:#fff}
@media(max-width:760px){.play .feels{width:250px}.play canvas{width:220px}}`;

function panel(): Module {
  let g: any, D: any, safe = true, loose = false, t = 0, box: HTMLElement | undefined, paint = () => {};
  const say = (s: string) => g.ui.toast(s), blur = () => (document.activeElement as HTMLElement)?.blur();
  const begin = (id: string) => { const no = D.trigger(id); say(no ? `Not here: ${no}.` : `${D.judge.by.get(id).name}. It starts out of sight, so follow the arrow.`); };
  const let_ = (on: boolean) => { loose = on; D.tune(on ? 1 : 0.5); D.judge.speed = on ? 4 : 1; if (on) { if (g.stage < 3) g.setStage(3); D.go('build'); D.hurry(); say('It is loose. Good luck.'); } else { D.go('breathe'); say('Back on the leash.'); } build(); };
  function build() {
    if (!box) { box = root('play'); document.head.append(el('style', {}, CSS)); box.addEventListener('click', () => setTimeout(blur)); }
    const old = box.querySelector('.feels'), top = old?.scrollTop || 0, shut = old ? old.classList.contains('shut') : innerWidth < 760, cv = el('canvas' as 'canvas', { width: 580, height: 220 }), feel = el('p.feel'), now = el('div.now'), log = el('div.now'), kinds = new Map<string, HTMLElement>();
    const side = el('div.panel.feels', {}, el('div.top', {}, el('b', {}, 'The director'), button('Hide or show', () => side.classList.toggle('shut'))), cv, feel,
      button(loose ? 'Put it back on the leash' : 'Let it loose', () => let_(!loose), { className: loose ? 'loose on' : 'loose go' }),
      range('Kind to cruel', +D.mood.toFixed(2), (v) => D.tune(v), { min: 0, max: 1, step: 0.05 }), check('Nothing can hurt me', safe, (v) => (safe = v)),
      section('Going on now', now), section('Make something happen', ...TONES.flatMap(([tone, name, col]) => { const L = D.events.filter((e: any) => e.tone === tone); return L.length ? [el('h4', { style: 'color:' + col }, name), el('div.kinds', {}, L.map((e: any) => { const b = button(e.name, () => begin(e.id)); kinds.set(e.id, b); return b; }))] : []; })),
      section('Time', el('p', {}, 'People remember. Help or rob a stranger, let two days pass, and see who comes back.'), el('div.btns', {}, button('Two days later', () => { g.day += 2; g.newDay(); D.go('calm'); D.hurry(); say('Two days later'); }), button('Noon', () => (g.hour = 12)), button('Night', () => (g.hour = 22)))),
      section('What has happened', log), el('p', {}, 'F9 opens the developer tools. Their Director page shows why each event is chosen or not.'));
    if (shut) side.classList.add('shut'); old?.remove(); box.append(side); side.scrollTop = top;
    paint = () => {
      const P = g.pulse, p = g.player, held = D.held(); graph(cv, D, P); clear(feel, MOODS[D.phase] + (held ? ` It waits, because ${held}.` : ''));
      clear(now, ...(D.running.filter((r: any) => !r.end).map((r: any) => { const e = D.judge.by.get(r.id), o = r.cast.length ? D.stage().of(r, r.cast[0].as)[0] : null, dx = (o || r).x - p.x, dy = (o || r).y - p.y, far = Math.hypot(dx, dy); return el('div', {}, e.at ? el('span.way', { style: `transform:rotate(${Math.atan2((dx + dy) / 2, dx - dy)}rad);color:var(--lamp)` }, '➤') : el('span.way', {}, '•'), el('span', {}, e.name), el('i', {}, e.at ? `${Math.round(far)} m` : '')); })));
      if (!now.childElementCount) now.append(el('p', {}, 'Nothing. Or so it seems.')); clear(log, ...D.past.filter((q: any) => q.end).slice(-8).reverse().map((q: any) => el('div', {}, el('span', {}, D.judge.by.get(q.id)?.name || q.id), el('i', {}, q.end)))); if (!log.childElementCount) log.append(el('p', {}, 'Nothing yet.'));
    }; paint();
  }
  return {
    id: 'playground',
    init(game: any) { g = game; setTimeout(() => { D = g.director; D.tune(loose ? 1 : 0.5); if (!g.stage) g.setStage(1); build(); }); },
    update(_g, dt) { const p = g.player; if (safe) { p.guard ||= () => safe; p.hp = Math.max(p.hp, p.hpMax * 0.999); } if (D && (t += dt) > 0.25) { t = 0; paint(); } },
  };
}

before.push((s) => {
  s.saveKey = false; s.mods = s.mods.filter((m) => m.id !== 'tutorials'); const at = s.mods.findIndex((m) => m.id === 'atmosphere'); s.mods.splice(at < 0 ? s.mods.length : at, 0, ...(s.mods.some((m) => m.id === 'director') ? [] : [director({ events: stock })]), panel());
  s.begin = (api) => { const w = window as any, was = w.skipScenes; w.skipScenes = true; api.newGame(); const g = w.g, p = g.player, h = g.home(), x = h.x, y = h.y + 30; g.world.focus(x, y, true); const q = g.world.slide(x, y, 0.4); p.x = q.x; p.y = q.y; g.cam.x = q.x; g.cam.y = q.y; g.hour = 18.4; Object.assign(g.items, { rounds: 60, shells: 20, bandage: 4, food: 4 }); setTimeout(() => { w.skipScenes = was; }, 3000); };
});
