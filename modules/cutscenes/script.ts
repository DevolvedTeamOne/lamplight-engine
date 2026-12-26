// The writing format of cutscenes: one step per line. README.md explains it. Knows nothing about the game.
export type Op = 'cut' | 'pan' | 'follow' | 'zoom' | 'fade' | 'wait' | 'title' | 'put' | 'walk' | 'face' | 'pose' | 'hide' | 'show' | 'time' | 'shake' | 'sound' | 'together' | 'do' | 'say';
export interface Step {
  op: Op;
  /** a place, a person or "player" */ at?: string; who?: string; text?: string;
  /** seconds, an hour, a strength */ n?: number; zoom?: number; /** walk: run. fade: out */ on?: boolean;
  /** begin the next step at once */ and?: boolean; if?: string; /** in the script */ line: number;
}
export interface Scene {
  id: string; /** an event or a signal that starts it */ on?: string; /** a place that starts it when the player comes there */ at?: string; if?: string;
  /** people without whom it does not start */ needs: string[]; /** starts by itself more than once */ again: boolean; /** also in the middle of a fight */ any: boolean; /** also while the player rides, drives or sails */ riding: boolean; steps: Step[];
}

const W = '([\\w.]+)', N = '(-?(?:\\d+(?:\\.\\d+)?|\\.\\d+))', ZOOM = `(?:\\s+zoom\\s+${N})?`, num = (s?: string) => (s === undefined ? undefined : +s);
/** each command: how it looks, and what it means */
const FORM: Record<string, [RegExp, string, (m: string[]) => Partial<Step>]> = {
  cut: [new RegExp(`^${W}${ZOOM}$`), 'cut place [zoom 1.5]', (m) => ({ at: m[1], zoom: num(m[2]) })],
  pan: [new RegExp(`^${W}${ZOOM}\\s+${N}$`), 'pan place [zoom 1.5] seconds', (m) => ({ at: m[1], zoom: num(m[2]), n: +m[3] })],
  follow: [new RegExp(`^${W}${ZOOM}$`), 'follow person [zoom 1.5]', (m) => ({ who: m[1], zoom: num(m[2]) })],
  zoom: [new RegExp(`^${N}\\s+${N}$`), 'zoom 1.5 seconds', (m) => ({ zoom: +m[1], n: +m[2] })],
  fade: [new RegExp(`^(in|out)\\s+${N}$`), 'fade in seconds, fade out seconds', (m) => ({ on: m[1] === 'out', n: +m[2] })],
  wait: [new RegExp(`^${N}$`), 'wait seconds', (m) => ({ n: +m[1] })],
  title: [/^(.+)$/, 'title Big words | small words', (m) => ({ text: m[1] })],
  put: [new RegExp(`^${W}\\s+${W}$`), 'put person place', (m) => ({ who: m[1], at: m[2] })],
  walk: [new RegExp(`^${W}\\s+${W}(\\s+run)?$`), 'walk person place [run]', (m) => ({ who: m[1], at: m[2], on: !!m[3] })],
  face: [new RegExp(`^${W}\\s+${W}$`), 'face person place', (m) => ({ who: m[1], at: m[2] })],
  pose: [new RegExp(`^${W}\\s+${W}$`), 'pose person name', (m) => ({ who: m[1], text: m[2] })],
  hide: [new RegExp(`^${W}$`), 'hide person', (m) => ({ who: m[1] })],
  show: [new RegExp(`^${W}$`), 'show person', (m) => ({ who: m[1] })],
  time: [new RegExp(`^${N}$`), 'time hour', (m) => ({ n: +m[1] })],
  shake: [new RegExp(`^${N}$`), 'shake 0.5', (m) => ({ n: +m[1] })],
  sound: [new RegExp(`^${W}$`), 'sound name', (m) => ({ text: m[1] })],
  together: [/^$/, 'together', () => ({})],
};

export function parse(src: string): Scene[] {
  const out: Scene[] = [];
  src.split('\n').forEach((raw, k) => {
    let s = raw.trim(); const line = k + 1; if (!s || s.startsWith('//')) return;
    const bad = (m: string): never => { throw new Error(`${m}, line ${line} of the scenes: ${raw.trim()}`); };
    if (s.startsWith('::')) {
      const m = /^::\s*([\w.]+)((?:\s+(?:(?:on|at|if|needs)=(?:"[^"]*"|\S+)|again|any|riding))*)$/.exec(s); if (!m) return bad('A scene header that cannot be read');
      const opt = (n: string) => { const q = new RegExp(`\\s${n}=(?:"([^"]*)"|(\\S+))`).exec(m[2]); return q ? q[1] ?? q[2] : undefined; }, word = (n: string) => new RegExp(`\\s${n}(\\s|$)`).test(m[2].replace(/"[^"]*"/g, '""'));
      if (out.some((o) => o.id === m[1])) bad('Two scenes with this name'); out.push({ id: m[1], on: opt('on'), at: opt('at'), if: opt('if'), needs: (opt('needs') || '').split(',').map((q) => q.trim()).filter(Boolean), again: word('again'), any: word('any'), riding: word('riding'), steps: [] }); return;
    }
    const steps = out[out.length - 1]?.steps; if (!steps) return bad('A step before the first scene'); let cond: string | undefined, and = false;
    const c = /^\[([^\]]+)\]\s*(.*)$/.exec(s); if (c) { cond = c[1]; s = c[2]; }
    const add = (o: Partial<Step> & { op: Op }) => { steps.push({ ...o, if: cond, and, line }); };
    if (s.startsWith('~')) return add({ op: 'do', text: s.slice(1).trim() });
    if (/\s&$/.test(s)) { and = true; s = s.replace(/\s+&$/, ''); }
    const say = /^([\w.]+|\*):\s+(.+)$/.exec(s); if (say) return add({ op: 'say', who: say[1], text: say[2] });
    const [, op, rest] = /^(\w+)\s*(.*)$/.exec(s) || [], f = Object.hasOwn(FORM, op || '') ? FORM[op] : null; if (!f) return bad('No such command'); const m = f[0].exec(rest); if (!m) return bad('It should look like: ' + f[1]); add({ op: op as Op, ...f[2](m) });
  });
  return out;
}
