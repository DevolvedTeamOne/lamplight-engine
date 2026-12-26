// The house look: the colours and typefaces of game/theme.ts on calm slate, with the new screens. The one to start from.
import * as pix from '../pix';
import type { Style } from '../style';
import { chamfer, cutCorners, dither, dot } from './brush';

export const plain: Style = {
  id: 'plain', name: 'Plain', colors: { BOARD: '#141a26', WELL: 'rgba(52,62,84,.38)', PICK: '#f0a83c', PICKED: '#1b1408' }, enter: { secs: .14, by: 'rise' },
  panel(q, w, h, c, kind, seed) {
    void seed; if (kind === 'board') q.globalAlpha = .93; dot(q, 0, 0, w, h, c); q.globalAlpha = 1; const n = Math.min(4, h >> 2); if (kind === 'board') dither(q, 0, 0, w, Math.min(h, 40), 'rgba(120,150,200,.10)', (_x, y) => 1 - y / 40); cutCorners(q, w, h, 0, n);
    if (kind === 'board') { chamfer(q, 0, 0, w, h, 0, n, '#3b465c', '#0a0d14'); return; } dot(q, 0, 0, w - n, 1, 'rgba(255,255,255,.5)'); dot(q, 0, 1, 1, h - n - 1, 'rgba(255,255,255,.2)'); dot(q, n, h - 1, w - n, 1, 'rgba(10,14,22,.38)'); dot(q, w - 1, n, 1, h - n, 'rgba(10,14,22,.2)');
  },
  row(g, x, y, w, h, m) { if (!m.on) { dot(g, x, y, w, h, pix.WELL); return; } const c = m.off ? '#5d6678' : m.hit ? '#ffd48a' : pix.PICK; dot(g, x, y, w, h, c); dot(g, x, y, w, 1, 'rgba(255,255,255,.35)'); dot(g, x, y + h - 1, w, 1, 'rgba(0,0,0,.25)'); },
};
