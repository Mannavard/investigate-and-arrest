/** The few lines every window of the game is built with: an element, safe text, a module's own CSS. */

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}
export const div = (cls = '', html = '') => el('div', cls, html);

const ENTITY: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ENTITY[c]);

/** A module's stylesheet, put in the page. */
export function addCss(css: string) {
  const st = document.createElement('style');
  st.textContent = css;
  document.head.append(st);
}

/** Writes the text only when it is another one: the same words written every frame still cost a layout. */
export function setText(e: HTMLElement, text: string) { if (e.textContent !== text) e.textContent = text; }
