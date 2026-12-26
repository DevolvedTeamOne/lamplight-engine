// Marks on the ground make up most of the save of a long game. Here a page of them becomes one short text, and a page that has not changed since the last save is not written again.
/** 92 letters that need no escape in JSON: # to ~ without the backslash, and a space for it */
const LETTER = Uint8Array.from({ length: 92 }, (_, i) => (i + 35 === 92 ? 32 : i + 35)), B = LETTER.length, VALUE = new Uint8Array(128), texts = new WeakMap<number[], string>(), read = new TextDecoder(); LETTER.forEach((c, i) => { VALUE[c] = i; });
/** call it when a page has changed */
export const touched = (page: number[]) => { texts.delete(page); };
let buf = new Uint8Array(1024);
/** every number as two letters; good for whole numbers from 0 to 8,463 */
export function packMarks(marks: Record<string, number[]>): Record<string, string> {
  const o: Record<string, string> = {}; for (const k in marks) { const p = marks[k]; let s = texts.get(p); if (s === undefined) { if (buf.length < p.length * 2) buf = new Uint8Array(p.length * 4); for (let i = 0; i < p.length; i++) { const n = Math.max(0, Math.min(B * B - 1, Math.round(p[i]) || 0)); buf[i * 2] = LETTER[(n / B) | 0]; buf[i * 2 + 1] = LETTER[n % B]; } s = read.decode(buf.subarray(0, p.length * 2)); texts.set(p, s); } o[k] = s; } return o;
}
/** also reads the lists of numbers that older saves have */
export function unpackMarks(saved: Record<string, string | number[]> = {}): Record<string, number[]> {
  const o: Record<string, number[]> = {}; for (const k in saved) { const s = saved[k]; if (typeof s !== 'string') { o[k] = s; continue; } const p: number[] = new Array(s.length >> 1); for (let i = 0; i < p.length; i++) p[i] = VALUE[s.charCodeAt(i * 2)] * B + VALUE[s.charCodeAt(i * 2 + 1)]; texts.set(p, s); o[k] = p; } return o;
}
