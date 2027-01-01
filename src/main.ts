import '@fontsource/grandstander/latin-800.css';
import '@fontsource/atkinson-hyperlegible/latin-400.css';
import './style.css';
import { load, persist, replace, fresh, parse, Move } from './core/save';
import { BOOSTER, Booster, CAMPAIGN, CLOTHS, GOALS, MAX_HELP, MAX_UNDO, MAX_UP, claimable, current, reward, starCount, starsFor, today, upgradePrice } from './core/progress';
import { INTRO } from './core/generator';
import { encode } from './core/codec';
import { levelFor, pictureOf } from './core/levels';
import { Level, Puzzle } from './core/puzzle';
import { COLORS } from './core/palette';
import { pageName } from './data/motifs';
import { BoardView } from './view/board';
import { SKINS, drawAnt } from './view/ant';
import { setAudio, sfx } from './ui/audio';
import { IconName, el, icon, sugar } from './ui/dom';

let save = load();
const app = document.getElementById('app')!;
const DIFF = ['Leicht', 'Mittel', 'Schwer', 'Sehr schwer'];
type Tab = 'home' | 'album' | 'shop' | 'goals';
let tab: Tab = 'home';
let game: Game | null = null;

const applyOptions = () => { app.dataset.cloth = save.cloth; setAudio(save.opt.sound, save.opt.music); };
const buzz = (p: number | number[]) => { if (save.opt.vibrate) navigator.vibrate?.(p); };
const starRow = (n: number) => el('div', { class: 'stars', attrs: { role: 'img', 'aria-label': `${n} von 3 Sternen` } }, '★'.repeat(n), n < 3 && el('i', {}, '★'.repeat(3 - n)));

function toast(text: string): void {
  document.querySelector('.toast')?.remove();
  const t = el('div', { class: 'toast', attrs: { role: 'status' } }, text);
  app.append(t); setTimeout(() => t.remove(), 2600);
}
/** Dialog; onBack legt fest, was die Zurück-Taste tut. */
let backs: (() => void)[] = [];
function dialog(kids: (Node | string | false)[], onBack?: () => void): () => void {
  const veil = el('div', { class: 'veil', attrs: { role: 'dialog', 'aria-modal': 'true' } }, el('div', { class: 'dlg' }, ...kids));
  const close = () => { veil.remove(); backs = backs.filter(b => b !== back); };
  const back = () => { close(); onBack?.(); };
  backs.push(back); app.append(veil);
  return close;
}
function picture(l: Level, cls = ''): HTMLCanvasElement {
  const c = el('canvas', { class: cls, attrs: { role: 'img', 'aria-label': l.name } }); c.width = l.w; c.height = l.h;
  const g = c.getContext('2d')!;
  l.cells.forEach((v, i) => { if (v >= 0) { g.fillStyle = COLORS[l.palette[v]].hex; g.fillRect(i % l.w, Math.floor(i / l.w), 1, 1); } });
  return c;
}

// ---------------------------------------------------------------- Hauptseiten
function show(t: Tab): void {
  game?.close(); game = null; tab = t; backs = [];
  const page = el('main', { class: 'page' });
  const tabs: [Tab, string, IconName][] = [['home', 'Spielen', 'play'], ['album', 'Album', 'album'], ['shop', 'Vorrat', 'shop'], ['goals', 'Erfolge', 'cup']];
  app.replaceChildren(
    el('header', { class: 'top' }, el('div', { class: 'pill', label: `${save.sugar} Zucker` }, sugar(save.sugar)), el('div', { class: 'pill num' }, `★ ${starCount(save)}`), el('div', { class: 'sp' }),
      el('button', { class: 'ib', label: 'Einstellungen', on: settings }, icon('gear'))),
    page,
    el('nav', { class: 'tabs' }, ...tabs.map(([id, name, ic]) => el('button', { class: id === t ? 'on' : '', on: () => { sfx.tap(); show(id); }, attrs: id === t ? { 'aria-current': 'page' } : {} }, icon(ic), name, id === 'goals' && claimable(save).length > 0 && el('i', { class: 'dot' })))));
  ({ home, album, shop, goals })[t](page);
}

