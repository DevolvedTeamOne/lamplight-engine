// Turns the code-made sounds into one string, so the game can start a worker without another file.
import { buildSync } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), r = buildSync({ entryPoints: [path.join(here, 'worker-entry.js')], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022' });
fs.writeFileSync(path.join(here, '../src/worker.gen.js'), '// made by tools/build-worker.mjs\nexport const WORKER = ' + JSON.stringify(r.outputFiles[0].text) + ';\n'); console.log('worker', (r.outputFiles[0].text.length / 1024) | 0, 'KB');
