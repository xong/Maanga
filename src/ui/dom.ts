/** Kleine DOM-Hilfen. Texte laufen immer über textContent. */
type Child = Node | string | false | null | undefined;
type Props = { class?: string; on?: () => void; disabled?: boolean; label?: string; attrs?: Record<string, string> };
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, p: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (p.class) e.className = p.class;
  if (p.on) e.addEventListener('click', p.on);
  if (p.disabled) e.setAttribute('disabled', '');
  if (p.label) e.setAttribute('aria-label', p.label);
  for (const [k, v] of Object.entries(p.attrs ?? {})) e.setAttribute(k, v);
  for (const k of kids) if (k) e.append(k);
  return e;
}
const ICONS = {
  gear: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1',
  back: 'M15 5l-7 7 7 7', undo: 'M4 9h10a5.5 5.5 0 0 1 0 11H8M4 9l4.500-4.500M4 9l4.500 4.500', plus: 'M4 4h16v16H4zM12 8.500v7M8.500 12h7',
  grab: 'M12 3v9M8 8.500l4 4 4-4M5 14v6h14v-6', fly: 'M12 21V9M12 12C5 13 3 8 4 4c5 0 8 3 8 8c0-5 3-8 8-8c1 4-1 9-8 8',
  fast: 'M4 6l7 6-7 6zM13 6l7 6-7 6z', play: 'M7 4.500l12 7.500-12 7.500z', album: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  shop: 'M4 9l1.500-5h13L20 9M4 9h16v11H4zM9 20v-6h6v6', cup: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4.500M17 6h3c0 3-1 4-3 4.500M12 15v5M8 20h8',
  sun: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', again: 'M19 12a7 7 0 1 1-2-5l2 2M19 4v5h-5',
};
export type IconName = keyof typeof ICONS;
export function icon(n: IconName): SVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', ICONS[n]); s.append(p); return s;
}
export const sugar = (n: number | string) => el('span', { class: 'sugar' }, el('i', { class: 'cube' }), String(n));