function home(page: HTMLElement): void {
  const no = current(save), l = levelFor(String(no)), day = today(), solved = save.daily[day];
  page.append(el('div', { class: 'home' },
    el('h1', {}, 'Krümelvolk'),
    el('div', { class: 'plate' }, picture(l)),
    el('div', { class: `tag d${l.diff}` }, `${l.name} · ${DIFF[l.diff]}`),
    el('button', { class: 'btn go', on: () => start(String(no)) }, `Level ${no}`),
    el('button', { class: 'btn', on: () => start(day) }, icon('sun'), solved ? `Tagesbild ${'★'.repeat(solved)}` : 'Tagesbild spielen'),
  ));
}

function album(page: HTMLElement): void {
  const col = el('div', { class: 'col' }), now = current(save); let anchor: HTMLElement | null = null;
  for (let ch = 0; ch < CAMPAIGN / 10; ch++) {
    const from = ch * 10 + 1;
    const done = Array.from({ length: 10 }, (_, i) => save.stars[from + i]).filter(Boolean).length;
    const card = el('section', { class: 'card' }, el('h2', {}, pageName(ch), el('small', {}, `${done}/10`)));
    if (from > now) card.append(el('p', { attrs: { style: 'margin:0;color:var(--soft)' } }, `Öffnet sich ab Level ${from}.`));
    else card.append(el('div', { class: 'grid' }, ...Array.from({ length: 10 }, (_, i) => {
      const n = from + i, st = save.stars[n];
      if (st) return el('button', { class: 'lv', label: `Level ${n}, ${st} Sterne, noch einmal spielen`, on: () => start(String(n)) }, picture(pictureOf(n)), el('span', { class: 'st' }, '★'.repeat(st)));
      return el('button', { class: `lv ${n === now ? 'now' : 'lock'}`, disabled: n > now, on: () => start(String(n)) }, String(n));
    })));
    if (now >= from && now < from + 10) anchor = card;
    col.append(card);
    if (from > now + 10) break;
  }
  if (now > CAMPAIGN) col.append(el('section', { class: 'card' }, el('h2', {}, 'Endlose Wiese'), el('p', {}, `Du bist bei Level ${now}. Hier entstehen immer neue Bilder.`), el('button', { class: 'btn go wide', on: () => start(String(now)) }, 'Weiterspielen')));
  page.append(col); anchor?.scrollIntoView({ block: 'center' });
}

function spend(n: number): boolean {
  if (save.sugar < n) { toast(`Dir fehlen noch ${n - save.sugar} Zucker.`); sfx.no(); return false; }
  save.sugar -= n; persist(); sfx.key(); return true;
}
const row = (pic: Node, name: string, text: string, ...act: (Node | false)[]) => el('div', { class: 'row' }, el('div', { class: 'pic' }, pic), el('div', { class: 'tx' }, el('b', {}, name), el('span', {}, text)), ...act);
const buy = (price: number, then: () => void) => el('button', { class: 'btn small', label: `Kaufen für ${price} Zucker`, on: () => { if (spend(price)) { then(); persist(); applyOptions(); refresh(); } } }, sugar(price));
function refresh(): void { const y = document.querySelector('.page')?.scrollTop ?? 0; show(tab); document.querySelector('.page')!.scrollTop = y; }

