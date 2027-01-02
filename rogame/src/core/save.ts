/** Spielstand im localStorage. Alles bleibt auf dem Gerät. */
export interface GameSave { d: number; m: string; lv: number[]; best: Record<string, number>; wins: number; plays: number }
export interface Run { diff: number; mode: string; level: number; seed: number; score: number; hints: number; rs: number; time: number; state: unknown; hist: string[] }
export interface Save {
  v: 1; fav: string[]; recent: string[]; g: Record<string, GameSave>; daily: Record<string, string[]>;
  opt: { sound: boolean; vibrate: boolean; theme: 'auto' | 'light' | 'dark'; calm: boolean };
}
const KEY = 'rogame', RUN = 'rogame.run.';
const fresh = (): Save => ({ v: 1, fav: [], recent: [], g: {}, daily: {}, opt: { sound: true, vibrate: true, theme: 'auto', calm: false } });
function parse(t: string | null): Save | null {
  try { const d = JSON.parse(t ?? 'null'); if (d?.v !== 1 || typeof d.g !== 'object') return null; const f = fresh(); return { ...f, ...d, opt: { ...f.opt, ...d.opt } }; } catch { return null; }
}
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
export let save: Save = parse(read(KEY)) ?? fresh();
export function persist(): void { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* privater Modus */ } }
export function gs(id: string): GameSave { return save.g[id] ??= { d: 1, m: '', lv: [1, 1, 1, 1], best: {}, wins: 0, plays: 0 }; }
export function loadRun(id: string): Run | null { try { return JSON.parse(read(RUN + id) ?? 'null'); } catch { return null; } }
export function saveRun(id: string, r: Run | null): void { try { if (r) localStorage.setItem(RUN + id, JSON.stringify(r)); else localStorage.removeItem(RUN + id); } catch { /* voll oder gesperrt */ } }
export const exportSave = () => btoa(unescape(encodeURIComponent(JSON.stringify(save))));
export function importSave(t: string): boolean {
  try { const s = parse(decodeURIComponent(escape(atob(t.trim())))); if (!s) return false; clearRuns(); save = s; persist(); return true; } catch { return false; }
}
function clearRuns(): void { try { for (const k of Object.keys(localStorage)) if (k.startsWith(RUN)) localStorage.removeItem(k); } catch { /* egal */ } }
export function wipe(): void { clearRuns(); save = fresh(); persist(); }
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
