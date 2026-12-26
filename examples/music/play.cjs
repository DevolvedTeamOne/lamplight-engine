// The page plays, changes with the mood and the band, comes to an end, and has a radio.
const { open } = require('../../tests/browser.cjs'), path = require('path');
(async () => {
  let bad = 0; const ok = (c, what) => { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) bad++; }, b = await open(1000, 800, path.join(__dirname, '../../dist/music.html')), P = b.page, says = (t, ms = 12000) => P.waitForFunction((q) => document.getElementById('now').textContent.includes(q), t, { timeout: ms }).then(() => true, () => false);
  await P.click('#play'); ok(await says('Dusk plays Road, 72'), 'it plays'); await P.click('#moods button:nth-child(4)'); ok(await says('134 beats'), 'a fight is faster'); await P.click('#styles button:nth-child(3)'); ok(await says('Neon plays Neon'), 'another band takes over');
  await P.click('#ends button:nth-child(1)'); ok(await says('The last chord'), 'it comes to an end'); await P.click('#stations button:nth-child(2)'); ok(await says('Coast Radio'), 'the radio plays'); await P.click('#ends button:nth-child(5)'); ok(await says('Silence'), 'and silence is silence'); ok(!b.log.length, 'nothing in the console ' + b.log.join());
  await b.browser.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL ' + e.stack); process.exit(1); });
