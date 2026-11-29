import type { DeclarationKind } from '../../../cli-app/model.ts';
import type { ViewerPayload } from '../../../cli-app/render/web/server.ts';
import { fileTokens, isTestFile, memo, sourceLines, type ViewFile } from '../../shared.ts';
import { lineHtml } from '../../wordDiff.ts';
import { fuzzyPath } from '../../model/fuzzy.ts';
import type { ViewerToken } from '../../../cli-app/render/highlight.ts';
import { escapeRegExp } from '../../../cli-app/text.ts';

export const SEARCH_LIMIT = 500;
/** More files than a palette is for: the reader types more of the path */
export const FILE_LIMIT = 50;

export interface SearchHit {
  fileIndex: number;
  /** 1-based */
  line: number;
  column: number;
  length: number;
  /** A place the name is declared ("defined at"), not a usage */
  declares?: DeclarationKind;
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/**
 * Every match in the loaded files (up to SEARCH_LIMIT), after the places an identifier query is
 * declared (by name: `declarations` from the server); "hide tests" leaves the test files out.
 * Memoized: ↑ / ↓ re-render the palette without searching again.
 */
export const findHits = memo(
  (query: string, word: boolean, matchCase: boolean, files: ViewerPayload['files'], hideTests: boolean) => {
    const hits: SearchHit[] = [];
    if (query.trim().length < 2) return hits;
    const definitions = findDefinitions(query.trim(), matchCase, files, hideTests);
    hits.push(...definitions);
    const declared = new Set(definitions.map((hit) => hit.fileIndex + ':' + hit.line));
    let pattern = escapeRegExp(query);
    // not \b: identifiers can start or end with $ ($scope, el$)
    if (word) pattern = '(?<![\\w$])' + pattern + '(?![\\w$])';
    const matcher = new RegExp(pattern, matchCase ? 'g' : 'gi');
    for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
      if (hideTests && isTestFile(files[fileIndex].file)) continue;
      const lines = sourceLines(files[fileIndex]);
      for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
        matcher.lastIndex = 0;
        let match;
        while ((match = matcher.exec(lines[lineIndex])) !== null) {
          if (match[0].length === 0) break;
          if (declared.has(fileIndex + ':' + (lineIndex + 1))) continue; // listed above, as a definition
          hits.push({ fileIndex, line: lineIndex + 1, column: match.index, length: match[0].length });
          if (hits.length >= SEARCH_LIMIT) return hits;
        }
      }
    }
    return hits;
  },
);

/** Where the files declare `name`, as hits on the name. */
function findDefinitions(
  name: string,
  matchCase: boolean,
  files: ViewerPayload['files'],
  hideTests: boolean,
): SearchHit[] {
  if (!IDENTIFIER.test(name)) return [];
  const wanted = matchCase ? name : name.toLowerCase();
  const hits: SearchHit[] = [];
  files.forEach((file, fileIndex) => {
    if (hideTests && isTestFile(file.file)) return;
    for (const declaration of file.declarations ?? []) {
      if ((matchCase ? declaration.name : declaration.name.toLowerCase()) !== wanted) continue;
      const text = sourceLines(file)[declaration.line - 1] ?? '';
      const column = new RegExp('(?<![\\w$])' + escapeRegExp(declaration.name) + '(?![\\w$])').exec(text)?.index ?? 0;
      hits.push({
        fileIndex,
        line: declaration.line,
        column,
        length: declaration.name.length,
        declares: declaration.kind,
      });
    }
  });
  return hits;
}

/** A file files mode found: its index, and where the query's characters are in its path. */
export interface FoundFile {
  fileIndex: number;
  positions: number[];
}

/**
 * The files whose path holds the query's characters in order (fuzzyPath), the best matches first,
 * equal ones in the files' order. Up to FILE_LIMIT.
 */
export const findFiles = memo((query: string, files: ViewerPayload['files'], hideTests: boolean): FoundFile[] => {
  if (query.trim() === '') return [];
  const found: (FoundFile & { score: number })[] = [];
  files.forEach((file, fileIndex) => {
    if (hideTests && isTestFile(file.file)) return;
    const match = fuzzyPath(query, file.file);
    if (match) found.push({ fileIndex, positions: match.positions, score: match.score });
  });
  // Array.prototype.sort is stable: equal scores keep the files' order
  return found
    .sort((a, b) => b.score - a.score)
    .slice(0, FILE_LIMIT)
    .map(({ fileIndex, positions }) => ({ fileIndex, positions }));
});

/** How much of a hit's line shows before the match when the match sits far along it, and after it. */
const BEFORE = 60;
const AFTER = 160;

/**
 * A hit's line as highlighted HTML, the match in `.search-match`: from its first non-blank
 * character, or from `BEFORE` characters ahead of a match far along the line (then after an …).
 */
export function hitHtml(file: ViewFile, hit: SearchHit): string {
  const text = sourceLines(file)[hit.line - 1] ?? '';
  const cut = hit.column > BEFORE + 20;
  const from = cut ? hit.column - BEFORE : Math.min(hit.column, text.length - text.trimStart().length);
  const to = hit.column + hit.length + AFTER;
  const tokens = sliceTokens(fileTokens(file)[hit.line - 1] ?? [[text, null]], from, to);
  const match = [[hit.column - from, hit.column - from + hit.length]] as const;
  return (cut ? '…' : '') + lineHtml(tokens, match, 'search-match');
}

/** The tokens' text from `from` to `to` (characters of the line), each keeping its color and style. */
function sliceTokens(tokens: ViewerToken[], from: number, to: number): ViewerToken[] {
  const sliced: ViewerToken[] = [];
  let offset = 0;
  for (const [text, color, fontStyle] of tokens) {
    const start = Math.max(from, offset);
    const end = Math.min(to, offset + text.length);
    if (start < end) sliced.push([text.slice(start - offset, end - offset), color, fontStyle]);
    offset += text.length;
  }
  return sliced;
}
