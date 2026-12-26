// Makes something other people can play.
//   npm run export                               dist/web/ and a zip of it, for any web space or itch.io
//   npm run export -- desktop                    a program for this computer
//   npm run export -- desktop windows mac linux  programs for others. The mac one only works on a Mac, because a Mac refuses programs that were not signed on one
// The desktop version is the same page inside Electron. Its packager is fetched the first time (about 100 MB for each system) and is no part of the project.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { spawnSync } = require('child_process'), esbuild = require('esbuild'), build = require('../build.cjs');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist'), pack = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), name = pack.productName || pack.name;
const PACKAGER = '@electron/packager@20.3.1', ELECTRON = '45.8.2', SYSTEMS = { windows: ['win32', 'x64'], mac: ['darwin', 'universal'], linux: ['linux', 'x64'] };
const size = (f) => (fs.statSync(f).size / 1048576).toFixed(1) + ' MB', show = (f) => path.relative(ROOT, f), stop = (s) => { console.error(s); process.exit(1); };

/** a zip file of a folder, small enough to need no package. Keeps links and the right to run a program */
function zip(folder, out, prefix = '') {
  const table = Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; }), crc = zlib.crc32 || ((b) => { let c = ~0; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; });
  const file = fs.openSync(out, 'w'), heads = []; let at = 0; const put = (b) => { fs.writeSync(file, b); at += b.length; }, d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), day = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const walk = (dir, rel) => { for (const f of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, f), r = rel + f, s = fs.lstatSync(p); if (s.isDirectory()) { walk(p, r + '/'); continue; }
    const link = s.isSymbolicLink(), raw = link ? Buffer.from(fs.readlinkSync(p)) : fs.readFileSync(p), small = zlib.deflateRawSync(raw, { level: raw.length > 4e6 ? 5 : 9 }), n = Buffer.from(r), h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt16LE(time, 6); h.writeUInt16LE(day, 8); h.writeUInt32LE(crc(raw), 10); h.writeUInt32LE(small.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(n.length, 22);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x314, 4); h.copy(c, 6); const program = process.platform === 'win32' ? !/\.\w+$/.test(f) : s.mode & 0o111; c.writeUInt32LE(((link ? 0o120777 : program ? 0o100755 : 0o100644) << 16) >>> 0, 38); c.writeUInt32LE(at, 42); heads.push(c, n);
    put(Buffer.from([0x50, 0x4b, 3, 4])); put(h); put(n); put(small);
  } }; walk(folder, prefix);
  const start = at; for (const b of heads) put(b); const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(heads.length / 2, 8); e.writeUInt16LE(heads.length / 2, 10); e.writeUInt32LE(at - start, 12); e.writeUInt32LE(start, 16); put(e); fs.closeSync(file); return out;
}
/** the page for players: smaller than the one of npm run build. `more` changes how it is built, for a page beside the game */
function web(to, more = {}) { fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(path.join(to, 'index.html'), build.page(esbuild.buildSync({ ...build.options, define: { DEV: 'false' }, minify: true, ...more }).outputFiles[0].text)); fs.writeFileSync(path.join(to, 'LICENSES.txt'), build.licenses()); return to; }