function shop(page: HTMLElement): void {
  const card = (t: string, sub: string, ...k: Node[]) => el('section', { class: 'card' }, el('h2', {}, t, el('small', {}, sub)), ...k);
  const upg = (key: 'speed' | 'crew', name: string, text: string, ic: IconName) =>
    row(icon(ic), name, `${text} Stufe ${save[key]} von ${MAX_UP}.`, save[key] < MAX_UP && buy(upgradePrice(save[key]), () => { save[key]++; }));
  const own = (list: 'skins' | 'cloths', cur: 'skin' | 'cloth', id: string, price: number) => save[list].includes(id)
    ? el('button', { class: `btn small ${save[cur] === id ? 'ok' : ''}`, on: () => { save[cur] = id; persist(); applyOptions(); refresh(); } }, save[cur] === id ? 'Aktiv' : 'Nehmen')
    : buy(price, () => { save[list].push(id); save[cur] = id; });
  page.append(el('div', { class: 'col' },
    card('Hilfen', 'für knifflige Level', ...(Object.keys(BOOSTER) as Booster[]).map(b => row(icon(b === 'slot' ? 'plus' : b), `${BOOSTER[b].name} (${save.boosters[b]})`, BOOSTER[b].text, buy(BOOSTER[b].price, () => { save.boosters[b]++; })))),
    card('Ausbau', 'gilt für immer', upg('speed', 'Flinke Beine', 'Ameisen laufen schneller.', 'fast'), upg('crew', 'Breites Tor', 'Trupps rücken zügiger aus.', 'shop')),
    card('Ameisen', 'nur fürs Auge', ...SKINS.map(s => { const c = el('canvas'); c.width = c.height = 138; drawAnt(c.getContext('2d')!, 138, s, 0); return row(c, s.name, save.skin === s.id ? 'Läuft gerade für dich.' : save.skins.includes(s.id) ? 'Gehört dir.' : 'Neues Aussehen.', own('skins', 'skin', s.id, s.price)); })),
    card('Unterlagen', 'nur fürs Auge', ...CLOTHS.map(c => row(el('div', { class: `sw-${c.id}`, attrs: { style: 'width:100%;height:100%;--c2:#6e9ce2;--c3:#2c5fb3' } }), c.name, save.cloths.includes(c.id) ? 'Gehört dir.' : 'Neuer Hintergrund.', own('cloths', 'cloth', c.id, c.price)))),
  ));
}

function goals(page: HTMLElement): void {
  page.append(el('div', { class: 'col' }, el('section', { class: 'card' }, el('h2', {}, 'Erfolge', el('small', {}, `${save.claimed.length}/${GOALS.length}`)), ...GOALS.map(g => {
    const v = Math.min(g.goal, g.value(save)), got = save.claimed.includes(g.id);
    const tx = el('div', { class: 'tx' }, el('b', {}, g.name), el('span', {}, g.text), el('div', { class: 'bar' }, el('i', { attrs: { style: `width:${v / g.goal * 100}%` } })));
    return el('div', { class: 'row' }, tx, got ? el('span', { class: 'num', attrs: { style: 'color:var(--green)' } }, 'Erledigt') : v >= g.goal
      ? el('button', { class: 'btn small ok', on: () => { save.claimed.push(g.id); save.sugar += g.prize; persist(); sfx.key(); refresh(); } }, 'Holen ', sugar(g.prize)) : sugar(g.prize));
  }))));
}

