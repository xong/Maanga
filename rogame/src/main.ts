import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import './style.css';
import { byId, CATS, Cat, GAMES, Meta, diffsOf, kindOf, loadGame } from './core/registry';
import { exportSave, gs, importSave, loadRun, persist, save, saveRun, today, wipe } from './core/save';
import { Host, Result, levelSeed } from './core/host';
import { Rng, hash } from './core/rng';
import { mute, sfx } from './core/audio';
import { setDark } from './core/draw';
import { el, icon } from './core/dom';

const app = document.getElementById('app')!, TEST = new URLSearchParams(location.search).has('test');
const dark = matchMedia('(prefers-color-scheme: dark)');
let host: Host | null = null, backs: (() => void)[] = [], filter: Cat | 'alle' | 'fav' = 'alle', scroll = 0, query = '', kruemel = false;

function theme(): void {
  const d = save.opt.theme === 'dark' || (save.opt.theme === 'auto' && dark.matches);
  document.documentElement.dataset.theme = d ? 'dark' : 'light'; setDark(d); document.querySelector('meta[name=theme-color]')?.setAttribute('content', d ? '#0f1c22' : '#eef3f4'); host?.redraw();
  (window as unknown as { RogameApp?: { theme(d: boolean): void } }).RogameApp?.theme(d);
}
dark.addEventListener('change', theme);

