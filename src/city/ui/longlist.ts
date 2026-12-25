/**
 * A list of thousands of lines, made as it is scrolled: a page now, the next when its end comes into view.
 * `shown` is kept by whoever draws the list, so drawn again it is as long as it was and the scroll holds.
 */
const PAGE = 80;

export function longList(box: HTMLElement, count: number, line: (i: number) => HTMLElement, shown: { n: number }) {
  const end = document.createElement('div');
  end.style.height = '1px';
  let made = 0;
  const upTo = (n: number) => {
    const part = document.createDocumentFragment();
    for (; made < Math.min(n, count); made++) part.append(line(made));
    end.before(part);
    shown.n = made;
    if (made >= count) { seen.disconnect(); end.remove(); }
  };
  // Some way ahead of the scroll, so the next lines are there before the eye is.
  const seen = new IntersectionObserver((es) => {
    if (!end.isConnected) { seen.disconnect(); return; } // drawn over
    if (es.some((e) => e.isIntersecting)) { upTo(made + PAGE); if (end.isConnected) { seen.unobserve(end); seen.observe(end); } }
  }, { root: box, rootMargin: '600px' });
  box.append(end);
  upTo(Math.max(PAGE, shown.n));
  if (made < count) seen.observe(end);
}
