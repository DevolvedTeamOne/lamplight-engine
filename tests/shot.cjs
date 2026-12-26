// A quick look at the running game: node tests/shot.cjs <name> "<code to run in the page>" [frames]
// The code sees api, g, ui, inp, web, step(). Cutscenes are skipped and the director rests unless it sets skipScenes or noDrama = false. Example: node tests/shot.cjs night "api.newGame(); g.hour = 22" 60
const { open } = require('./browser.cjs'); const [, , name = 'shot', code = 'api.newGame()', frames = '30'] = process.argv;
(async () => { const b = await open(); await b.ev('window.skipScenes = window.noDrama = true;0'); await b.ev(code + ';0'); await b.ev('window.nodraw = true;0'); await b.step(+frames); // only the last frames are drawn, a software graphics card is slow
  console.log(await b.shot(name)); if (b.log.length) console.log(b.log.join('\n')); await b.browser.close(); })().catch((e) => { console.error(e.message); process.exit(1); });
