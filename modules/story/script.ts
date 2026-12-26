// The writing format. One text holds many nodes, so conversations stay readable. README.md explains it.
import { compile } from './expr';

export type Step = { if?: string } & ({ t: 'say'; who: string; text: string } | { t: 'do'; fx: string } | { t: 'go'; to: string } | { t: 'pick'; text: string; tag?: string; to: string });
export interface Node { id: string; who?: string; call?: string; if?: string; prio: number; once: boolean; steps: Step[] }
export interface Bark { who: string; if?: string; text: string; id: string }

export function parse(src: string): Node[] {
  const out: Node[] = [], ids = new Set<string>();
  src.split('\n').forEach((raw, at) => {
    const s = raw.trim(); if (!s || s.startsWith('//')) return;
    const bad = (m: string): never => { throw new Error(`${m}, line ${at + 1} of the script: ${s}`); };
    if (s.startsWith('::')) {
      const m = /^::\s*([\w.]+)((?:\s+(?:(?:who|call|if|prio)=(?:"[^"]*"|\S+)|once))*)$/.exec(s); if (!m) return bad('A node header that cannot be read');
      const opt = (k: string) => { const q = new RegExp(`\\s${k}=(?:"([^"]*)"|(\\S+))`).exec(m[2]); return q ? q[1] ?? q[2] : undefined; };
      if (ids.has(m[1])) bad('Two nodes with this name'); ids.add(m[1]);
      const n: Node = { id: m[1], who: opt('who'), call: opt('call'), if: opt('if'), prio: +(opt('prio') || 0), once: /\sonce(\s|$)/.test(m[2].replace(/"[^"]*"/g, '""')), steps: [] };
      if (n.if) compile(n.if); out.push(n); return;
    }
    const steps = out[out.length - 1]?.steps; if (!steps) return bad('Text before the first node');
    let r = s, cond: string | undefined; const c = /^\[([^\]]+)\]\s*(.*)$/.exec(s); if (c) { cond = c[1]; r = c[2]; compile(cond); }
    let m: RegExpExecArray | null;
    if (r.startsWith('~')) steps.push({ t: 'do', fx: r.slice(1).trim(), if: cond });
    else if ((m = /^->\s*([\w.]+)$/.exec(r))) steps.push({ t: 'go', to: m[1], if: cond });
    else if ((m = /^>\s*(.+?)\s*(?:#(\w+)\s*)?->\s*([\w.]+)$/.exec(r))) steps.push({ t: 'pick', text: m[1], tag: m[2], to: m[3], if: cond });
    else if ((m = /^([\w.]+|\*):\s+(.+)$/.exec(r))) steps.push({ t: 'say', who: m[1], text: m[2], if: cond });
    else bad('A line that cannot be read');
  });
  return out;
}

/** who | condition | text, one per line. The id comes from the words, so barks can be added and moved without mixing up old saves. */
export function parseBarks(src: string): Bark[] {
  return src.split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('//')).map((s) => {
    const p = s.split(/(?<!\|)\|(?!\|)/).map((q) => q.trim()); if (p.length !== 3) throw new Error('A bark needs who | condition | text: ' + s); if (p[1]) compile(p[1]);
    let h = 5381; for (const ch of p[0] + p[2]) h = (Math.imul(h, 33) ^ ch.charCodeAt(0)) >>> 0;
    return { who: p[0], if: p[1] || undefined, text: p[2], id: h.toString(36) };
  });
}
