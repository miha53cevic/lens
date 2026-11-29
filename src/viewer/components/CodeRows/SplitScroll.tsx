// Unwrapped side by side, as VS Code draws it: both halves stay in sight, each with its own sideways
// scrollbar, and the two scroll together. A half clips its lines' code and shifts it by the offset
// (--scroll-x on the .code, set by either bar), so the rows stay level and nothing re-renders.

import type { UIEvent } from 'react';

/** The two sideways scrollbars, under the code (sticky at the bottom of what's in sight). */
export function SplitScrollbars() {
  return (
    <div data-part='split-scroll'>
      {(['left', 'right'] as const).map((side) => (
        <div key={side} data-part='split-scroll-bar' data-side={side} onScroll={onBarScroll}>
          <div />
        </div>
      ))}
    </div>
  );
}

/** A bar scrolled: both halves follow, and so does the other bar (set to where it is, it fires no scroll back). */
function onBarScroll(event: UIEvent<HTMLDivElement>): void {
  const bar = event.currentTarget;
  const code = bar.closest<HTMLElement>('.code');
  if (!code) return;
  code.style.setProperty('--scroll-x', bar.scrollLeft + 'px');
  for (const other of code.querySelectorAll<HTMLElement>("[data-part='split-scroll-bar']"))
    if (other !== bar && other.scrollLeft !== bar.scrollLeft) other.scrollLeft = bar.scrollLeft;
}

/**
 * The .code's ref callback: a sideways wheel (or shift + wheel) over a half scrolls the bars.
 * Not React's onWheel: that one is passive and can't stop the page's own (back-swipe) gesture.
 */
export function wheelHalves(code: HTMLElement | null): (() => void) | void {
  if (!code) return;
  const onWheel = (event: WheelEvent) => {
    const sideways = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
    // a mostly-down trackpad stroke stays the pane's: only a sideways one moves a half
    if (sideways === 0 || (!event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX))) return;
    const half = event.target instanceof Element ? event.target.closest('.half') : null;
    const bar = half && code.querySelector<HTMLElement>("[data-part='split-scroll-bar']");
    if (!bar) return;
    event.preventDefault();
    bar.scrollLeft += sideways;
  };
  code.addEventListener('wheel', onWheel, { passive: false });
  return () => code.removeEventListener('wheel', onWheel);
}
