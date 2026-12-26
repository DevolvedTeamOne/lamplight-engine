// Cuts a painted board into a sheet the engine reads. Needs Playwright (see tests/browser.cjs), nothing else.
//   node tools/cut.cjs surface board.png 8x6 game/art/surfaces.png
//   node tools/cut.cjs front   board.png 8x5 game/art/fronts.png
//   node tools/cut.cjs mark    board.png 6x4 game/art/marks.png
// Options: --rows=0,210,408,616 --cols=0,190,384  the cell borders in board pixels, when the painted grid has drifted
//          --key=#808080                          the flat colour behind the objects; left out, the board's own corner is used
//          --size=4                               board pixels to one game pixel for fronts and marks; left out, every cell is made to fit
//          --contrast=0.8                         how strong the light and dark inside a surface stays
// surface: whole swatches that tile, brought to the same brightness, because the engine colours them. front and mark: one object per cell on the flat colour, trimmed and cut out.
// The sheet has eight cells to a row in the order of the board. Add it to SHEETS in game/art.ts, then look at the result: a grid that drifts by a few pixels shows at once.
const fs = require('fs'), path = require('path'), { playwright } = require('../tests/browser.cjs');
const args = process.argv.slice(2), plain = args.filter((a) => !a.startsWith('--')), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), [kind, file, grid, out] = plain;
if (!['surface', 'front', 'mark'].includes(kind) || !file || !/^\d+x\d+$/.test(grid || '') || !out) { console.error('usage: node tools/cut.cjs surface|front|mark board.png COLUMNSxROWS out.png'); process.exit(1); }

function cut({ url, kind, nx, ny, rows, cols, key, size, contrast }) {
  return new Promise((done, fail) => {
    const im = new Image(); im.onerror = () => fail(new Error('The board would not load')); im.onload = () => {
      const W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const px = g.getImageData(0, 0, W, H).data;
      const X = cols || Array.from({ length: nx + 1 }, (_, i) => (i * W) / nx), Y = rows || Array.from({ length: ny + 1 }, (_, i) => (i * H) / ny), CW = 48, CH = kind === 'front' ? 52 : 48, n = nx * ny, o = document.createElement('canvas'); o.width = CW * 8; o.height = CH * Math.ceil(n / 8); const q = o.getContext('2d'), sheet = q.createImageData(o.width, o.height), report = [];
      const mean = (x0, y0, x1, y1, use) => { let r = 0, gr = 0, b = 0, k = 0; for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.max(Math.floor(y0) + 1, y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.max(Math.floor(x0) + 1, x1)); x++) { if (use && !use[y * W + x]) continue; const i = (y * W + x) * 4; r += px[i]; gr += px[i + 1]; b += px[i + 2]; k++; } return k ? [r / k, gr / k, b / k, k] : null; };
      const put = (cell, x, y, col) => { const i = (((cell >> 3) * CH + y) * o.width + (cell % 8) * CW + x) * 4; sheet.data[i] = col[0]; sheet.data[i + 1] = col[1]; sheet.data[i + 2] = col[2]; sheet.data[i + 3] = 255; };
      let solid = null; if (kind !== 'surface') { // the background is what can be reached from the edges of the board without crossing an object
        const k = key || [px[8 * W + 8], px[8 * W + 9], px[8 * W + 10]]; solid = new Uint8Array(W * H).fill(1); const todo = [], near = (p) => Math.max(Math.abs(px[p * 4] - k[0]), Math.abs(px[p * 4 + 1] - k[1]), Math.abs(px[p * 4 + 2] - k[2])) < 18, see = (p) => { if (solid[p] && near(p)) { solid[p] = 0; todo.push(p); } };
        for (let x = 0; x < W; x++) { see(x); see((H - 1) * W + x); } for (let y = 0; y < H; y++) { see(y * W); see(y * W + W - 1); } while (todo.length) { const p = todo.pop(), x = p % W; if (x) see(p - 1); if (x < W - 1) see(p + 1); if (p >= W) see(p - W); if (p < W * (H - 1)) see(p + W); }
      }
      for (let i = 0; i < n; i++) {
        const a = X[i % nx], b = X[(i % nx) + 1], t = Y[Math.floor(i / nx)], u = Y[Math.floor(i / nx) + 1];
        if (kind === 'surface') {
          const x0 = a + 3, y0 = t + 3, sx = (b - a - 6) / 48, sy = (u - t - 6) / 48, all = mean(x0, y0, b - 3, u - 3), light = all[0] * 0.3 + all[1] * 0.59 + all[2] * 0.11 || 1;
          for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const m = mean(x0 + x * sx, y0 + y * sy, x0 + (x + 1) * sx, y0 + (y + 1) * sy), l = (m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11) / light; put(i, x, y, [0, 1, 2].map((k) => { const v = 0.65 * l + (0.35 * m[k]) / (all[k] || 1); return Math.max(0, Math.min(255, (1 + (v - 1) * contrast) * 170)); })); }
          report.push(all.slice(0, 3).map(Math.round)); continue;
        }
        let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; const inX = Array(Math.ceil(b)).fill(0), inY = Array(Math.ceil(u)).fill(0); for (let y = Math.ceil(t); y < u - 1; y++) for (let x = Math.ceil(a); x < b - 1; x++) if (solid[y * W + x]) { inX[x]++; inY[y]++; }
        inX.forEach((v, x) => { if (v > 4) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); } }); inY.forEach((v, y) => { if (v > 4) { y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } }); if (x1 < 0) { report.push('empty'); continue; }
        const s = size || Math.max((x1 - x0) / CW, (y1 - y0) / CH), w = Math.max(1, Math.min(CW, Math.round((x1 - x0) / s))), h = Math.max(1, Math.min(CH, Math.round((y1 - y0) / s))), dx = (x1 - x0) / w, dy = (y1 - y0) / h;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const m = mean(x0 + x * dx, y0 + y * dy, x0 + (x + 1) * dx, y0 + (y + 1) * dy, solid); if (m && m[3] > (dx * dy) / 2) put(i, x, y, m); } report.push(w + ' x ' + h);
      }
      q.putImageData(sheet, 0, 0); done({ png: o.toDataURL('image/png').split(',')[1], report });
    }; im.src = url;
  });
}
(async () => {
  const [nx, ny] = grid.split('x').map(Number), list = (s) => s && s.split(',').map(Number), hex = opt.key && [1, 3, 5].map((i) => parseInt(opt.key.slice(i, i + 2), 16)); if (opt.cols && list(opt.cols).length !== nx + 1) throw new Error('--cols needs one number more than there are columns'); if (opt.rows && list(opt.rows).length !== ny + 1) throw new Error('--rows needs one number more than there are rows');
  const b = await playwright().chromium.launch(), p = await b.newPage(), r = await p.evaluate(cut, { url: 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'), kind, nx, ny, rows: list(opt.rows), cols: list(opt.cols), key: hex, size: +opt.size || 0, contrast: +(opt.contrast || 1) }); await b.close();
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.from(r.png, 'base64')); console.log(out); r.report.forEach((q, i) => console.log(String(i + 1).padStart(3), Array.isArray(q) ? 'average colour ' + q.join(' ') : q));
})().catch((e) => { console.error(e.message); process.exit(1); });