const art = (m: Meta) => { const d = el('div', { class: 'art', style: `background:${CATS[m.cat].color}` }); d.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${m.icon}</svg>`; return d; };
function toast(t: string): void { document.querySelector('.toast')?.remove(); const e = el('div', { class: 'toast', attrs: { role: 'status' } }, t); app.append(e); setTimeout(() => e.remove(), 2600); }
function sheet(kids: (Node | string | false)[], onBack?: () => void, cls = ''): () => void {
  const card = el('div', { class: 'sheet ' + cls, attrs: { role: 'dialog', 'aria-modal': 'true' } }, ...kids), veil = el('div', { class: 'veil' }, card);
  const close = () => { veil.remove(); backs = backs.filter(b => b !== back); }, back = () => { close(); onBack?.(); };
  veil.addEventListener('click', e => { if (e.target === veil && onBack !== undefined) back(); });
  backs.push(back); app.append(veil); return close;
}
const btn = (label: string, on: () => void, cls = '', ...k: Node[]) => el('button', { class: 'btn ' + cls, on: () => { sfx.tap(); on(); } }, ...k, label);

// ---------------------------------------------------------------- Übersicht
const DAILY = GAMES.filter(m => !['golf', 'tetro', 'sling'].includes(m.id));
function dailyPicks(): Meta[] { const r = new Rng(hash('tag' + today())); const a = r.shuffle([...DAILY]), out: Meta[] = []; for (const m of a) if (out.length < 3 && !out.some(o => o.cat === m.cat)) out.push(m); return out; }
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function tileOf(m: Meta): HTMLElement {
  const run = loadRun(m.id);
  return el('button', { class: 'gt', on: () => { sfx.tap(); intro(m); } }, art(m), el('span', {}, m.name), !!run && el('i', { class: 'dot', attrs: { title: 'Angefangen' } }));
}
declare const __KRUEMEL__: boolean; const KR = __KRUEMEL__;
function kruemelTile(): HTMLElement { const a = el('div', { class: 'art', style: 'background:#2c5fb3' }, el('img', { attrs: { src: './kruemelvolk/icon-192.png', alt: '' } })); return el('button', { class: 'gt', on: openKruemel }, a, el('span', {}, 'Krümelvolk')); }

function hub(): void {
  host?.close(); host = null; backs = []; kruemel = false; document.title = 'Rogame';
  const grid = el('div', { class: 'grid' }), head = el('h2', {}), list = el('section', {}, head, grid);
  const extra = el('div', {}), chips = el('div', { class: 'chips', attrs: { role: 'tablist' } });
  const input = el('input', { attrs: { type: 'search', placeholder: `${GAMES.length + (KR ? 1 : 0)} Spiele durchsuchen`, 'aria-label': 'Spiele suchen', enterkeyhint: 'search' } }); input.value = query;
  const fill = () => {
    const q = norm(query.trim());
    const hit = GAMES.filter(m => q ? norm(m.name + ' ' + (m.also ?? '') + ' ' + CATS[m.cat].name).includes(q) : filter === 'alle' || (filter === 'fav' ? save.fav.includes(m.id) : m.cat === filter));
    extra.style.display = q || filter !== 'alle' ? 'none' : ''; chips.style.display = q ? 'none' : '';
    const kr = KR && (q ? norm('Krümelvolk Ameisen Pixel Ants').includes(q) : filter === 'alle' || filter === 'tueftel');
    head.textContent = q ? 'Treffer' : filter === 'alle' ? 'Alle Spiele' : filter === 'fav' ? 'Favoriten' : CATS[filter].name; head.append(el('small', {}, String(hit.length + (kr ? 1 : 0))));
    if (!q && filter === 'alle') grid.replaceChildren(...(kr ? [kruemelTile()] : []), ...(Object.keys(CATS) as Cat[]).flatMap(c => hit.filter(m => m.cat === c).map(tileOf))); else grid.replaceChildren(...(kr ? [kruemelTile()] : []), ...hit.map(tileOf));
    if (!hit.length && !kr) grid.append(el('p', { class: 'empty' }, q ? 'Kein Spiel gefunden. Versuch es mit einem anderen Namen, auch englische klappen.' : 'Noch keine Favoriten. Öffne ein Spiel und tippe auf das Herz.'));
    chips.replaceChildren(...(['alle', 'fav', ...Object.keys(CATS)] as (Cat | 'alle' | 'fav')[]).map(c => el('button', { class: 'chip' + (c === filter ? ' on' : ''), style: c in CATS ? `--cc:${CATS[c as Cat].color}` : '', attrs: { role: 'tab', 'aria-selected': String(c === filter) }, on: () => { filter = c; sfx.tap(); fill(); } }, c === 'alle' ? 'Alle' : c === 'fav' ? 'Favoriten' : CATS[c].name)));
  };
  input.addEventListener('input', () => { query = input.value; fill(); });
  const rec = save.recent.map(id => byId.get(id)).filter((m): m is Meta => !!m).slice(0, 8);
  if (rec.length) extra.append(el('section', {}, el('h2', {}, 'Zuletzt gespielt'), el('div', { class: 'row' }, ...rec.map(tileOf))));
  const done = save.daily[today()] ?? [], picks = dailyPicks();
  extra.append(el('section', { class: 'today' }, el('h2', {}, 'Heute für dich', el('small', {}, `${picks.filter(m => done.includes(m.id)).length} von 3 gespielt`)), el('div', { class: 'three' }, ...picks.map(m => el('button', { class: 'day' + (done.includes(m.id) ? ' done' : ''), on: () => { sfx.tap(); intro(m); } }, art(m), el('b', {}, m.name), done.includes(m.id) ? el('span', { class: 'ok' }, icon('check'), 'Gespielt') : el('span', {}, CATS[m.cat].name))))));
  const page = el('main', { class: 'page' }, el('div', { class: 'hero' }, el('h1', {}, 'Rogame'), el('button', { class: 'ib', label: 'Einstellungen', on: settings }, icon('gear'))), el('label', { class: 'find' }, icon('search'), input), chips, extra, list);
  app.replaceChildren(page); fill(); page.scrollTop = scroll; page.addEventListener('scroll', () => { scroll = page.scrollTop; }, { passive: true });
}

// ---------------------------------------------------------------- Startkarte
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function record(m: Meta, d: number): string {
  const s = gs(m.id), D = diffsOf(m);
  if (kindOf(m, d) === 'level') return s.best[`t${d}`] ? `Bestzeit ${fmt(s.best[`t${d}`])}` : D.length ? 'Noch nicht gelöst' : `${s.wins} gelöst`;
  if (kindOf(m, d) === 'score') return s.best[`s${d}`] ? `Rekord ${s.best[`s${d}`].toLocaleString('de')}` : 'Noch kein Rekord';
  return s.best[`w${d}`] ? `${s.best[`w${d}`]} Siege` : 'Noch kein Sieg';
}
function intro(m: Meta): void {
  const s = gs(m.id), D = diffsOf(m), run = loadRun(m.id); let d = Math.min(s.d, Math.max(0, D.length - 1)), mode = m.two && s.m === '2p' ? '2p' : '';
  const body = el('div', { class: 'pick' }), go = el('div', { class: 'acts' });
  const draw = () => {
    body.replaceChildren(
      ...(m.two ? [el('div', { class: 'seg' }, ...([['', 'Gegen Computer'], ['2p', 'Zu zweit']] as const).map(([k, n]) => el('button', { class: k === mode ? 'on' : '', attrs: { 'aria-pressed': String(k === mode) }, on: () => { mode = k; sfx.tap(); draw(); } }, n)))] : []),
      ...(D.length && mode !== '2p' ? [el('div', { class: 'seg n' + D.length }, ...D.map((n, i) => el('button', { class: i === d ? 'on' : '', attrs: { 'aria-pressed': String(i === d) }, on: () => { d = i; sfx.tap(); draw(); } }, n)))] : []),
      el('p', { class: 'rec' }, mode === '2p' ? 'Ihr spielt abwechselnd an einem Gerät.' : record(m, d)));
    go.replaceChildren(
      ...(run ? [btn('Weiterspielen', () => { close(); void open(m, run.diff, run.mode, run.level, true); }, 'main wide', icon('play', true))] : []),
      btn(kindOf(m, d) === 'level' ? (run ? `Neu: Level ${s.lv[d]}` : `Level ${s.lv[d]} spielen`) : run ? 'Neues Spiel' : 'Spielen', () => { close(); void open(m, d, mode, s.lv[d] ?? 1); }, run ? 'wide' : 'main wide'));
  };
  const fav = el('button', { class: 'ib' + (save.fav.includes(m.id) ? ' on' : ''), label: 'Favorit', on: () => { const on = !save.fav.includes(m.id); save.fav = on ? [...save.fav, m.id] : save.fav.filter(x => x !== m.id); persist(); fav.classList.toggle('on', on); sfx.tap(); } }, icon('heart', true));
  const close = sheet([el('div', { class: 'ih' }, art(m), el('div', {}, el('h2', {}, m.name), el('p', {}, m.goal)), fav), body, go, el('details', { attrs: s.plays ? {} : { open: '' } }, el('summary', {}, 'So geht es'), ruleList(m))], () => { if (!host) hub(); }, 'intro');
  draw();
}
const ruleList = (m: Meta) => el('ul', { class: 'rules' }, ...m.rules.map(t => el('li', {}, t)));

// ---------------------------------------------------------------- Spiel
async function open(m: Meta, diff: number, mode: string, level: number, resume = false, seed?: number): Promise<Host | null> {
  const s = gs(m.id), D = diffsOf(m), run = resume ? loadRun(m.id) : null, kd = kindOf(m, diff); if (!resume && !TEST) saveRun(m.id, null);
  s.d = diff; s.m = mode; save.recent = [m.id, ...save.recent.filter(x => x !== m.id)].slice(0, 12); persist();
  host?.close(); host = null; backs = []; kruemel = false; document.title = `${m.name} · Rogame`;
  const score = el('div', { class: 'score' }), best = gs(m.id).best[`s${diff}`] ?? 0;
  const sub = mode === '2p' ? 'Zu zweit' : [kd === 'level' ? `Level ${level}` : '', D[diff] ?? ''].filter(Boolean).join(' · ');
  const restart = () => { const again = () => void open(m, diff, mode, level, false, host?.seed); if (host && !host.ended && (host.score > 0 || host.begun)) ask('Von vorn beginnen?', 'Der Stand dieser Runde geht verloren.', 'Von vorn', again); else again(); };
  const box = el('div', { class: 'playbox' });
  app.replaceChildren(el('header', { class: 'bar' }, el('button', { class: 'ib', label: 'Zur Übersicht', on: () => { sfx.tap(); leave(); } }, icon('back')), el('div', { class: 'ttl' }, el('b', {}, m.name), el('span', {}, sub)), score, el('button', { class: 'ib', label: 'Regeln', on: () => rules(m) }, icon('help')), el('button', { class: 'ib', label: 'Von vorn', on: restart }, icon('again'))), box);
  let f; try { f = await loadGame(m.id); } catch (e) { console.error(e); toast('Das Spiel ließ sich nicht laden.'); hub(); return null; }
  if (!box.isConnected) return null;
  const load = el('div', { class: 'load' }, 'Wird vorbereitet …'); if (!TEST) { box.append(load); await new Promise(r => setTimeout(r, 30)); load.remove(); if (!box.isConnected) return null; }
  const h = new Host(m, diff, mode, level, run?.seed ?? seed ?? (kd === 'level' ? levelSeed(m.id, diff, level) : (Math.random() * 2 ** 31) | 0), box, TEST); host = h;
  h.onScore = () => { if (kd === 'score') score.replaceChildren(el('b', {}, h.score.toLocaleString('de')), el('span', {}, best ? `Rekord ${best.toLocaleString('de')}` : 'Punkte')); };
  h.onEnd = r => setTimeout(() => { if (host === h) result(m, h, r); }, TEST ? 0 : h.calm ? 300 : 1000);
  h.begin(f, run); return h;
}
function leave(): void { hub(); }
function rules(m: Meta): void { sfx.tap(); host?.meta && hostPause(true); const close = sheet([el('h2', {}, m.name), el('p', {}, m.goal), ruleList(m), btn('Verstanden', () => { close(); hostPause(false); }, 'main wide')], () => hostPause(false)); }
function hostPause(p: boolean): void { if (host) host.paused = p; }
function ask(t: string, d: string, yes: string, then: () => void): void { hostPause(true); const close = sheet([el('h2', {}, t), el('p', {}, d), btn(yes, () => { close(); then(); }, 'main wide'), btn('Abbrechen', () => { close(); hostPause(false); }, 'wide')], () => hostPause(false)); }
function result(m: Meta, h: Host, r: Result): void {
  const again = (lv = h.level, same = false) => { close(); void open(m, h.diff, h.mode, lv, false, same ? h.seed : undefined); };
  const s = gs(m.id), D = diffsOf(m), kd = kindOf(m, h.diff);
  const close = sheet([el('div', { class: 'res ' + r.kind }, el('h2', {}, r.title),
    kd === 'score' && el('div', { class: 'big' }, h.score.toLocaleString('de')), kd === 'score' && !r.best && el('p', { class: 'rec' }, record(m, h.diff)), !!r.text && el('p', {}, r.text)),
    el('div', { class: 'acts' },
      r.kind === 'level' ? btn(m.id === 'golf' && h.level >= 18 ? 'Neue Runde ab Bahn 1' : `Weiter zu Level ${h.level + 1}`, () => again(m.id === 'golf' && h.level >= 18 ? 1 : h.level + 1), 'main wide', icon('play', true)) : btn(kd === 'level' ? 'Noch einmal versuchen' : 'Noch einmal', () => again(h.level, kd === 'level'), 'main wide', icon('again')),
      r.kind === 'level' && h.diff < D.length - 1 && h.diff + 1 !== m.endless && s.wins % 3 === 0 && btn(`Schwerer: ${D[h.diff + 1]}`, () => { close(); void open(m, h.diff + 1, h.mode, s.lv[h.diff + 1]); }, 'wide'),
      btn('Spielfeld ansehen', () => { close(); }, 'quiet wide'), btn('Zur Übersicht', () => { close(); hub(); }, 'wide'))], () => hub());
}

// ---------------------------------------------------------------- Krümelvolk läuft als eigenständiges Spiel in einem Rahmen
function openKruemel(): void {
  sfx.tap(); host?.close(); host = null; backs = []; kruemel = true;
  app.replaceChildren(el('header', { class: 'bar kv' }, el('button', { class: 'ib', label: 'Zur Übersicht', on: hub }, icon('back')), el('div', { class: 'ttl' }, el('b', {}, 'Alle Spiele'))), el('iframe', { class: 'frame', attrs: { src: './kruemelvolk/index.html', title: 'Krümelvolk', allow: 'autoplay; vibrate; clipboard-write' } }), el('p', { class: 'turn' }, 'Krümelvolk braucht Platz in der Höhe. Dreh dein Handy bitte hochkant.'));
}

// ---------------------------------------------------------------- Einstellungen
function settings(): void {
  sfx.tap(); const sw = (k: 'sound' | 'vibrate' | 'calm', n: string, d: string) => { const b: HTMLButtonElement = el('button', { class: 'sw', label: n, attrs: { role: 'switch', 'aria-checked': String(save.opt[k]) }, on: () => { save.opt[k] = !save.opt[k]; b.setAttribute('aria-checked', String(save.opt[k])); persist(); sfx.tap(); } }); return el('div', { class: 'opt' }, el('div', {}, el('b', {}, n), el('span', {}, d)), b); };
  const seg = el('div', { class: 'seg n3' }); const drawSeg = () => seg.replaceChildren(...([['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']] as const).map(([k, n]) => el('button', { class: save.opt.theme === k ? 'on' : '', attrs: { 'aria-pressed': String(save.opt.theme === k) }, on: () => { save.opt.theme = k; persist(); theme(); drawSeg(); sfx.tap(); } }, n))); drawSeg();
  const total = Object.values(save.g).reduce((a, x) => a + x.plays, 0), tried = GAMES.filter(m => save.g[m.id]?.plays).length;
  const close = sheet([el('h2', {}, 'Einstellungen'), sw('sound', 'Geräusche', 'Tippen, Treffer, Siegklang'), sw('vibrate', 'Vibration', 'Falls dein Gerät das kann'), sw('calm', 'Ruhige Darstellung', 'Kürzere Bewegungen, weniger Effekte'), el('b', {}, 'Farbschema'), seg,
    el('p', { class: 'rec' }, `${total} Runden gespielt, ${tried} von ${GAMES.length} Spielen ausprobiert.`), btn('Spielstand sichern oder laden', () => { close(); backup(); }, 'wide'), btn('Quellen und Lizenzen', () => { close(); credits(); }, 'quiet'), btn('Fertig', () => { close(); hub(); }, 'main wide')], () => hub());
}
function credits(): void {
  const close = sheet([el('h2', {}, 'Quellen und Lizenzen'), el('p', {}, 'Alle Spiele, Bilder und Geräusche sind für Rogame entstanden. Fremd sind nur diese Teile:'),
    el('ul', { class: 'rules' }, el('li', {}, 'Wortliste: all-the-german-words (MIT), zusammengestellt aus dem deutschen Wiktionary (CC BY-SA).'), el('li', {}, 'Schriften: Bricolage Grotesque und Atkinson Hyperlegible Next (SIL Open Font License 1.1).')),
    el('p', { class: 'rec' }, 'Der volle Wortlaut liegt der App als Datei lizenzen.txt bei.'), btn('Fertig', () => close(), 'main wide')]);
}
function backup(): void {
  const a = el('textarea', { attrs: { 'aria-label': 'Spielstand als Text', spellcheck: 'false', rows: '5' } }); a.value = exportSave();
  const close = sheet([el('h2', {}, 'Spielstand sichern'), el('p', {}, 'Kopiere den Text und füge ihn auf einem anderen Gerät ein. Krümelvolk hat einen eigenen Spielstand.'), a,
    btn('Kopieren', () => { a.select(); navigator.clipboard?.writeText(a.value).then(() => toast('Kopiert.'), () => toast('Bitte den markierten Text von Hand kopieren.')); }, 'wide'),
    btn('Eingefügten Text laden', () => { const t = a.value; close(); ask('Spielstand ersetzen?', 'Dein jetziger Fortschritt auf diesem Gerät geht verloren.', 'Ersetzen', () => { const ok = importSave(t); theme(); hub(); toast(ok ? 'Spielstand geladen.' : 'Dieser Text ist kein gültiger Spielstand.'); }); }, 'wide'),
    btn('Alles löschen', () => { close(); ask('Alles löschen?', 'Alle Level, Rekorde und angefangenen Spiele werden gelöscht. Das lässt sich nicht rückgängig machen.', 'Löschen', () => { wipe(); theme(); hub(); }); }, 'wide'), btn('Fertig', () => { close(); hub(); }, 'main wide')], () => hub());
}

/** Zurück-Taste von Android. Liefert false, wenn die App beendet werden darf. */
const w = window as unknown as Record<string, unknown>;
w.onAndroidBack = () => {
  if (kruemel) { const f = document.querySelector('iframe')?.contentWindow as unknown as { onAndroidBack?: () => boolean } | null; if (!f?.onAndroidBack?.()) hub(); return true; }
  if (backs.length) { backs[backs.length - 1](); return true; }
  if (host) { leave(); return true; }
  if (query || filter !== 'alle') { query = ''; filter = 'alle'; hub(); return true; }
  return false;
};
addEventListener('keydown', e => { if (e.key === 'Escape') (w.onAndroidBack as () => boolean)(); });
if (TEST) { mute(true); w.__r = { GAMES, diffsOf, open: async (id: string, d = 1, lv = 1, mode = '', seed?: number) => { await open(byId.get(id)!, d, mode, lv, false, seed); return host; }, host: () => host, intro: (id: string) => intro(byId.get(id)!), hub }; }
theme(); hub();
if (import.meta.env.PROD && !TEST && 'serviceWorker' in navigator && !location.hostname.endsWith('.androidplatform.net')) void navigator.serviceWorker.register('./sw.js').catch(() => {});
