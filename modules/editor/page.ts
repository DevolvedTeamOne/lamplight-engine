// The entry point of dist/editor.html: the game's own main.ts, with its map changed for the editor's. `npm run build` makes it beside the game.
import { before } from '../../src/boot';
import { carried } from './files';
import { editor } from './index';

/** Modules that work on any map. The others belong to the demo's own streets and people, and would look for them in vain. A game adds its own ids here. */
const ANYWHERE = ['skills', 'vehicles', 'items', 'atmosphere', 'sound', 'devtools'];
before.push((setup) => editor(setup, setup.mods.filter((m) => ANYWHERE.includes(m.id) && !(m.id === 'devtools' && carried()))));
