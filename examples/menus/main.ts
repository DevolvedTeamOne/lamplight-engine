// Every look for the menus and every screen, one click each, around the running demo.
//   node build.cjs examples/menus     makes dist/menus.html
// Click a look and a screen, then use the screen itself with the mouse, the keys or a pad.
import '../../game/main';
import * as pix from '../../src/pix';
import { lang, setLang } from '../../src/lang';
import { OPTIONS } from '../../src/options';
import { styles } from '../../src/styles/all';

const w = window as any, el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => Object.assign(document.createElement(tag), { textContent: text });
/** cards in the menus have to be worth looking at: some things to carry, a goal, a few hurts */
function stock() {
  const { api, ui, makeWeapon, rng } = w; api.newGame(); ui.closeAll(); const p = w.g.player, G = w.g, arm = (o: object) => makeWeapon(rng, o);
  p.level = 4; p.points = 2; p.xp = 60; p.hp = p.hpMax * 0.62; G.hour = 20.4; G.day = 3; G.kills = 27; G.flags.noFoes = true; G.foes = [];
  p.weps[0] = arm({ base: 'bat', pre: 'nailed' }); p.weps[1] = arm({ base: 'pistol' }); p.bag = [arm({ base: 'sledge', pre: 'frosted' }), arm({ base: 'shotgun' }), arm({ base: 'spear', pre: 'charred' })]; G.stash = [arm({ base: 'bat' }), arm({ base: 'pistol' })];
  Object.assign(G.items, { bandage: 4, scrap: 31, food: 2, rounds: 24, shells: 8, coin: 40 }); G.weaponDirty?.(); ui.goal('Ask Berta about the noise in the cellar', { x: p.x + 40, y: p.y + 10 });
  // what only the demo has is left out in another game
  if (w.friends) for (const p of G.people) if (p.pid && w.friends.people.S.people[p.pid]) w.friends.meet(p.pid);
  const C = w.goods?.goods; if (C) for (const rarity of ['steel', 'bronze', 'silver', 'steel', 'bronze', 'gold']) C.take(C.roll(rng, { rarity }));
}
const row = (name: string) => () => w.g.menuRows.flatMap((f: any) => f()).find((r: any) => r[0] === name)?.[2]();
const SCREENS: [string, () => void][] = [
  ['Title', () => { w.api.quit(); }], ['Display', () => {}], ['Pause', () => w.ui.pause()], ['Bag', () => w.ui.bagOpen(false)], ['Storage', () => w.ui.bagOpen(true)], ['Map', () => w.ui.map()], ['Journal', () => w.ui.journal?.()], ['Skills', () => w.ui.skills()],
  ['Shop', () => w.goods?.trade('corner')], ['Talk', () => { const who = w.g.people.map((q: any) => q.pid).find((q: any) => q && w.tale?.now.ready(q)); if (who) w.tale.now.talk(who); }], ['People', () => w.g.ppl?.openPeople?.()], ['Clothes', row('Clothes')], ['Your looks', row('Your looks')], ['Workbench', () => w.ui.bench()],
  ['Rest', () => { w.g.hot = 0; w.ui.camp(); }], ['Settings', () => w.ui.settings()], ['Controls', () => w.ui.controls()], ['Down', () => w.ui.downScreen()],
];

