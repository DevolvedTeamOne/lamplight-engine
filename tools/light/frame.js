// One side of the comparison: an engine that does what the page around it says. Messages: { id, do, ... } in, { id, ... } back.
(() => {
  const now = () => performance.now(), dot = new Uint8Array(4), mid = (a) => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : null; };
  /** each frame averaged with the next: some light is worked out in every second frame only, and a middle value would miss it */
  const pairs = (a) => (a.length > 1 ? a.slice(1).map((v, i) => (v + a[i]) / 2) : a);
  /** the picture is asked for one pixel, which it can only give when it is finished */
  const finish = () => { const gl = gfx.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); };
  const asked = []; let cards = [], pic = 0;
  const answers = () => { const gl = gfx.gl, X = window.cardTimer; while (X && asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) { const q = asked.shift(); if (!gl.getParameter(X.GPU_DISJOINT_EXT)) cards.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } };
  /** times the drawing: what the processor spends on it, and what the card does if it tells */
  const tap = () => { const r = gfx.render.bind(gfx); gfx.render = (s, f) => { const gl = gfx.gl, X = window.cardTimer, q = X && !window.shareTimer && asked.length < 60 && gl.createQuery(); if (q) gl.beginQuery(X.TIME_ELAPSED_EXT, q); const a = now(); r(s, f); pic = now() - a; if (q) { gl.endQuery(X.TIME_ELAPSED_EXT); asked.push(q); } answers(); }; };
  const acts = {
    open: (m) => { lightScenes.open(m.scene, m.fx); if (m.hour !== undefined) lightScenes.hour = m.hour; return { hour: lightScenes.hour }; },
    tick: (m) => { lightScenes.hour = m.hour; lightScenes.tick(m.dt, m.draw, m.keys, m.mouse); if (cards.length > 90) cards = cards.slice(-90); return { card: mid(pairs(cards)) }; },
    /** frames flat out, each finished before the next begins */
    async measure(m) { const whole = [], cpu = []; lightScenes.hour = m.hour; for (let i = 0; i < 2; i++) lightScenes.tick(1 / 60); finish(); cards = []; const end = now() + m.most; for (let i = 0; i < m.frames && (i < 3 || now() < end); i++) { const a = now(); lightScenes.tick(1 / 60); finish(); whole.push(now() - a); cpu.push(pic); } for (let i = 0; i < 12 && asked.length; i++) { await new Promise((f) => setTimeout(f, 4)); answers(); } return { whole: pairs(whole), cpu: pairs(cpu), card: pairs(cards) }; },
    /** milliseconds on the card for each step of the picture, if this version keeps count of them */
    async passes(m) { if (!window.cardTimer || !('timing' in gfx)) return { ms: null }; lightScenes.hour = m.hour; window.shareTimer = gfx.timing = true; for (const k in gfx.ms) delete gfx.ms[k]; for (let i = 0; i < 40; i++) { lightScenes.tick(1 / 60); finish(); if (i % 8 === 7) await new Promise((f) => setTimeout(f, 4)); } const ms = { ...gfx.ms }; gfx.timing = false; lightScenes.tick(1 / 60); window.shareTimer = false; return { ms, stats: { ...gfx.stats } }; },
    /** the same scene at every level of lighting this version offers */
    async levels(m) { if (!('force' in gfx)) return { levels: null }; const was = gfx.force, levels = {}; for (const l of [1, 2, 3, 4]) { gfx.force = l; levels[l] = mid((await acts.measure(m)).whole); } gfx.force = was; return { levels }; },
  };
  addEventListener('message', async (e) => { const m = e.data; if (e.source !== parent || !m || !acts[m.do]) return; let r; try { r = await acts[m.do](m); } catch (err) { r = { error: String(err?.stack || err).slice(0, 400) }; } parent.postMessage({ side: SIDE, id: m.id, ...r }, '*'); });
  const ready = () => { if (!window.ready && !window.err) return void setTimeout(ready, 60); if (window.ready) { document.getElementById('s')?.remove(); tap(); } parent.postMessage({ side: SIDE, ready: true, error: window.err, gpu: window.gfx?.card, software: !!window.gfx?.software, scenes: window.lightScenes?.scenes.map(({ id, name, hour }) => ({ id, name, hour })) }, '*'); }; ready();
})();