// Windows and macOS want their own icon files. Both may simply hold a picture of 256 x 256
function icons(to) {
  const png = path.join(ROOT, 'icon.png'); if (!fs.existsSync(png)) return null; const b = fs.readFileSync(png), n = [16, 20].map((i) => b.readUInt32BE(i)); if (n[0] !== 256 || n[1] !== 256) stop('icon.png has to be 256 x 256');
  const ico = Buffer.alloc(22); ico.writeUInt16LE(1, 2); ico.writeUInt16LE(1, 4); ico.writeUInt16LE(1, 10); ico.writeUInt16LE(32, 12); ico.writeUInt32LE(b.length, 14); ico.writeUInt32LE(22, 18); fs.writeFileSync(path.join(to, 'icon.ico'), Buffer.concat([ico, b]));
  const icns = Buffer.alloc(16); icns.write('icns', 0); icns.writeUInt32BE(b.length + 16, 4); icns.write('ic08', 8); icns.writeUInt32BE(b.length + 8, 12); fs.writeFileSync(path.join(to, 'icon.icns'), Buffer.concat([icns, b])); return path.join(to, 'icon');
}
const MAIN = `// Shows the game in a window of its own. F11 switches between window and full screen.
const { app, BrowserWindow, Menu, shell } = require('electron'), path = require('path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit(); // two at once would fight over the save
app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  const w = new BrowserWindow({ width: 1280, height: 720, useContentSize: true, minWidth: 640, minHeight: 360, backgroundColor: '#0b0d14', icon: path.join(__dirname, 'icon.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });
  w.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  app.on('second-instance', () => { if (w.isMinimized()) w.restore(); w.focus(); });
  w.loadFile('index.html');
});
app.on('window-all-closed', () => app.quit());
`;
function desktop(list) {
  const app = web(path.join(DIST, 'desktop-app')), made = []; fs.writeFileSync(path.join(app, 'main.js'), MAIN); fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: pack.name, productName: name, version: pack.version, main: 'main.js' }, null, 2));
  if (fs.existsSync(path.join(ROOT, 'icon.png'))) fs.copyFileSync(path.join(ROOT, 'icon.png'), path.join(app, 'icon.png')); const icon = icons(DIST);
  for (const s of list) {
    const [platform, arch] = SYSTEMS[s], args = ['--yes', PACKAGER, app, name, '--platform=' + platform, '--arch=' + arch, '--electron-version=' + ELECTRON, '--out=' + path.join(DIST, 'desktop'), '--overwrite', '--asar', ...(icon ? ['--icon=' + icon] : []), ...(s === 'mac' ? ['--osx-sign.identity=-', '--osx-sign.identityValidation=false'] : [])];
    console.log('Packing for ' + s + '...'); const win = process.platform === 'win32', r = spawnSync(win ? 'npx.cmd' : 'npx', win ? args.map((a) => (/\s/.test(a) ? `"${a}"` : a)) : args, { cwd: DIST, stdio: ['ignore', 'inherit', 'inherit'], shell: win }); if (r.status) stop('That did not work. The lines above say why.');
    const dir = path.join(DIST, 'desktop', `${name}-${platform}-${arch}`), out = path.join(DIST, `${pack.name}-${pack.version}-${s}.zip`); fs.writeFileSync(path.join(dir, 'LICENSES-game.txt'), build.licenses()); made.push(zip(dir, out, name + '/'));
  }
  fs.rmSync(app, { recursive: true, force: true }); for (const f of ['icon.ico', 'icon.icns']) fs.rmSync(path.join(DIST, f), { force: true }); return made;
}
module.exports = { zip, web };
if (require.main === module) {
  const [what = 'web', ...rest] = process.argv.slice(2); fs.mkdirSync(DIST, { recursive: true });
  if (what === 'web') { const f = zip(web(path.join(DIST, 'web')), path.join(DIST, `${pack.name}-${pack.version}-web.zip`)); console.log(`${show(f)}  ${size(f)}\nOn itch.io: choose "HTML", upload this file, tick "This file will be played in the browser". On a web space: put the contents of dist/web there.`); }
  else if (what === 'desktop') { const here = { win32: 'windows', darwin: 'mac', linux: 'linux' }[process.platform], list = rest.length ? rest : [here]; for (const s of list) { if (!SYSTEMS[s]) stop(`I know windows, mac and linux, not ${s}`); if (s === 'mac' && here !== 'mac') stop('A program for the Mac has to be made on a Mac, because it must be signed there. The web version plays on a Mac as it is.'); } for (const f of desktop(list)) console.log(`${show(f)}  ${size(f)}`); }
  else stop('Usage: npm run export [-- desktop [windows] [mac] [linux]]');
}
