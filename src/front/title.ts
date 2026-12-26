// The title screen, the saved game, the controls, the credits and rest.
import { ask, board, foot, head } from '../blocks';
import type { Game } from '../game';
import { lang } from '../lang';
import * as pix from '../pix';
import { Spots } from '../spots';
import { look } from '../style';
import type { Ui } from '../ui';
import { CREDITS, SUBTITLE, TITLE } from '../../game/theme';
import type { Desk } from './index';
import { Button, Buttons, G2, sheetOf } from './parts';

export function titles(ui: Ui, g: Game, api: Desk) {
  const u = ui as any, saveLine = (d: any) => api.line(d);
  const saves = () => { let note = '', busy = false; ui.open(sheetOf(ui, g, { id: 'saves', title: 'Saved game', text: () => note, busy: () => busy, rows: () => {
    const has = api.hasSave(), old = api.older(), L: Button[] = []; if (has) L.push({ label: 'Copy to a file', note: saveLine(has), go: () => { api.toFile(); note = 'Look in your downloads'; } });
    L.push({ label: 'Load from a file', note: has ? 'The one you have now is kept in this list' : 'One that you copied before', go: () => { busy = true; api.fromFile().then((s) => { busy = false; note = s; if (!s) ui.closeAll(); }); } }); if (old) L.push({ label: 'A little earlier', note: saveLine(old), go: () => { if (!api.loadOlder()) note = 'That save would not open'; } }); for (const q of api.past()) L.push({ label: api.line(q.d), note: [q.d.at && 'Last played ' + new Date(q.d.at).toLocaleString(lang.id === 'en' ? 'en-US' : lang.id, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), has && 'The one you have now is kept'].filter(Boolean).join('. '), go: () => { if (!q.go()) note = 'That save would not open'; } }); return L; } })); };
  /** another tab has the game now, and there is no way back into this one but to open it again */ u.away = (go: () => void) => { const s = sheetOf(ui, g, { id: 'away', title: 'Open in another tab', back: 'Go on here', text: () => 'This game goes on in another tab, and only that one is saved. Close it before you go on here.', rows: () => [{ label: 'Go on here', go }] }), old = s.update; s.update = (i: any, dt: number) => { if (i.back) go(); else old(i, dt); }; ui.open(s); };
  const credits = () => { const S = new Spots(g); ui.open({ id: 'credits', big: true, draw(c: G2, W: number, H: number, t: number) { pix.dim(c, W, H, .84); const w = Math.min(380, W - 24), L = CREDITS.map((s) => pix.wrap(s, w - 32)), h = pix.LH.head + 26 + L.reduce((n, q) => n + q.length * pix.LH.body + 7, 0), x = Math.round((W - w) / 2), y = Math.max(6, Math.round((H - 20 - h) / 2)); board(c, x, y, w, h, 2); head(c, 'Credits', x + 13, y + 9, t); let Y = y + pix.LH.head + 22; for (const q of L) { for (const s of q) { pix.text(c, s, W / 2, Y, { align: 'center', c: pix.CREAM }); Y += pix.LH.body; } Y += 7; } S.begin(); foot(c, [['back', 'Back']], x + 4, y + h + 9, g.input, { spots: S }); S.end(); }, update(i: any, dt: number) { S.update(i, dt); if (i.back || i.ok) ui.close(); } }); };
  const CTRL: [string, string][] = u.controlRows;
  const controls = () => { const S = new Spots(g); ui.open({ id: 'controls', big: true, draw(c: G2, W: number, H: number, t: number) {
    pix.dim(c, W, H, .84); const pad = g.input.pad, half = Math.ceil(CTRL.length / 2), h0 = pix.LH.head + 20, rh = Math.min(21, Math.floor((H - h0 - 46) / half)), w = Math.min(W - 16, 520), need = (from: number, to: number) => Math.max(...CTRL.slice(from, to).map(([, l]) => pix.width(l))) + 62, share = Math.round(Math.max(w * .42, Math.min(w * .62, (w * need(0, half)) / (need(0, half) + need(half, 99))))), h = h0 + half * rh + 8, x = Math.round((W - w) / 2), y = Math.max(6, Math.round((H - 20 - h) / 2)), quiet = pix.heard.list;
    board(c, x, y, w, h, 6); head(c, 'Controls', x + 13, y + 9, t); CTRL.forEach(([a, l], n) => { const X = x + 13 + (n >= half ? share - 6 : 0), Y = y + h0 + (n % half) * rh, s = pad && a === 'map' ? 'Hold for the map' : pad && a === 'cards' ? 'Hold for skill cards' : l; pix.heard.list = null; const k = pix.prompt(c, pad && a === 'map' ? 'skills' : a, X, Y + 2, g.input); pix.heard.list = quiet; const kw = Math.max(34, k + 6); const room = (n >= half ? w - share : share) - kw - 14, f = pix.width(s) > room ? 'tiny' : 'body'; pix.text(c, pix.cut(s, room, f), X + kw, Y + (f === 'tiny' ? 4 : 1), { font: f, c: pix.CREAM }); });
    S.begin(); foot(c, [['back', 'Back']], x + 4, y + h + 9, g.input, { spots: S }); S.end();
  }, update(i: any, dt: number) { S.update(i, dt); if (i.back || i.ok) ui.close(); } }); };
  Object.assign(ui, { credits, controls });

  ui.title = () => {
    const S = new Spots(g), L = new Buttons(S), start = () => { if (!api.hasSave()) { api.newGame(); return; } ask(g, { title: 'Start over?', text: 'The game you have now is kept. You find it under Saved game.', yes: 'Start over', no: 'Go back', go: () => api.newGame() }); };
    const rows = (): Button[] => { const sv = api.hasSave(); return [...(sv ? [{ label: 'Continue', right: 'Day ' + (sv.day + 1), go: () => { if (!api.load()) ui.toast('That save would not open'); } }] : []), { label: 'New game', go: start }, { label: 'Settings', go: u.settings }, { label: 'Controls', go: controls }, { label: 'Saved game', go: saves }, { label: 'Credits', go: credits }]; };
    ui.stack = []; ui.screen = { id: 'title', live: false, big: true,
      draw(c: G2, W: number, H: number, t: number) {
        const V = look.now!, mid = V.title?.align === 'center', edge = Math.max(14, Math.round(W * .055)), list = rows(), w = mid ? 214 : 206, room = Math.min(Buttons.tall(list), H * .5), high = TITLE.length * pix.LH.logo + 14, gap = clampGap((H - high - room - 24) / 3), y0 = gap, y = Math.min(H - (mid ? 38 : 26) - room, y0 + high + gap), x = mid ? Math.round((W - w) / 2) : edge;
        if (V.scene) V.scene(c, W, H, t); else { const q = c.createLinearGradient(0, 0, W * .62, 0); q.addColorStop(0, 'rgba(10,10,18,.86)'); q.addColorStop(.55, 'rgba(10,10,18,.45)'); q.addColorStop(1, 'rgba(10,10,18,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H); }
        if (V.logo) V.logo(c, TITLE, mid ? W / 2 : edge, y0, t, mid ? 'center' : 'left'); else pix.logo(c, edge, y0, t);
        S.begin(); L.draw(c, list, x, y, w, room, t); foot(c, [['ok', 'Select']], mid ? W / 2 : edge + 4, mid ? H - 31 : H - 18, g.input, { spots: S, align: mid ? 'center' : 'left' }); S.end('b0');
        pix.text(c, SUBTITLE, W - 12, H - 20, { align: 'right', c: pix.CREAM, shadow: pix.EDGE }); if (g.gfx.software) pix.text(c, 'Your browser is not using the graphics card, so this will be slow. Look for hardware acceleration in its settings.', W - 12, 8, { font: 'tiny', align: 'right', c: pix.LAMP, shadow: pix.EDGE, max: 230 });
      },
      update(i: any, dt: number) { if (i.ok || i.click) g.sound.start?.(); S.update(i, dt); } };
  };
  const clampGap = (n: number) => Math.max(4, Math.min(34, Math.round(n)));

  // rest at a fire or in a bed
  ui.camp = () => {
    if (g.foes.some((d) => !d.dead && d.st === 'chase' && Math.hypot(d.x - g.player.x, d.y - g.player.y) < 22) || g.hot > 0 || g.hunted.some((f) => f())) { ui.toast('Not while they are after you'); return; }
    ui.open(sheetOf(ui, g, { id: 'camp', title: 'Rest', back: 'Get up', dim: .5, rows: () => [{ label: 'Rest an hour', note: 'Heal and save', go: () => u.rest(1, 'An hour goes by. Saved.') }, { label: 'Wait for morning', note: 'Rest until 7 am', go: () => u.rest((31 - g.hour) % 24 || 24, 'Morning. Saved.') }, { label: 'Wait for dark', note: 'Rest until 8 pm', go: () => u.rest((44 - g.hour) % 24 || 24, 'Dark. Saved.') }, ...(g.skills ? [{ label: 'Skills', note: 'Spend points and place cards', gap: true, go: () => ui.skills() }] : []), ...g.campRows.flatMap((f) => f()).map(([label, note, go]) => ({ label, note, go }))] }));
  }; ui.sleep = ui.camp;
}
