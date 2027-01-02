/** Wörterbuch: eine Zeichenkette je Wortlänge. */
import raw from '../data/words.json';
const sets = new Map<number, Set<string>>();
export function isWord(w: string): boolean { const n = w.length; if (!sets.has(n)) { const t = (raw as Record<string, string>)[n] ?? '', s = new Set<string>(); for (let i = 0; i < t.length; i += n) s.add(t.slice(i, i + n)); sets.set(n, s); } return sets.get(n)!.has(w); }