const css = el('style', `
#c{position:fixed;left:0;bottom:0;height:calc(100vh - var(--bar,0px));width:100vw}
#bar{position:fixed;inset:0 0 auto;z-index:2;background:var(--edge);color:var(--cream);font:16px/1.2 ui-sans-serif,system-ui,sans-serif;border-bottom:3px solid var(--pick)}
#bar>div{display:flex;gap:6px;overflow-x:auto;padding:6px 10px;scrollbar-width:none;align-items:center}#bar>div+div{padding-top:0}
#bar button,#bar select{flex:none;min-height:40px;padding:6px 10px;border:0;font:inherit;color:var(--cream);background:var(--board);cursor:pointer;touch-action:manipulation}
#bar button[aria-pressed=true]{background:var(--pick);color:var(--picked)}#bar button:focus-visible,#bar select:focus-visible{outline:2px solid var(--lamp);outline-offset:-2px}
#bar i{display:inline-block;width:10px;height:14px;margin-right:2px;vertical-align:-1px}#bar i:last-of-type{margin-right:8px}.gap{flex:1}
@media(min-width:900px){#bar>div{flex-wrap:wrap}#bar button{padding:6px 8px}}`);
const bar = el('nav'), looks = el('div'), screens = el('div'); bar.id = 'bar'; bar.append(looks, screens);
let look = 1, screen = 'Title'; const page = () => document.documentElement.style;
/** the bar wears the look as well */
const paint = () => {
  const c = styles[look].colors || {}; for (const [k, v] of Object.entries({ edge: c.EDGE || pix.EDGE, board: c.BOARD, pick: c.PICK, picked: c.PICKED, cream: c.CREAM || pix.CREAM, lamp: c.LAMP || pix.LAMP })) page().setProperty('--' + k, v || '#141a26');
  [...looks.querySelectorAll('button[data-n]')].forEach((b, n) => b.setAttribute('aria-pressed', String(n === look))); [...screens.children].forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === screen))); page().setProperty('--bar', bar.offsetHeight + 'px'); size();
};
/** the bar takes some height, and in a low window that would halve the size of the menus */
const size = () => { const k = devicePixelRatio || 1, W = innerWidth * k, H = (innerHeight - bar.offsetHeight) * k, big = large.getAttribute('aria-pressed') === 'true'; w.gfx.uiWant = Math.min(W / 640, H / 352) < 2 && W >= 960 && H >= 528 ? 2 : big ? 4 / 3 : 1; };
const wear = (n: number) => { look = n; const o = OPTIONS.find((q) => q.key === 'style'); w.g.settings.style = n; o?.set?.(n, w.g); paint(); document.getElementById('c')!.focus(); };
const show = (name: string) => {
  screen = name; const { ui } = w; ui.closeAll(); if (name !== 'Title' && !w.g.started) stock(); w.g.player.hp = Math.max(20, w.g.player.hp); w.ui.closeAll(); w.ui.cards = []; w.ui.toasts = []; SCREENS.find((s) => s[0] === name)![1](); paint(); document.getElementById('c')!.focus();
};
styles.forEach((s, n) => { const b = el('button'), c = s.colors || {}; b.dataset.n = String(n); for (const q of [c.PAPER || pix.PAPER, c.LAMP || pix.LAMP, c.PICK]) { const i = el('i'); i.style.background = q || '#f0a83c'; b.append(i); } b.append(s.name); b.onclick = () => wear(n); looks.append(b); });
const large = el('button', 'Large text'); large.setAttribute('aria-pressed', 'false'); large.onclick = () => { const o = OPTIONS.find((q) => q.key === 'text')!, on = large.getAttribute('aria-pressed') !== 'true'; w.g.settings.text = on ? 1 : 0; o.set?.(on ? 1 : 0, w.g); large.setAttribute('aria-pressed', String(on)); size(); document.getElementById('c')!.focus(); };
const tongue = el('select'); tongue.id = 'tongue'; tongue.setAttribute('aria-label', 'Language'); tongue.onchange = () => { w.g.settings.lang = tongue.value; setLang(tongue.value); document.getElementById('c')!.focus(); };
const gap = el('span'); gap.className = 'gap'; looks.append(gap, large, tongue); for (const [name] of SCREENS) { const b = el('button', name); b.onclick = () => show(name); screens.append(b); }
addEventListener('resize', paint);
const begin = () => { if (!w.ready) { setTimeout(begin, 50); return; } for (const [id, name] of lang.all) { const o = el('option', name); o.value = id; tongue.append(o); } tongue.value = lang.id; document.head.append(css); document.body.append(bar); w.skipScenes = true; wear(look); show('Pause'); };
begin();