function settings(): void {
  const opts: [keyof typeof save.opt, string, string][] = [
    ['sound', 'Geräusche', 'Knabbern, Tippen, Siegklang'], ['music', 'Musik', 'Leise Klänge im Hintergrund'], ['vibrate', 'Vibration', 'Falls dein Gerät das kann'],
    ['symbols', 'Farbzeichen', 'Zeichen auf jeder Farbe, hilft bei Farbschwäche'], ['calm', 'Ruhige Darstellung', 'Weniger Bewegung und Konfetti']];
  const close = dialog([el('h2', {}, 'Einstellungen'),
    el('div', { class: 'wide', attrs: { style: 'text-align:left' } }, ...opts.map(([k, n, t]) => {
      const sw: HTMLButtonElement = el('button', { class: 'sw', label: n, attrs: { role: 'switch', 'aria-checked': String(save.opt[k]) }, on: () => { save.opt[k] = !save.opt[k]; sw.setAttribute('aria-checked', String(save.opt[k])); persist(); applyOptions(); sfx.tap(); } });
      return el('div', { class: 'row' }, el('div', { class: 'tx' }, el('b', {}, n), el('span', {}, t)), sw);
    })),
    el('button', { class: 'btn small wide', on: () => { close(); rules(); } }, 'Spielregeln'),
    el('button', { class: 'btn small wide', on: () => { close(); backup(); } }, 'Spielstand sichern'),
    el('button', { class: 'btn ok wide', on: () => close() }, 'Fertig')]);
}
function rules(): void {
  const t = (b: string, s: string) => el('div', { class: 'row' }, el('div', { class: 'tx' }, el('b', {}, b), el('span', {}, s)));
  const close = dialog([el('h2', {}, 'Spielregeln'), el('div', { class: 'wide', attrs: { style: 'text-align:left' } },
    t('Ziel', 'Trage das ganze Bild ab. Es gibt keine Zeitgrenze.'),
    t('Trupps', 'Tippe auf den vordersten Trupp einer Spalte. Die Zahl zeigt, wie viele Steinchen seiner Farbe er holt.'),
    t('Erreichbar', 'Ameisen kommen nur an Steinchen, zu denen von außen ein freier Weg führt. Diese leuchten heller.'),
    t('Planen', 'Zieh die hinteren Reihen nach oben, um die ganze Warteschlange zu sehen.'),
    t('Nestplätze', 'Findet ein Trupp nichts mehr, wartet er auf seinem Platz. Sind alle Plätze belegt und nichts geht mehr, steckst du fest.'),
    ...Object.values(TIPS).map(x => t(x[0], x[1])),
    t('Sterne', 'Drei Sterne gibt es nur ohne Hilfe und ohne Zurück, zwei bei höchstens zwei Eingriffen. Neu starten kostet nichts.')),
    el('button', { class: 'btn ok wide', on: () => close() }, 'Verstanden')]);
}
function backup(): void {
  const area = el('textarea', { label: 'Spielstand als Text', attrs: { spellcheck: 'false' } }); area.value = btoa(JSON.stringify({ ...save, run: null }));
  const close = dialog([el('h2', {}, 'Spielstand sichern'), el('p', {}, 'Kopiere diesen Text auf ein anderes Gerät oder füge dort einen gesicherten Text ein.'), area,
    el('button', { class: 'btn small wide', on: () => { area.select(); navigator.clipboard?.writeText(area.value).then(() => toast('Kopiert.'), () => toast('Bitte den markierten Text von Hand kopieren.')); } }, 'Kopieren'),
    el('button', { class: 'btn small wide', on: () => {
      let s = null; try { s = parse(atob(area.value.trim())); } catch { /* ungültig */ }
      if (!s) { toast('Dieser Text ist kein gültiger Spielstand.'); return; }
      const next = s; close(); confirm2('Spielstand ersetzen?', 'Dein jetziger Fortschritt auf diesem Gerät geht verloren.', 'Ersetzen', () => { replace(next); save = load(); applyOptions(); show('home'); });
    } }, 'Eingefügten Text laden'),
    el('button', { class: 'btn small wide', on: () => { close(); confirm2('Alles löschen?', 'Sterne, Zucker und Käufe werden gelöscht. Das lässt sich nicht rückgängig machen.', 'Löschen', () => { replace(fresh()); save = load(); applyOptions(); show('home'); }); } }, 'Von vorn beginnen'),
    el('button', { class: 'btn ok wide', on: () => close() }, 'Fertig')]);
}
function confirm2(title: string, text: string, yes: string, then: () => void): void {
  const close = dialog([el('h2', {}, title), el('p', {}, text), el('button', { class: 'btn go wide', on: () => { close(); then(); } }, yes), el('button', { class: 'btn wide', on: () => close() }, 'Abbrechen')]);
}

