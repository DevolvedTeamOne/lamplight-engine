// Conditions: names are numbers (0 when nobody set them), with + - < > <= >= == != && || ! and functions.
export interface Env { get(name: string): number; fn(name: string, words: string[]): number }
type Run = (e: Env) => number;
export interface Cond { run: Run; /** every function it calls */ calls: [string, string[]][]; /** every name it reads */ names: string[] }
/** function: how many words it takes */
export const FNS: Record<string, number> = { alive: 1, here: 1, met: 1, unheard: 1, heard: 1, active: 1, at: 2, done: 1, out: 2, seen: 1, has: 1, flag: 1 };

const cache = new Map<string, Cond>();
export function compile(src: string): Cond {
  const hit = cache.get(src); if (hit) return hit;
  const bad = (m: string): never => { throw new Error(`${m} in the condition: ${src}`); };
  const tok = (src.match(/&&|\|\||[<>=!]=|[<>!(),+-]|\d+(?:\.\d+)?|[A-Za-z_][\w.]*/g) || []) as string[];
  if (tok.join('') !== src.replace(/\s+/g, '')) bad('Something unreadable');
  const calls: [string, string[]][] = [], names: string[] = []; let i = 0;
  const level = (next: () => Run, ops: Map<string, (a: number, b: number) => number>) => (): Run => {
    let l = next(); while (ops.has(tok[i])) { const f = ops.get(tok[i++])!, a = l, b = next(); l = (e) => f(a(e), b(e)); } return l;
  };
  const atom = (): Run => {
    const t = tok[i++]; if (t === undefined) return bad('Something missing');
    if (t === '!') { const a = atom(); return (e) => (a(e) ? 0 : 1); }
    if (t === '-') { const a = atom(); return (e) => -a(e); }
    if (t === '(') { const a = or(); if (tok[i++] !== ')') bad('A bracket is not closed'); return a; }
    if (/^\d/.test(t)) return () => +t;
    if (!/^\w/.test(t)) return bad('Unexpected ' + t);
    if (tok[i] !== '(') { names.push(t); return (e) => e.get(t); }
    const words: string[] = []; i++;
    while (tok[i] !== ')') { if (words.length && tok[i++] !== ',') bad('A comma is missing'); if (!/^\w/.test(tok[i] || '')) bad('A word is missing'); words.push(tok[i++]); } i++;
    if (!Object.hasOwn(FNS, t) || FNS[t] !== words.length) bad(`Unknown or misused ${t}()`);
    calls.push([t, words]); return (e) => e.fn(t, words);
  };
  const add = level(atom, new Map([['+', (a, b) => a + b], ['-', (a, b) => a - b]]));
  const compare = level(add, new Map([['<', (a, b) => +(a < b)], ['>', (a, b) => +(a > b)], ['<=', (a, b) => +(a <= b)], ['>=', (a, b) => +(a >= b)], ['==', (a, b) => +(a === b)], ['!=', (a, b) => +(a !== b)]]));
  const and = level(compare, new Map([['&&', (a, b) => +(!!a && !!b)]])), or: () => Run = level(and, new Map([['||', (a, b) => +(!!a || !!b)]]));
  const run = or(); if (i !== tok.length) bad('Something left over');
  const out = { run, calls, names }; cache.set(src, out); return out;
}
