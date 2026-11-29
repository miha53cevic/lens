// Where a sideways scroll goes so a match on a long line is in sight (a jump to a search hit or
// a definition). No DOM: actions/reveal.ts measures, this decides; test/viewer.test.ts tests it.

/** How far into the view a match lands when the code has to move: a third of the way in, as an editor reveals. */
const LAND_AT = 1 / 3;
/** What's kept clear at each edge, in px: a match against the edge doesn't count as in sight. */
const MARGIN = 16;

/**
 * The sideways scroll that shows the stretch `[start, end)` (px into the scrolled content) in a view
 * `width` px wide now scrolled to `scroll`: the same scroll when it's already in sight, the start (0)
 * when it's in sight from there, else the stretch a third of the way in.
 */
export function revealScroll(start: number, end: number, width: number, scroll: number): number {
  if (start >= scroll + MARGIN && end <= scroll + width - MARGIN) return scroll;
  if (end <= width - MARGIN) return 0;
  return Math.max(0, start - width * LAND_AT);
}
