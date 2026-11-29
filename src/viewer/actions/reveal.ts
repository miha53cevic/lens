// A jump that knows the column (a search hit, a definition) brings it into sight sideways, as an
// editor reveals a match: unified, the code pane scrolls; side by side unwrapped, both halves do
// (their bars, SplitScroll.tsx). Wrapped lines are always in sight.

import { cssPx, pageZoom } from '../../ui/zoom.ts';
import { revealScroll } from '../model/reveal.ts';

/** `row`'s characters `[column, column + length)` (0-based, of the line's text) scrolled into sight sideways. */
export function revealColumn(row: HTMLElement, column: number, length: number): void {
  const code = row.closest<HTMLElement>('.code');
  const text = row.lastElementChild;
  if (!code || !text || code.classList.contains('wrap')) return;
  const match = textRect(text, column, column + Math.max(1, length));
  if (!match) return;
  // measured on screen (zoomed px); a scroll position is set in CSS px
  const zoom = pageZoom();
  const textBox = text.getBoundingClientRect();
  const start = match.left - textBox.left;
  const end = match.right - textBox.left;
  if (code.classList.contains('split')) {
    const bar = code.querySelector<HTMLElement>("[data-part='split-scroll-bar']");
    if (!bar) return;
    // the text is shifted left by the scroll: its unshifted left edge is where the half's view starts
    const scroll = bar.scrollLeft * zoom;
    const width = row.getBoundingClientRect().right - (textBox.left + scroll);
    const next = revealScroll(start, end, width, scroll);
    if (next === scroll) return;
    bar.scrollLeft = cssPx(next);
    // the halves follow the bar's scroll event (onBarScroll); a script's scroll fires it late, or not at all in tests
    bar.dispatchEvent(new Event('scroll', { bubbles: true }));
    return;
  }
  const pane = row.closest<HTMLElement>("[data-part='code-body']");
  if (!pane) return;
  const view = pane.getBoundingClientRect();
  const scroll = pane.scrollLeft * zoom;
  // where the line's text starts in the pane's scrolled content
  const textLeft = textBox.left - view.left + scroll;
  const next = revealScroll(textLeft + start, textLeft + end, view.width, scroll);
  if (next !== scroll) pane.scrollLeft = cssPx(next);
}

/** Where the characters `[from, to)` of `element`'s text are drawn, or null when it hasn't that many. */
function textRect(element: Element, from: number, to: number): DOMRect | null {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0;
  let started = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (!started && from <= offset + length) {
      range.setStart(node, from - offset);
      started = true;
    }
    if (started && to <= offset + length) {
      range.setEnd(node, to - offset);
      return typeof range.getBoundingClientRect === 'function' ? range.getBoundingClientRect() : null;
    }
    offset += length;
  }
  return null;
}