// ---------------------------------------------------------------- Spiel
const TIPS: Record<string, [string, string]> = {
  hidden: ['Verdeckte Trupps', 'Trupps mit Fragezeichen zeigen ihre Farbe erst, wenn sie ganz vorn stehen.'],
  ice: ['Eis', 'Vereiste Steinchen brauchen zwei Bisse. Die Zahl auf dem Trupp rechnet das schon ein.'],
  frozen: ['Eingefrorene Trupps', 'Die Zahl zeigt, wie viele Trupps du noch losschicken musst, bis dieser auftaut.'],
  link: ['Seilschaften', 'Zwei Trupps am Seil starten gemeinsam. Beide müssen vorn stehen und brauchen zwei freie Plätze.'],
  lock: ['Schloss und Schlüssel', 'Im Bild steckt ein Schlüssel. Sobald ihn eine Ameise holt, öffnet sich das Schloss.'],
};
function start(id: string): void {
  sfx.tap();
  open(id);
}
function open(id: string): void { game?.close(); backs = []; document.querySelector('.toast')?.remove(); game = new Game(id); }

/** Prüfsumme über Bild und Trupps. */
function signature(l: Level): number { let h = 7; for (const ch of encode(l)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0; return h; }

class Game {
  private p: Puzzle; private view: BoardView; private level: Level; private sig: number;
  private moves: Move[] = []; private undos = 0; private helps = 0; private ended = false;
  private bar = el('i'); private tools = el('div', { class: 'tools' }); private stage = el('div', { class: 'play' });
  private queued = -1; private timer: number;
  constructor(readonly id: string) {
    this.level = levelFor(id); this.sig = signature(this.level); this.p = new Puzzle(this.level);
    const cv = el('canvas', { attrs: { 'aria-label': 'Spielfeld' } });
    const run = save.run;
    // Hat sich das Level durch ein Update geändert, passen die alten Züge nicht mehr.
    if (run && run.id === id && run.sig === this.sig) this.restore(run.moves, run.undos, run.helps);
    this.stage.append(cv);
    const fast = el('button', { class: `ib ${save.opt.fast ? 'on' : ''}`, label: 'Doppeltes Tempo', on: () => { save.opt.fast = this.view.fast = !save.opt.fast; fast.classList.toggle('on', save.opt.fast); persist(); } }, icon('fast'));
    app.replaceChildren(el('header', { class: 'top play-top' }, el('button', { class: 'ib', label: 'Zurück', on: () => show('home') }, icon('back')),
      el('div', { class: 'title' }, el('h2', {}, id.includes('-') ? 'Tagesbild' : `Level ${id}`, ' ', el('span', { class: `tag d${this.level.diff}` }, DIFF[this.level.diff])), el('div', { class: 'prog' }, this.bar)),
      fast, el('button', { class: 'ib', label: 'Neu starten', on: () => { if (this.moves.length) confirm2('Neu starten?', 'Das Bild wird wieder vollständig hingelegt.', 'Neu starten', () => this.again()); } }, icon('again'))),
      this.stage, this.tools);
    this.view = new BoardView(cv, this.p, { skin: SKINS.find(s => s.id === save.skin) ?? SKINS[0], symbols: save.opt.symbols, calm: save.opt.calm, speed: save.speed, crew: save.crew });
    this.view.fast = save.opt.fast;
    this.view.coach = +id <= 2;
    this.view.onTap = c => this.tap(c); this.view.onPick = i => this.grab(i); this.view.onSlot = i => this.fly(i);
    this.view.onBite = (c, key) => { sfx.bite(c); if (key) { sfx.key(); toast('Schlüssel gefunden!'); } };
    this.view.onIdle = () => this.settle();
    this.timer = window.setInterval(() => { this.bar.style.width = this.view.removed * 100 + '%'; if (this.queued >= 0 && this.view.visualFree()) { const q = this.queued; this.queued = -1; this.tap(q); } }, 120);
    this.renderTools(); this.intro();
    if (!this.p.won && this.p.stuck) this.settle();
  }
  close(): void { this.view.destroy(); clearInterval(this.timer); }
  private again(): void { save.run = null; persist(); open(this.id); }

  /** Angefangenes Level nach einem Neustart der App wiederherstellen. */
  private restore(moves: Move[], undos: number, helps: number): void {
    for (const m of moves) {
      if (m[0] === 's') this.p.send(m[1]); else if (m[0] === 'g') this.p.grab(m[1]); else if (m[0] === 'f') this.p.fly(m[1]);
      else if (m[0] === '+') this.p.addSlot(); else this.p.undo();
    }
    if (this.p.won) { this.p = new Puzzle(this.level); return; }
    this.moves = [...moves]; this.undos = undos; this.helps = helps;
  }
  private log(m: Move): void { this.moves.push(m); save.run = { id: this.id, sig: this.sig, moves: this.moves, undos: this.undos, helps: this.helps }; persist(); }

  private intro(): void {
    const n = +this.id;
    if (n === 1) { this.hint('Tippe auf einen Trupp. Er holt Steinchen seiner Farbe.'); return; }
    if (n === 2) { this.hint('Ameisen kommen nur an Steinchen, die außen frei liegen.'); return; }
    if (n === 4) { this.hint('Denk voraus: Zieh die hinteren Reihen hoch, um alle Trupps zu sehen.'); return; }
    if (n === 3) { this.hint('Halte Nestplätze frei. Wer nichts findet, wartet dort.'); return; }
    const has: Record<string, boolean> = { hidden: this.level.cols.flat().some(s => s.hidden), ice: this.level.ice.length > 0, frozen: this.level.cols.flat().some(s => s.frozen), link: this.level.cols.flat().some(s => s.link !== undefined), lock: this.level.key >= 0 };
    const k = (Object.keys(INTRO) as (keyof typeof INTRO)[]).find(x => has[x] && !save.seen.includes(x));
    if (!k) return;
    save.seen.push(k); persist();
    const close = dialog([el('h2', {}, TIPS[k][0]), el('p', {}, TIPS[k][1]), el('button', { class: 'btn ok wide', on: () => { close(); this.intro(); } }, 'Verstanden')]);
  }
  private hint(text: string | null): void { this.stage.querySelector('.hint')?.remove(); if (text) this.stage.append(el('div', { class: 'hint', attrs: { role: 'status' } }, text)); }

  private act(fn: () => ReturnType<Puzzle['send']>, m: Move): void {
    const before = new Set(this.p.taken), bites = fn();
    const added = this.level.cols.flat().filter(s => this.p.taken.has(s.id) && !before.has(s.id));
    this.view.play(bites, added); this.log(m); this.renderTools();
    sfx.send(); buzz(12);
  }
  private tap(col: number): void {
    if (this.ended) return;
    if (this.view.mode !== 'play') { this.setMode('play'); return; }
    const why = this.p.blocked(col);
    if (why) {
      this.view.shake(col); sfx.no();
      const msg = { empty: '', frozen: 'Dieser Trupp ist noch eingefroren.', locked: 'Erst muss der Schlüssel aus dem Bild geholt werden.', link: 'Der Partner am Seil steht noch nicht vorn.', full: 'Kein Nestplatz frei.' }[why];
      if (msg) toast(why === 'full' && this.p.front(col)?.link !== undefined && this.p.freeSlots() === 1 ? 'Das Paar braucht zwei freie Plätze.' : msg);
      return;
    }
    // Die Logik ist der Anzeige voraus: Zug vormerken, bis sichtbar Platz ist.
    const need = this.p.front(col)!.link !== undefined ? 2 : 1;
    if (this.view.visualFree() < need) { this.queued = col; return; }
    if (+this.id <= 3) this.hint(null);
    this.act(() => this.p.send(col), ['s', col]);
  }
  private use(b: Booster): boolean {
    if (save.boosters[b] < 1) return false;
    save.boosters[b]--; this.helps++; save.run && (save.run.helps = this.helps); return true;
  }
  private grab(id: number): void {
    if (this.view.visualFree() < 1 || !this.p.freeSlots()) { toast('Kein Nestplatz frei.'); this.setMode('play'); return; }
    if (this.use('grab')) this.act(() => this.p.grab(id), ['g', id]);
    this.setMode('play');
  }
  private fly(i: number): void {
    if (this.view.mode !== 'fly') return;
    const s = this.view.logicSlot(i);
    if (s < 0) { toast('Dieser Trupp ist schon unterwegs.'); return; }
    if (this.use('fly')) this.act(() => this.p.fly(s), ['f', s]);
    this.setMode('play');
  }
  private setMode(m: 'play' | 'grab' | 'fly'): void {
    this.view.mode = m; this.renderTools();
    this.hint(m === 'grab' ? 'Welcher Trupp soll sofort starten?' : m === 'fly' ? 'Welcher wartende Trupp soll fliegen?' : null);
  }
  private undo(): void {
    if (this.undos >= MAX_UNDO) { toast('Alle drei Rücknahmen sind verbraucht.'); return; }
    if (!this.p.undo()) return;
    this.undos++; this.queued = -1; this.view.sync(); this.log(['u']); sfx.tap(); this.renderTools();
  }
  private pressTool(b: Booster): void {
    if (this.ended) return;
    if (this.view.mode === b) { this.setMode('play'); return; }
    if (this.helps >= MAX_HELP) { toast('Mehr als zwei Hilfen pro Level gibt es nicht.'); this.settle(); return; }
    if (save.boosters[b] < 1) {
      const close = dialog([el('h2', {}, BOOSTER[b].name), el('p', {}, BOOSTER[b].text), el('p', {}, `Du hast ${save.sugar} Zucker.`),
        el('button', { class: 'btn ok wide', disabled: save.sugar < BOOSTER[b].price, on: () => { if (spend(BOOSTER[b].price)) { save.boosters[b]++; persist(); close(); this.renderTools(); this.pressTool(b); } } }, 'Kaufen ', sugar(BOOSTER[b].price)),
        el('button', { class: 'btn wide', on: () => { close(); this.settle(); } }, 'Zurück')], () => this.settle());
      return;
    }
    if (b === 'slot') {
      if (this.p.slots.length >= 7) { toast('Mehr Nestplätze passen nicht hin.'); return; }
      this.use('slot'); this.p.addSlot(); this.view.growSlots(); this.log(['+']); sfx.key(); this.renderTools(); return;
    }
    if (b === 'grab' && !this.p.freeSlots()) { toast('Dafür muss ein Nestplatz frei sein.'); return; }
    if (b === 'fly' && !this.p.slots.some(Boolean)) { toast('Gerade wartet kein Trupp im Nest.'); return; }
    this.setMode(b);
  }
  private renderTools(): void {
    const t = (n: string, ic: IconName, on: () => void, count?: number, active = false, disabled = false) =>
      el('button', { class: `tool ${active ? 'on' : ''}`, on, disabled }, icon(ic), n, count !== undefined && el('em', {}, count || disabled ? String(count) : '+'));
    this.tools.replaceChildren(
      t('Zurück', 'undo', () => this.undo(), MAX_UNDO - this.undos, false, !this.p.canUndo || this.undos >= MAX_UNDO),
      t('Platz', 'plus', () => this.pressTool('slot'), save.boosters.slot),
      t('Greifer', 'grab', () => this.pressTool('grab'), save.boosters.grab, this.view.mode === 'grab'),
      t('Fliegen', 'fly', () => this.pressTool('fly'), save.boosters.fly, this.view.mode === 'fly'));
  }
  /** Wird aufgerufen, sobald keine Ameise mehr etwas holt. */
  private settle(): void {
    if (this.ended || this.view.busy || document.querySelector('.veil')) return;
    if (this.p.won) { this.win(); return; }
    if (!this.p.stuck) return;
    sfx.lose(); buzz([30, 60, 30]);
    const canGrab = this.p.freeSlots() > 0, undo = this.undos < MAX_UNDO, help = this.helps < MAX_HELP;
    const close = dialog([el('h2', {}, 'Festgelaufen'), el('p', {}, canGrab ? 'Kein Trupp kann gerade starten.' : 'Alle Nestplätze sind belegt und kein Trupp kommt weiter.'),
      undo && el('button', { class: 'btn ok wide', on: () => { close(); this.undo(); } }, icon('undo'), `Einen Zug zurück (${MAX_UNDO - this.undos})`),
      help && el('button', { class: 'btn wide', on: () => { close(); this.pressTool('slot'); } }, icon('plus'), `Zusatzplatz (${save.boosters.slot})`),
      help && el('button', { class: 'btn wide', on: () => { close(); this.pressTool('fly'); } }, icon('fly'), `Flugameisen (${save.boosters.fly})`),
      el('button', { class: `btn wide ${undo ? '' : 'ok'}`, on: () => { close(); this.again(); } }, icon('again'), 'Neuer Versuch')], () => undo ? this.undo() : this.again());
  }
  private win(): void {
    this.ended = true;
    const daily = this.id.includes('-'), stars = starsFor(this.undos, this.helps);
    const old = daily ? save.daily[this.id] ?? 0 : save.stars[+this.id] ?? 0;
    const prize = reward(this.level.diff, stars, !old) + (daily && !old ? 20 : 0);
    save.sugar += prize;
    if (daily) save.daily[this.id] = Math.max(old, stars); else save.stars[+this.id] = Math.max(old, stars);
    save.stats.pixels += this.level.cells.filter(c => c >= 0).length; save.stats.squads += this.p.sent;
    if (stars === 3 && old < 3 && !daily) save.stats.perfect++;
    save.run = null; persist(); sfx.win(); buzz([20, 40, 20, 40, 60]); this.view.confetti();
    const next = current(save);
    setTimeout(() => {
      if (game !== this) return;
      const close = dialog([el('h2', {}, 'Bild geschafft!'), picture(this.level, 'big'), starRow(stars), el('p', {}, `${this.level.name} ${daily ? 'zählt zu deinen Tagesbildern' : 'liegt jetzt in deinem Album'}.`), el('div', { class: 'num', attrs: { style: 'font-size:22px' } }, sugar(`+${prize}`)),
        el('button', { class: 'btn go wide', on: () => { close(); start(String(next)); } }, `Weiter zu Level ${next}`),
        el('button', { class: 'btn wide', on: () => { close(); show('home'); } }, 'Übersicht')], () => show('home'));
    }, save.opt.calm ? 200 : 900);
  }
}

/** Zurück-Taste von Android. Liefert false, wenn die App beendet werden darf. */
(window as unknown as { onAndroidBack: () => boolean }).onAndroidBack = () => {
  if (backs.length) { backs[backs.length - 1](); return true; }
  if (game || tab !== 'home') { show('home'); return true; }
  return false;
};
applyOptions();
show('home');
// Bestehende Spielstände einmalig auf die schwereren Level hinweisen.
if (!save.seen.includes('schwer')) {
  save.seen.push('schwer'); persist();
  if (Object.keys(save.stars).length) {
    const close = dialog([el('h2', {}, 'Jetzt wird es knifflig'), el('p', {}, 'Alle Level sind neu und deutlich schwerer. Pro Level gibt es drei Rücknahmen und zwei Hilfen. Deine Sterne und dein Zucker bleiben, und im Album kannst du jedes Level neu angehen.'),
      el('button', { class: 'btn go wide', on: () => close() }, 'Los geht’s')]);
  }
}
// Der Service Worker macht die Browser-Version offline spielbar; in der Android-App unnötig.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !location.hostname.endsWith('.androidplatform.net')) void navigator.serviceWorker.register('./sw.js').catch(() => {});
