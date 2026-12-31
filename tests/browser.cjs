// Opens dist/index.html, or the page named in PAGE, in a headless Chromium with a software graphics card. Used by run.cjs and shot.cjs.
// CARD=1 draws on the computer's real graphics card instead: much faster, for pictures and quick checks while working. What counts is a run without it.
// SEED=302 node tests/play/traffic.cjs plays with fixed random numbers: the same seed on the same build gives the same run.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
/** the first Playwright that has its browser: one installed here, or the one a Claude cloud session comes with */
function playwright() { for (const p of ['playwright', '/opt/node-tools/node_modules/playwright']) try { const q = require(p); if (fs.existsSync(q.chromium.executablePath())) return q; } catch { /* next one */ } throw new Error('No Playwright with a browser was found. Run: npm i -D playwright && npx playwright install chromium'); }
exports.playwright = playwright;
exports.open = async (w = 1280, h = 720, file = path.join(ROOT, process.env.PAGE || 'dist/index.html'), before = '') => {
  const browser = await playwright().chromium.launch({ ...(process.env.CARD ? { channel: 'chromium' } : {}), args: [...(process.env.CARD ? ['--force_high_performance_gpu', '--mute-audio'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } }), log = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text())) log.push(m.text().slice(0, 700)); }); page.on('pageerror', (e) => log.push(String(e.stack || e).slice(0, 900)));
  // the game is stepped by hand from here on, so a slow machine gives the same result as a fast one
  await page.addInitScript(() => { window.manual = true; }); if (process.env.SEED) await page.addInitScript((n) => { let a = n * 7919 + 13; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, +process.env.SEED); if (before) await page.addInitScript(before); await page.goto('file://' + file); await page.waitForFunction('window.ready || window.err', null, { timeout: 90000 });
  const err = await page.evaluate('window.err'); if (err) { await browser.close(); throw new Error('The game did not start: ' + err + '\n' + log.join('\n')); }
  await page.evaluate(() => document.getElementById('s')?.remove());
  return { browser, page, log, ev: (f, a) => page.evaluate(f, a), step: (n, dt = 1 / 60) => page.evaluate(([n, dt]) => window.step(n, dt), [n, dt]), shot: async (name) => { await page.evaluate(() => { const d = window.nodraw; window.nodraw = false; window.step(2); window.nodraw = d; }); const p = path.join(ROOT, 'dist', name + '.png'); await page.screenshot({ path: p, timeout: 120000 }); return p; } };
};
