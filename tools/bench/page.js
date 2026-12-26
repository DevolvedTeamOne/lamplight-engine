// The page around the scenes in dist/bench.html: a button, a progress line, and a table to copy.
(() => {
  const css = document.createElement('style'); css.textContent = `
#bench{position:fixed;inset:0;overflow:auto;background:#0d1017;color:#d9dee6;font:16px/1.5 system-ui,sans-serif;display:flex;justify-content:center;z-index:9}
#bench main{width:min(980px,100%);padding:40px 24px;box-sizing:border-box}
#bench h1{font-size:28px;line-height:1.2;margin:0 0 12px}#bench p{margin:0 0 14px;max-width:62ch}
#bench button{font:inherit;font-weight:600;padding:10px 18px;border:0;border-radius:6px;background:#f0a83c;color:#17130b;cursor:pointer}#bench button:focus-visible{outline:3px solid #9cc4ff;outline-offset:2px}
#bench .wide{overflow-x:auto;margin:20px 0}#bench table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}#bench th,#bench td{padding:7px 10px;text-align:right;border-bottom:1px solid #263041;white-space:nowrap}#bench th:first-child,#bench td:first-child{text-align:left}#bench th{font-weight:600;color:#9aa6b8}
#bench small{color:#9aa6b8}#benchbar{position:fixed;left:0;right:0;bottom:0;background:#0d1017;color:#d9dee6;font:15px/1.4 system-ui,sans-serif;padding:8px 16px;z-index:9}`; document.head.appendChild(css);
  const el = (t, text, up) => { const e = document.createElement(t); if (text) e.textContent = text; up?.appendChild(e); return e; }, box = el('div', '', document.body); box.id = 'bench'; const main = el('main', '', box);
  const wait = () => new Promise((f) => requestAnimationFrame(f)), f1 = (v) => (v === null || Number.isNaN(v) ? '-' : v.toFixed(1)), dot = new Uint8Array(4);
  /** the picture is asked for one pixel, which it can only give when it is finished */
  const finish = () => { const gl = gfx.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); };

  async function measure(s) {
    s.setup(); g.sound.volume?.('master', 0); window.nodraw = true; step(bench.warm); window.nodraw = false; step(2); finish(); await wait();
    const gl = gfx.gl, X = window.cardTimer, asked = [], gaps = [], cpu = [], card = [], n = Math.min(s.frames, 480), t0 = performance.now(); let last = 0, i = 0;
    const answers = (all) => { while (asked.length && (all || gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE))) { const q = asked.shift(); if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(X.GPU_DISJOINT_EXT)) card.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } };
    // as it is played: one frame for every picture the screen shows
    for (; i < n && performance.now() - t0 < 9000; i++) { const t = await wait(); if (last) gaps.push(t - last); last = t; s.each?.(i); const q = X && gl.createQuery(); if (q) gl.beginQuery(X.TIME_ELAPSED_EXT, q); const a = performance.now(); step(1); cpu.push(performance.now() - a); if (q) { gl.endQuery(X.TIME_ELAPSED_EXT); asked.push(q); answers(false); } }
    // flat out: every frame finished before the next begins, so a fast screen or a slow one makes no difference
    finish(); const t1 = performance.now(); let m = 0; for (; m < 40 && performance.now() - t1 < 3000; m++) { s.each?.(i + m); step(1); finish(); } const flat = (performance.now() - t1) / m; for (let k = 0; k < 5; k++) await wait(); if (X) answers(true); inp.keys.clear();
    const q = bench.q; return { id: s.id, name: s.name, fps: 1000 / q(gaps, 0.5), low: 1000 / q(gaps, 0.95), worst: q(gaps, 1), cpu: q(cpu, 0.5), card: card.length ? q(card, 0.5) : null, flat };
  }
  const word = (r) => (r.low >= 57 ? 'Smooth' : r.low >= 45 ? 'Nearly smooth' : r.low >= 28 ? 'Playable' : 'Too slow');
  function results(R, own) {
    main.textContent = ''; el('h1', 'Results', main); el('p', 'Screen: ' + gfx.cw + ' x ' + gfx.ch + '. Graphics card: ' + (gfx.card || 'unknown') + '.', main); if (gfx.software) el('p', 'The browser is not using a graphics card. Turn on hardware acceleration in its settings and run this again.', main);
    const lines = ['Engine benchmark', 'Card: ' + gfx.card, 'Browser: ' + navigator.userAgent, 'Screen: ' + gfx.cw + 'x' + gfx.ch, 'Yardstick: ' + f1(bench.yardstick()) + ' ms', '', 'scene | fps | 95% above | worst gap ms | processor ms | card ms | whole frame flat out ms'], wide = el('div', '', main); wide.className = 'wide'; const T = el('table', '', wide), h = el('tr', '', el('thead', '', T)), b = el('tbody', '', T); for (const t of ['Scene', 'Frames a second', '95% are above', 'Longest gap', 'Whole frame, flat out', 'Verdict']) el('th', t, h).scope = 'col';
    for (const r of R) { const tr = el('tr', '', b); for (const v of [r.name, f1(r.fps), f1(r.low), f1(r.worst) + ' ms', f1(r.flat) + ' ms', word(r)]) el('td', v, tr); lines.push([r.id, f1(r.fps), f1(r.low), f1(r.worst), r.cpu.toFixed(2), r.card === null ? '-' : r.card.toFixed(2), r.flat.toFixed(2)].join(' | ')); }
    for (const o of own) { lines.push('', o.name); for (const k in o.own) lines.push('  ' + k + ' ' + o.own[k].toFixed(2)); }
    const text = lines.join('\n'), p = el('p', '', main), c = el('button', 'Copy the numbers', p); c.onclick = async () => { try { await navigator.clipboard.writeText(text); } catch { const a = el('textarea', '', main); a.value = text; a.select(); document.execCommand('copy'); a.remove(); } c.textContent = 'Copied'; }; el('small', 'Frames a second stop at what your screen can show. "Whole frame, flat out" is the real cost: under 16.7 ms is 60 frames a second, under 7 ms is 144.', el('p', '', main)); box.style.display = 'flex'; window.benchText = text;
  }
  async function start() {
    box.style.display = 'none'; const bar = el('div', '', document.body); bar.id = 'benchbar'; bench.real(true); const R = [], own = [], L = bench.scenes, only = window.benchOnly || L.map((s) => s.id); let k = 0;
    for (const s of L) { if (!only.includes(s.id)) continue; bar.textContent = `${++k} of ${only.length}: ${s.name}, ${s.what || 'a few seconds without a moving picture'}. Keep this tab in front.`; await wait(); await wait(); if (s.once) { window.nodraw = gfx.software; own.push({ name: s.name, own: s.once() }); window.nodraw = false; } else R.push(await measure(s)); }
    bar.remove(); results(R, own); return true;
  }
  const ready = () => { if (window.err) return; if (!window.ready) return void setTimeout(ready, 100); document.getElementById('s')?.remove(); main.textContent = ''; el('h1', 'How fast does the engine run here?', main); el('p', `This plays ${bench.scenes.length} heavy scenes by itself: crowds, a storm full of fires, a fast car, a very old save. It takes about two minutes. Press F11 first if you want the numbers for a full screen, and leave this tab in front until the table appears.`, main); el('p', 'It keeps its own saves, so games you have played are not touched. Nothing is sent anywhere.', main); const b = el('button', 'Start', main); b.onclick = start; b.focus(); window.benchStart = start; };
  el('p', 'Loading...', main); ready();
})();
