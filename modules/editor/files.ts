// Where maps are kept: in this browser while you work, as a file to pass on, and as a page that plays by itself.
import { SAVE_KEY } from '../../game/theme';
import type { MapDoc } from '../towns/types';

/** the page as it came, before the editor put anything into it. Taken when this file is loaded */
const PAGE = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
const DB = 'retro-editor', mem = new Map<string, any>(); let db: Promise<IDBDatabase | null> | null = null;
const open = () => (db ||= new Promise((ok) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('maps'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); setTimeout(() => ok(null), 2500); } catch { ok(null); } }));
/** Keeps a map in this browser. False when the browser does not let us, as in some private windows. */
export async function keep(name: string, v: any): Promise<boolean> { mem.set(name, v); const d = await open(); if (!d) return false; return new Promise((ok) => { try { const t = d.transaction('maps', 'readwrite'); t.objectStore('maps').put(v, name); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch { ok(false); } }); }
export async function kept(name: string): Promise<any> { if (mem.has(name)) return mem.get(name); const d = await open(); if (!d) return null; return new Promise((ok) => { try { const r = d.transaction('maps').objectStore('maps').get(name); r.onsuccess = () => ok(r.result ?? null); r.onerror = () => ok(null); } catch { ok(null); } }); }

export const fileName = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'town';
export function download(name: string, content: string, type: string) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([content], { type })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
/** One entry to a line, so that two versions of a map can be compared. */
export function pretty(doc: MapDoc & { title?: string }) { return '{\n' + Object.entries(doc).filter(([, v]) => v !== undefined).map(([k, v]) => `  ${JSON.stringify(k)}: ` + (Array.isArray(v) && v.length && typeof v[0] === 'object' ? '[\n' + v.map((e) => '    ' + JSON.stringify(e)).join(',\n') + '\n  ]' : JSON.stringify(v))).join(',\n') + '\n}\n'; }
const MARK = ['<script id="map"', 'type="application/json">'].join(' '); // put together here, so that the page's own code does not hold it in one piece
/** the page without the map it came with */
function cut(p: string) { const a = p.indexOf(MARK), b = p.indexOf('</script>', a); return a < 0 || b < 0 ? p : p.slice(0, a) + p.slice(b + 9); }
/** This very page with a map inside, which starts as a game instead of the editor. */
export function playable(doc: MapDoc, title: string) {
  const json = JSON.stringify({ ...doc, title }).replace(/</g, '\\u003c'), page = carried() ? cut(PAGE) : PAGE, safe = title.replace(/[<>&]/g, ''), at = page.indexOf('<body>') + 6;
  return page.slice(0, at).replace(/<title>[^<]*<\/title>/, () => `<title>${safe}</title>`) + MARK + json + '</script>\n' + page.slice(at).replace(/<b>[^<]*<\/b>/, () => `<b>${safe}</b>`);
}
/** the map a playable page carries */
export function carried(): any { try { return JSON.parse(document.getElementById('map')?.textContent || 'null'); } catch { return null; } }
/** the name of the save of a playable page: every map has its own */
export const saveName = (title: string) => SAVE_KEY + '.map.' + fileName(title);
