// Files mode's matching (⌘⇧P), as an editor's quick open: the query's characters in order, not
// necessarily side by side ("fcode" finds FileCode.tsx). No DOM; test/viewer.test.ts tests it.

export interface PathMatch {
  /** Higher is better: runs of characters, word starts, and the file's name over its folders */
  score: number;
  /** Where each of the query's characters matched, 0-based in the path */
  positions: number[];
}

/** Where a word starts: after a separator, or a capital after a small letter (camelCase). */
const SEPARATOR = /[/._\-\s]/;

/**
 * The best place `query`'s characters (any case, spaces ignored) are found in order in `path`, or
 * null when they aren't all there. Each place a match could start is tried, greedily after it, and
 * the match that ends as late as it can.
 */
export function fuzzyPath(query: string, path: string): PathMatch | null {
  const wanted = query.replace(/\s+/g, '').toLowerCase();
  if (wanted === '') return null;
  const lower = path.toLowerCase();
  const nameStart = path.lastIndexOf('/') + 1;
  let best: PathMatch | null = null;
  for (let first = lower.indexOf(wanted[0]); first !== -1; first = lower.indexOf(wanted[0], first + 1)) {
    const positions = [first];
    for (let index = 1; index < wanted.length; index++) {
      const at = lower.indexOf(wanted[index], positions[index - 1] + 1);
      if (at === -1) break;
      positions.push(at);
    }
    // a later start can only find less
    if (positions.length < wanted.length) break;
    const score = scoreOf(path, positions, nameStart);
    if (!best || score > best.score) best = { score, positions };
  }
  // greedy from the end too: it keeps the query's tail in the name ("srchidx" in Search…/index.tsx)
  const fromEnd = lastPositions(lower, wanted);
  if (best && fromEnd) {
    const score = scoreOf(path, fromEnd, nameStart);
    if (score > best.score) best = { score, positions: fromEnd };
  }
  return best;
}

/** The query's characters matched from the path's end backwards, each as late as it can be; null when they don't fit. */
function lastPositions(lower: string, wanted: string): number[] | null {
  const positions: number[] = [];
  let at = lower.length;
  for (let index = wanted.length - 1; index >= 0; index--) {
    at = lower.lastIndexOf(wanted[index], at - 1);
    if (at === -1) return null;
    positions.unshift(at);
  }
  return positions;
}

function scoreOf(path: string, positions: number[], nameStart: number): number {
  let score = 0;
  positions.forEach((at, index) => {
    score += 1;
    if (index > 0 && positions[index - 1] === at - 1) score += 5;
    const before = path[at - 1];
    if (at === 0 || SEPARATOR.test(before) || (/[a-z]/.test(before) && /[A-Z]/.test(path[at]))) score += 3;
    if (at >= nameStart) score += 2;
  });
  // the whole query in the name: what a reader typing a file's name means
  if (positions[0] >= nameStart) score += 10;
  return score;
}
