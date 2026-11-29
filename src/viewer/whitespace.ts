// Ignore whitespace: a removed line and the added line in its place that differ only in whitespace
// (`git diff -w`) are one unchanged line. Only what's drawn changes: the analysis, the summary and
// the marks keep the diff as git gives it, so turning this on or off never makes anything stale.

// No DOM here: the tests run it in node (test/viewer.test.ts).

import type { RemovedBlock } from '../cli-app/model.ts';
import type { ViewerPayload } from '../cli-app/render/web/server.ts';
import type { AnchoredRemoval, ViewUnit } from '../cli-app/summary/view.ts';

type ViewFile = ViewerPayload['files'][number];

/** Above this many removed × added lines in one hunk, its lines aren't matched (the match is quadratic). */
const MAX_CELLS = 250_000;

/**
 * What ignoring whitespace takes out of a file's diff: the new-side lines no longer changed, and the
 * old-side lines no longer removed, each with the new-side line it matched.
 */
export interface WhitespaceOnly {
  lines: ReadonlySet<number>;
  old: ReadonlyMap<number, number>;
}

const squeeze = (line: string) => line.replace(/\s+/g, '');

const onlyCache = new WeakMap<ViewFile, WhitespaceOnly>();

/**
 * The lines of each hunk (a removed block and the run of changed lines right after it) that
 * match once whitespace is ignored, as the longest common run of such lines.
 */
export function whitespaceOnly(file: ViewFile): WhitespaceOnly {
  let only = onlyCache.get(file);
  if (only) return only;
  const lines = new Set<number>();
  const old = new Map<number, number>();
  const changed = new Set(file.changedLines || []);
  const source = (file.source || '').split('\n');
  for (const block of file.removals || []) {
    const run: number[] = [];
    for (let line = block.afterLine + 1; changed.has(line); line++) run.push(line);
    if (run.length === 0 || run.length * block.lines.length > MAX_CELLS) continue;
    const removed = block.lines.map(squeeze);
    const added = run.map((line) => squeeze(source[line - 1] ?? ''));
    for (const [removedIndex, addedIndex] of matches(removed, added)) {
      old.set(block.oldStart + removedIndex, run[addedIndex]);
      lines.add(run[addedIndex]);
    }
  }
  only = { lines, old };
  onlyCache.set(file, only);
  return only;
}

/** The index pairs of the longest common subsequence of two lists of lines, in order. */
function matches(before: string[], after: string[]): [number, number][] {
  const columns = after.length;
  // common[row * (columns + 1) + column]: the LCS of before[row..] and after[column..]
  const common = new Uint32Array((before.length + 1) * (columns + 1));
  const at = (row: number, column: number) => row * (columns + 1) + column;
  for (let row = before.length - 1; row >= 0; row--) {
    for (let column = columns - 1; column >= 0; column--) {
      common[at(row, column)] =
        before[row] === after[column]
          ? common[at(row + 1, column + 1)] + 1
          : Math.max(common[at(row + 1, column)], common[at(row, column + 1)]);
    }
  }
  const pairs: [number, number][] = [];
  for (let row = 0, column = 0; row < before.length && column < columns;) {
    if (before[row] === after[column]) pairs.push([row++, column++]);
    else if (common[at(row + 1, column)] >= common[at(row, column + 1)]) row++;
    else column++;
  }
  return pairs;
}

const fileCache = new WeakMap<ViewFile, ViewFile>();

/**
 * The file as drawn with whitespace ignored: the matched lines unchanged, each removed line left
 * shown after the last line before it that's now unchanged. The same object when nothing matched,
 * so its caches (highlighted lines, word marks) stay.
 */
export function ignoringWhitespace(file: ViewFile): ViewFile {
  const cached = fileCache.get(file);
  if (cached) return cached;
  const only = whitespaceOnly(file);
  let shown = file;
  if (only.lines.size > 0) {
    const removals: RemovedBlock[] = [];
    const removedTokens: ViewFile['removedTokens'] = [];
    (file.removals || []).forEach((block, blockIndex) => {
      let anchor = block.afterLine;
      let piece: RemovedBlock | null = null;
      block.lines.forEach((text, lineIndex) => {
        const oldLine = block.oldStart + lineIndex;
        const match = only.old.get(oldLine);
        if (match !== undefined) {
          // now unchanged: the removed lines after it show after it
          anchor = match;
          piece = null;
          return;
        }
        if (!piece) {
          piece = { afterLine: anchor, oldStart: oldLine, lines: [] };
          removals.push(piece);
          removedTokens.push([]);
        }
        piece.lines.push(text);
        // no tokens: plain text, as the rows show such a line anyway
        removedTokens[removedTokens.length - 1].push(file.removedTokens?.[blockIndex]?.[lineIndex] ?? [[text, null]]);
      });
    });
    shown = {
      ...file,
      changedLines: (file.changedLines || []).filter((line) => !only.lines.has(line)),
      removals,
      removedTokens,
    };
  }
  fileCache.set(file, shown);
  return shown;
}

const unitCache = new WeakMap<ViewUnit, { file: ViewFile; unit: ViewUnit }>();

/**
 * A unit as drawn with whitespace ignored, by what its file (`file`, as the payload has it) loses:
 * its lines that are now unchanged, and its removed ones, each part of a block that's left shown
 * where the file shows it.
 */
export function unitIgnoringWhitespace(unit: ViewUnit, file: ViewFile | null): ViewUnit {
  if (!file) return unit;
  const cached = unitCache.get(unit);
  if (cached && cached.file === file) return cached.unit;
  const only = whitespaceOnly(file);
  let shown = unit;
  if (only.lines.size > 0) {
    const anchorOf = new Map<number, number>();
    // each removed line left shown: the new-side line it shows after
    for (const block of ignoringWhitespace(file).removals || [])
      block.lines.forEach((_, lineIndex) => anchorOf.set(block.oldStart + lineIndex, block.afterLine));
    const removals: AnchoredRemoval[] = [];
    for (const block of unit.removals) {
      let piece: AnchoredRemoval | null = null;
      block.lines.forEach((text, lineIndex) => {
        const oldLine = block.oldStart + lineIndex;
        if (only.old.has(oldLine)) {
          piece = null;
          return;
        }
        if (!piece) {
          // the block's own start keeps the anchor the server gave it
          const anchor = lineIndex === 0 ? block.anchor : (anchorOf.get(oldLine) ?? block.anchor);
          piece = { afterLine: anchorOf.get(oldLine) ?? block.afterLine, oldStart: oldLine, lines: [], anchor };
          removals.push(piece);
        }
        piece.lines.push(text);
      });
    }
    shown = { ...unit, changedLines: unit.changedLines.filter((line) => !only.lines.has(line)), removals };
  }
  unitCache.set(unit, { file, unit: shown });
  return shown;
}
