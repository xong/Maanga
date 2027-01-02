/** Kleine DOM-Hilfen. Texte laufen immer über textContent. */
type Child = Node | string | false | null | undefined;
type Props = { class?: string; on?: () => void; disabled?: boolean; label?: string; attrs?: Record<string, string>; style?: string };
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, p: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (p.class) e.className = p.class; if (p.on) e.addEventListener('click', p.on); if (p.disabled) e.setAttribute('disabled', ''); if (p.label) { e.setAttribute('aria-label', p.label); e.title = p.label; } if (p.style) e.setAttribute('style', p.style);
  for (const [k, v] of Object.entries(p.attrs ?? {})) e.setAttribute(k, v);
  for (const k of kids) if (k) e.append(k);
  return e;
}
const I = {
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', back: 'M15 5l-7 7 7 7', undo: 'M4 9h10a5.500 5.500 0 0 1 0 11H8M4 9l4.500-4.500M4 9l4.500 4.500', again: 'M19 12a7 7 0 1 1-2-5l2 2M19 4v5h-5',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500.9 1.100 1 2.100h5c.1-1 .4-1.600 1-2.100A6 6 0 0 0 12 3', help: 'M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500v.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4.500 4.500',
  close: 'M6 6l12 12M18 6L6 18', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', flag: 'M6 21V4M6 5h11l-2.500 3.500L17 12H6', erase: 'M8 19l-4-4 9-10 6 6-7 8zM8 19h12', play: 'M7 4.500l12 7.500-12 7.500z', rot: 'M5 12a7 7 0 0 1 12-5l2 2M19 4v5h-5M19 14a7 7 0 0 1-12 4', swap: 'M7 4v13M7 17l-3-3M7 17l3-3M17 20V7M17 7l-3 3M17 7l3 3',
  pass: 'M5 5l8 7-8 7zM18 5v14', cards: 'M8 4h10v14H8zM5 7v14h10', plus: 'M12 5v14M5 12h14', check: 'M4 12.500l5 5L20 6.500', down: 'M12 4v15M6 13l6 6 6-6', left: 'M19 12H5M11 6l-6 6 6 6', right: 'M5 12h14M13 6l6 6-6 6', up: 'M12 20V5M6 11l6-6 6 6', two: 'M8 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M2.500 20a5.500 5.500 0 0 1 11 0M16 5a3 3 0 1 1 0 6M17 14.500a5 5 0 0 1 4.500 5.500', pause: 'M8 5v14M16 5v14', fire: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  heart: 'M12 20C5 15 3.500 11.500 3.500 9a4.300 4.300 0 0 1 8.500-1.500A4.300 4.300 0 0 1 20.500 9c0 2.500-1.500 6-8.500 11z', list: 'M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1', meteor: 'M9 11a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9M13 12l7-8M9 8l4-4M16 15l4-4', snow: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500', fast: 'M4 5l8 7-8 7zM12 5l8 7-8 7z', shovel: 'M14 10l6-6M17.500 3.500l3 3M12 8l4 4-5 6c-2 2-6 2-7 1s-1-5 1-7z', bolt: 'M13 3L5 13.500h6L10 21l8-10.500h-6z', bomb: 'M10 8a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M14.500 9.500L17 7M17 7c0-2 2-3 3.500-2', dice: 'M5 5h14v14H5zM9 9h.1M15 9h.1M9 15h.1M15 15h.1M12 12h.1',
};
export type IconName = keyof typeof I;
export function icon(n: IconName, fill = false): SVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', fill ? 'i f' : 'i'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', I[n]); s.append(p); return s;
}
