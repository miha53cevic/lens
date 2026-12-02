import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { bundleViewer } from '../src/cli-app/render/web/bundle.ts';
import {
  fileSpans,
  contextSpans,
  declaredIn,
  hiddenCount,
  changeRows,
  closableChanges,
  oldLineNumbers,
  rowKey,
  oldStretch,
  pairRows,
  planCode,
  unitSpans,
  type CodeItem,
  type RemovedLine,
  type SplitItem,
} from '../src/viewer/rows.ts';
import { lineHtml, pairWordDiffs, splitAt, wordDiff } from '../src/viewer/wordDiff.ts';
import { ignoringWhitespace, unitIgnoringWhitespace } from '../src/viewer/whitespace.ts';
import { FONT_BOLD, FONT_ITALIC, FONT_STRIKETHROUGH, FONT_UNDERLINE } from '../src/cli-app/render/fontStyle.ts';
import { railEntries } from '../src/viewer/model/steps.ts';
import { revealScroll } from '../src/viewer/model/reveal.ts';
import { fuzzyPath } from '../src/viewer/model/fuzzy.ts';
import type { FileFoldModel, RemovedBlock } from '../src/cli-app/model.ts';
import type { ViewUnit } from '../src/cli-app/summary/view.ts';
import {
  algorithmBlocks,
  algorithmCounts,
  momentRows,
  oneSide,
  rowMark,
  stepCite,
  stepParts,
} from '../src/viewer/model/pseudocode.ts';
import { opensBlock } from '../src/cli-app/summary/pseudocode.ts';

test("the viewer's browser code bundles into one script and one stylesheet, both safe to inline", async () => {
  const { script, css } = await bundleViewer();
  assert.ok(script.length > 1000, 'the bundle has the viewer in it');
  assert.doesNotMatch(script, /<\/script/i, 'nothing in it ends the inline <script> early');
  assert.doesNotMatch(script, /\bimport\s*\(|^import /m, 'no imports are left for the browser to resolve');
  assert.match(css, /--surface:/, 'the stylesheet has the design tokens');
  assert.doesNotMatch(css, /@import/, 'every stylesheet is bundled in');
  assert.doesNotMatch(css, /<\/style/i, 'nothing in it ends the inline <style> early');
});

test('a bundle made ahead of time is used as it is, instead of bundling again', async () => {
  const made = { script: 'made();', css: '.made{}' };
  assert.deepEqual(await bundleViewer(async () => made), made);
});

// "L3" a line, "-5" a removed line (its old-side number), "R2-4[…]" a fold, "gap:14-20", "⋯" a break
function show(items: CodeItem[]): string[] {
  return items.map((item) => {
    switch (item.kind) {
      case 'line':
        return 'L' + item.line;
      case 'removed':
        return '-' + item.old;
      case 'gap':
        return 'gap:' + item.start + '-' + item.end;
      case 'break':
        return '⋯';
      case 'region':
        return 'R' + item.region.startLine + '-' + item.region.endLine + '[' + show(item.body).join(',') + ']';
      case 'context':
        return item.side + (item.open ? '[' + show(item.body).join(',') + ']' : '');
    }
  });
}

const lines = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, offset) => 'L' + (from + offset));

const file: FileFoldModel = {
  file: 'src/a.ts',
  language: 'typescript',
  lineCount: 20,
  regions: [{ startLine: 2, endLine: 4, category: 'import', score: 0, summary: '3 imports' }],
  changedLines: [10],
  removals: [
    { afterLine: 3, oldStart: 5, lines: ['old a'] },
    { afterLine: 10, oldStart: 12, lines: ['old b'] },
  ],
};
const removedAfter =
  (blocks: RemovedBlock[]) =>
  (after: number): RemovedLine[] =>
    blocks
      .filter((block) => block.afterLine === after)
      .flatMap((block) => block.lines.map((text, offset) => ({ text, old: block.oldStart + offset })));

test('planCode: a fold keeps the removed lines inside it; removals after its last line follow it', () => {
  const items = planCode(fileSpans(file, false, new Set()), file.regions, removedAfter(file.removals!));
  assert.deepEqual(show(items), ['L1', 'R2-4[L2,L3,-5,L4]', ...lines(5, 10), '-12', ...lines(11, 20)]);
  assert.equal(hiddenCount(items), 0);
});

// side by side: "6=5" an unchanged line (old=new), "-3|3" a removed line beside a changed one ("·" none)
function showSplit(items: SplitItem[]): string[] {
  return items.map((item) => {
    switch (item.kind) {
      case 'same':
        return item.old + '=' + item.line;
      case 'pair':
        return (item.removed ? '-' + item.removed.old : '·') + '|' + (item.line ?? '·');
      case 'gap':
        return 'gap:' + item.start + '-' + item.end;
      case 'break':
        return '⋯';
      case 'region':
        return 'R' + item.region.startLine + '-' + item.region.endLine + '[' + showSplit(item.body).join(',') + ']';
      case 'context':
        return item.side + '[' + showSplit(item.body).join(',') + ']';
    }
  });
}

// old: A B oa ob oc C D E oz F · new: A B na nb C D + E F (oa–oc replaced by two lines, a line added, oz removed)
const replaced: FileFoldModel = {
  file: 'src/b.ts',
  language: 'typescript',
  lineCount: 9,
  regions: [],
  changedLines: [3, 4, 7],
  removals: [
    { afterLine: 2, oldStart: 3, lines: ['oa', 'ob', 'oc'] },
    { afterLine: 8, oldStart: 9, lines: ['oz'] },
  ],
};

test('oldLineNumbers: an unchanged line is numbered past the lines removed and added above it', () => {
  assert.deepEqual(oldLineNumbers(replaced), [0, 1, 2, 0, 0, 6, 7, 0, 8, 10]);
});

test('pairRows: a removed run sits beside the changed lines after it, the longer run beside nothing', () => {
  const items = planCode(fileSpans(replaced, false, new Set()), [], removedAfter(replaced.removals!));
  const split = pairRows(items, new Set(replaced.changedLines), oldLineNumbers(replaced));
  assert.deepEqual(showSplit(split), [
    '1=1',
    '2=2',
    '-3|3',
    '-4|4',
    '-5|·',
    '6=5',
    '7=6',
    '·|7',
    '8=8',
    '-9|·',
    '10=9',
  ]);
});

test("pairRows: a fold's body is paired on its own; a run doesn't pair across the fold's edge", () => {
  const region = { startLine: 1, endLine: 3, category: 'import', score: 0, summary: '3 imports' };
  const items = planCode(fileSpans(replaced, false, new Set()), [region], removedAfter(replaced.removals!));
  const split = pairRows(items, new Set(replaced.changedLines), oldLineNumbers(replaced));
  assert.deepEqual(showSplit(split).slice(0, 2), ['R1-3[1=1,2=2,-3|3,-4|·,-5|·]', '·|4']);
});

test("pairRows: a fold knows the old lines it hides, and a gap its old-side numbers, for their rows' left halves", () => {
  const changed = new Set(file.changedLines);
  const unhidden = pairRows(
    planCode(fileSpans(file, false, new Set()), file.regions, removedAfter(file.removals!)),
    changed,
    oldLineNumbers(file),
  );
  // the import fold (2–4) holds old 2, 3 and 5, and the removed old 5
  const fold = unhidden.find((item) => item.kind === 'region');
  assert.deepEqual(fold?.kind === 'region' && fold.old, { start: 2, end: 5, removed: 1 });
  // hunks only: 14–20 is past one added line (10) and two removed ones (old 5 and 12), so old 15–21
  const hunks = pairRows(
    planCode(fileSpans(file, true, new Set()), file.regions, removedAfter(file.removals!)),
    changed,
    oldLineNumbers(file),
  );
  const gap = hunks.at(-1)!;
  assert.deepEqual(gap.kind === 'gap' && [gap.start, gap.end, gap.oldStart, gap.oldEnd], [14, 20, 15, 21]);
});

// the Editor layout: "L3+" added, "L3~" replaced, "L3^" / "L3_" a closed removal above / below it, a "!" when open
function showEditor(items: CodeItem[]): string[] {
  const signs = { added: '+', replaced: '~', removed: '' };
  return items.flatMap((item) => {
    switch (item.kind) {
      case 'line': {
        const bar = item.change ? signs[item.change.kind] + (item.change.open ? '!' : '') : '';
        return ['L' + item.line + bar + (item.above ? '^' : '') + (item.below ? '_' : '')];
      }
      case 'region':
        return ['R[' + showEditor(item.body).join(',') + ']'];
      case 'context':
        return [item.side + '[' + showEditor(item.body).join(',') + ']'];
      default:
        return show([item]);
    }
  });
}
const none = new Set<string>();
const editorPlan = (of: FileFoldModel, regions = of.regions) =>
  planCode(fileSpans(of, false, none), regions, removedAfter(of.removals!));
const editorRows = (items: CodeItem[], of: FileFoldModel, open = none, noted = none) =>
  changeRows(items, new Set(of.changedLines), of.file, open, noted);

test('changeRows: a closed change is its lines with a bar, a removal a mark on the line before it', () => {
  const rows = editorRows(editorPlan(replaced), replaced);
  assert.deepEqual(showEditor(rows), ['L1', 'L2', 'L3~', 'L4~', 'L5', 'L6', 'L7+', 'L8_', 'L9']);
  assert.deepEqual(
    closableChanges(rows).map((change) => change.kind + ' ' + change.label),
    ['replaced O3', 'removed O9'],
    'an added one has nothing to open',
  );
});

test('changeRows: any of its removed lines opens a change whole, and a noted one is always shown', () => {
  const open = editorRows(editorPlan(replaced), replaced, new Set([rowKey('src/b.ts', 'O4')]));
  assert.deepEqual(showEditor(open).slice(2, 7), ['-3', '-4', '-5', 'L3~!', 'L4~!']);
  const noted = editorRows(editorPlan(replaced), replaced, none, new Set(['O9']));
  assert.deepEqual(showEditor(noted).slice(-3), ['L8', '-9', 'L9']);
  assert.ok(closableChanges(noted).every((change) => change.label !== 'O9'));
});

test("changeRows: a change a fold's edge cuts through is still one", () => {
  const region = { startLine: 3, endLine: 3, category: 'logging', score: 0, summary: 'log' };
  const items = editorPlan(replaced, [region]);
  assert.deepEqual(showEditor(editorRows(items, replaced)).slice(0, 4), ['L1', 'L2', 'R[L3~]', 'L4~']);
});

test('changeRows: a removal at the start, the end, beside folds, and with no line at all', () => {
  const edges: FileFoldModel = {
    ...replaced,
    lineCount: 2,
    changedLines: [],
    removals: [
      { afterLine: 0, oldStart: 1, lines: ['first'] },
      { afterLine: 2, oldStart: 4, lines: ['last'] },
    ],
  };
  assert.deepEqual(showEditor(editorRows(editorPlan(edges), edges)), ['L1^', 'L2_']);
  // after a fold: on the line below it, in sight, not inside the fold
  const region = { startLine: 1, endLine: 1, category: 'import', score: 0, summary: 'import' };
  const past = { ...edges, removals: [{ afterLine: 1, oldStart: 2, lines: ['gone'] }] };
  assert.deepEqual(showEditor(editorRows(editorPlan(past, [region]), past)), ['R[L1]', 'L2^']);
  const deleted = planCode([], [], () => [{ text: 'x', old: 1 }]);
  const rows = changeRows(deleted, none as unknown as Set<number>, 'a.ts', none, none);
  assert.deepEqual(showEditor(rows), ['-1']);
  assert.deepEqual(closableChanges(rows), [], 'with nothing to close it to');
});

test('oldStretch: a fold of new lines only has no old side', () => {
  assert.equal(oldStretch([{ kind: 'pair', removed: null, line: 3 }]), null);
  assert.deepEqual(
    oldStretch([
      { kind: 'same', line: 4, old: 2 },
      { kind: 'pair', removed: { text: 'gone', old: 3 }, line: 5 },
    ]),
    { start: 2, end: 3, removed: 1 },
  );
});

test('fileSpans: hunks only hides the unchanged stretch behind a gap until its key is expanded', () => {
  const spans = fileSpans(file, true, new Set());
  // the change at 10 (7–13) and the removal after 3 (1–6) touch: one window
  assert.deepEqual(spans, [
    { start: 1, end: 13 },
    { start: 14, end: 20, gap: 'src/a.ts:14' },
  ]);
  const items = planCode(spans, file.regions, removedAfter(file.removals!));
  assert.deepEqual(show(items).slice(-3), ['L12', 'L13', 'gap:14-20']);
  assert.equal(hiddenCount(items), 7);
  assert.deepEqual(fileSpans(file, true, new Set(['src/a.ts:14'])), [{ start: 1, end: 20 }]);
});

test('planCode: no lines to show still shows the removed lines (a deleted file or unit)', () => {
  const removed = [{ text: 'gone', old: 1 }];
  assert.deepEqual(show(planCode([], [], (after) => (after === 0 ? removed : []))), ['-1']);
});

test("unitSpans + planCode: a unit's ranges break with ⋯; removed lines anchored before a range open it", () => {
  const unit = {
    id: 'src/a.ts#f',
    ranges: [
      { start: 1, end: 5 },
      { start: 12, end: 15 },
    ],
    changedLines: [13],
    removals: [{ anchor: 11, afterLine: 11, oldStart: 3, lines: ['gone'] }],
    summary: null,
  } as unknown as ViewUnit;
  const removedAt = (after: number) =>
    unit.removals
      .filter((block) => block.anchor === after)
      .map((block) => ({ text: block.lines[0], old: block.oldStart }));

  // whole, though 1–5 is far from the change and the removal: the Summary tab doesn't follow hunks only
  const spans = unitSpans(unit);
  assert.deepEqual(spans, [
    { start: 1, end: 5 },
    { start: 12, end: 15 },
  ]);
  assert.deepEqual(show(planCode(spans, file.regions, removedAt)), [
    ...['L1', 'R2-4[L2,L3,L4]', 'L5', '⋯', '-3', 'L12', 'L13', 'L14', 'L15'],
  ]);
});

test("contextSpans: the file above the unit's first line and below its last, whole", () => {
  const unit = {
    id: 'src/a.ts#f',
    ranges: [
      { start: 8, end: 9 },
      { start: 11, end: 12 },
    ],
    changedLines: [10],
    removals: [{ anchor: 10, afterLine: 10, oldStart: 12, lines: ['old b'] }],
    summary: null,
  } as unknown as ViewUnit;
  assert.deepEqual(contextSpans(unit, file), {
    above: { key: 'unit:src/a.ts#f:above', start: 1, end: 7, spans: [{ start: 1, end: 7 }] },
    below: { key: 'unit:src/a.ts#f:below', start: 13, end: 20, spans: [{ start: 13, end: 20 }] },
  });
  const atTop = contextSpans({ ...unit, ranges: [{ start: 1, end: 12 }] }, file)!;
  assert.deepEqual(atTop.above.spans, [], 'a unit on the first line has nothing above it');
  assert.equal(contextSpans({ ...unit, ranges: [] }, file), null, 'a deleted unit has no place');
});

test("declaredIn: a stretch's top-level names, in order, without a class's members", () => {
  const declared: FileFoldModel = {
    ...file,
    declarations: [
      { name: 'a', line: 2, kind: 'function' },
      { name: 'Box', line: 5, kind: 'class' },
      { name: 'open', line: 6, kind: 'method' },
      { name: 'b', line: 9, kind: 'variable' },
      { name: 'a', line: 12, kind: 'function' },
    ],
  };
  assert.deepEqual(declaredIn(declared, 1, 10), ['a', 'Box', 'b']);
  assert.deepEqual(declaredIn(declared, 10, 20), ['a']);
});

// "[changed]" around each marked range
function marked(line: string, ranges: readonly (readonly [number, number])[]): string {
  return splitAt(line, 0, ranges)
    .map((part) => (part.marked ? '[' + part.text + ']' : part.text))
    .join('');
}

test('wordDiff: marks only the words a replaced line changed, on both sides', () => {
  const before = 'const ref = `refs/pull/${n}/head`;';
  const after = 'const ref = `refs/pull/${Number(n)}/head`;';
  const diff = wordDiff(before, after)!;
  assert.equal(marked(before, diff.before), before, 'nothing was removed from the old line');
  assert.equal(marked(after, diff.after), 'const ref = `refs/pull/${[Number(]n[)]}/head`;');

  const renamed = wordDiff('  return total + tax;', '  return subtotal + tax;')!;
  assert.equal(marked('  return total + tax;', renamed.before), '  return [total] + tax;');
  assert.equal(marked('  return subtotal + tax;', renamed.after), '  return [subtotal] + tax;');
});

test('wordDiff: words split only by spaces mark as one stretch; whitespace alone is never marked', () => {
  const diff = wordDiff('a = foo bar;', 'a = baz qux;')!;
  assert.equal(marked('a = baz qux;', diff.after), 'a = [baz qux];');
  const spaces = wordDiff('if (a)  return;', 'if (a) return;')!;
  assert.deepEqual(spaces.after, [], 'a changed indent or spacing marks nothing');
});

test('wordDiff: a rewrite is too different to mark', () => {
  assert.equal(wordDiff('return rows.map(toOrder);', 'log.info("finding orders", { userId });'), null);
});

test('pairWordDiffs: a removed line pairs with the first close-enough added line, past inserted ones', () => {
  const newLines = [
    'export async function findOrders(userId) {',
    '  log.info("finding orders", { userId });',
    '  const rows = await db.query("select * from orders where user = ? and deleted = 0", [userId]);',
    '  return rows;',
  ];
  const diffs = pairWordDiffs(
    [
      {
        afterLine: 1,
        oldStart: 2,
        lines: ['  const rows = await db.query("select * from orders where user = ?", [userId]);'],
      },
    ],
    [2, 3],
    newLines,
  );
  assert.deepEqual([...diffs.added.keys()], [3], 'the log line was inserted: the query pairs with line 3');
  assert.deepEqual([...diffs.removed.keys()], [], 'the old query only gained words: nothing on it to mark');
  assert.deepEqual([...diffs.replaced.lines], [3], 'the log line is a whole new line, the query a replaced one');
  assert.deepEqual([...diffs.replaced.old], [2], 'replaced, though nothing on it is marked');
  assert.equal(
    marked(newLines[2], diffs.added.get(3)!),
    '  const rows = await db.query("select * from orders where user = ? [and deleted = 0]", [userId]);',
  );
});

test("lineHtml: a token's font style joins its color, and a token without one is as before", () => {
  assert.equal(
    lineHtml([
      ['// a', '#aaa', FONT_ITALIC],
      [' b', '#bbb'],
      ['c', null, FONT_BOLD | FONT_UNDERLINE | FONT_STRIKETHROUGH],
    ]),
    '<span style="color:#aaa;font-style:italic">// a</span><span style="color:#bbb"> b</span>' +
      '<span style="font-weight:bold;text-decoration:underline line-through">c</span>',
  );
});

test('lineHtml: marks cut across highlighted tokens, and the text stays escaped', () => {
  const html = lineHtml(
    [
      ['a <', '#f00'],
      ['b', null],
    ],
    [[2, 3]],
  );
  assert.equal(html, '<span style="color:#f00">a <span class="w-add">&lt;</span></span>b');
});

test("railEntries: a flow's cards to read on its steps, a done step's node where it falls in the flow", () => {
  const unit = (id: string) => ({ id });
  const flow = {
    title: 'Checkout',
    path: 'repo → service → route',
    units: { a: 'repo', b: 'service', c: 'service', d: 'route' },
  };
  const entries = (toRead: string[], read: string[]) =>
    railEntries({ flow, toRead: toRead.map(unit), read: read.map(unit) }).map((entry) =>
      entry.kind === 'unit' ? entry.unit.id : `[${entry.name}${entry.done ? ' ✓' : ''}]`,
    );
  assert.deepEqual(entries(['a', 'b', 'c', 'd'], []), ['[repo]', 'a', '[service]', 'b', 'c', '[route]', 'd']);
  assert.deepEqual(
    entries(['a', 'd'], ['b', 'c']),
    ['[repo]', 'a', '[service ✓]', '[route]', 'd'],
    'between the steps around it',
  );
  assert.deepEqual(entries(['d'], ['a', 'b', 'c']), ['[repo ✓]', '[service ✓]', '[route]', 'd']);
  assert.deepEqual(
    entries(['a'], ['b', 'c', 'd']),
    ['[repo]', 'a', '[service ✓]', '[route ✓]'],
    'and after the last card',
  );
  assert.deepEqual(entries(['b', 'c'], []), ['b', 'c'], 'one step present: no rail');
});

test('ignoringWhitespace: re-indented lines are unchanged, the rest of the change stays, removed lines keep their place', () => {
  const source = [
    'function retry(op) {',
    '  if (op.idempotent) {',
    '    for (let i = 0; i < 3; i++) {',
    '      try { return op.run(); }',
    '    }',
    '  }',
    '  return op.run();',
    '}',
  ].join('\n');
  const file = {
    file: 'retry.ts',
    source,
    lineCount: 8,
    changedLines: [2, 3, 4, 5, 6, 7],
    removals: [
      {
        afterLine: 1,
        oldStart: 2,
        lines: ['  for (let i = 0; i < 3; i++) {', '    try { return  op.run(); }', '  }', '  op.done();'],
      },
    ],
    removedTokens: [[[['old 2', null]], [['old 3', null]], [['old 4', null]], [['old 5', null]]]],
  } as unknown as Parameters<typeof ignoringWhitespace>[0];
  const shown = ignoringWhitespace(file);
  assert.deepEqual(shown.changedLines, [2, 6, 7], 'the if, its closing brace and the new return');
  assert.deepEqual(
    shown.removals,
    [{ afterLine: 5, oldStart: 5, lines: ['  op.done();'] }],
    'after the loop it followed',
  );
  assert.deepEqual(shown.removedTokens, [[[['old 5', null]]]], 'its tokens go with it');
  assert.equal(ignoringWhitespace(file), shown, 'one object per file: the rows keep their caches');
  const plain = { ...file, removals: [{ afterLine: 1, oldStart: 2, lines: ['  if (op.retry) {'] }] };
  assert.equal(ignoringWhitespace(plain), plain, 'nothing whitespace-only: the file itself');

  const unit = {
    id: 'retry',
    changedLines: [2, 3, 4, 5, 6, 7],
    removals: [{ ...file.removals![0], anchor: 1 }],
  } as unknown as ViewUnit;
  const shownUnit = unitIgnoringWhitespace(unit, file);
  assert.deepEqual(shownUnit.changedLines, [2, 6, 7]);
  assert.deepEqual(shownUnit.removals, [{ afterLine: 5, oldStart: 5, lines: ['  op.done();'], anchor: 5 }]);
});

test('revealScroll: a match in sight stays; one in sight from the start goes there; else it lands a third in', () => {
  assert.equal(revealScroll(200, 260, 600, 100), 100, 'in sight: no scroll');
  assert.equal(revealScroll(120, 180, 600, 300), 0, 'in sight from the line start');
  assert.equal(revealScroll(1500, 1560, 600, 0), 1300, 'far along: a third of the way in');
  assert.equal(revealScroll(590, 640, 600, 0), 390, 'against the right edge counts as out of sight');
});

test("fuzzyPath: the query's characters in order, a run and the file's name scoring higher", () => {
  assert.deepEqual(fuzzyPath('fcode', 'src/viewer/components/CodePane/FileCode.tsx')?.positions, [31, 35, 36, 37, 38]);
  assert.equal(fuzzyPath('xyz', 'src/viewer/shared.ts'), null, 'not all there');
  assert.equal(fuzzyPath('  ', 'src/a.ts'), null, 'nothing typed');
  assert.deepEqual(fuzzyPath('SH TS', 'src/viewer/shared.ts')?.positions, [11, 12, 18, 19], 'any case, spaces ignored');
  const inName = fuzzyPath('orders', 'src/orders.ts')!.score;
  const inFolder = fuzzyPath('orders', 'orders/index.ts')!.score;
  const scattered = fuzzyPath('orders', 'src/other/de-rs.ts')!.score;
  assert.ok(inName > inFolder, 'the name over a folder');
  assert.ok(inFolder > scattered, 'a run over scattered characters');
  const index = fuzzyPath('srchidx', 'src/viewer/components/SearchDialog/index.tsx')!.score;
  const other = fuzzyPath('srchidx', 'src/viewer/components/SearchDialog/GroupHead.tsx')!.score;
  assert.ok(index > other, "the query's tail in the name: index.tsx over GroupHead.tsx");
});

test("pseudocode: a row's sides say what happened to the step; a step's parts are its control words and names", () => {
  const row = (before: string | null, now: string | null) => ({ before, now });
  assert.deepEqual([row('a', 'a'), row(null, 'a'), row('a', null), row('a', 'b')].map(rowMark), [
    'same',
    'added',
    'removed',
    'changed',
  ]);
  const steps = [row('a', 'a'), row(null, 'b'), row('c', null), row('d', 'e')];
  assert.deepEqual(
    momentRows(steps, 'now').map(({ index }) => index),
    [0, 1, 3],
    'Now leaves out removed steps',
  );
  assert.deepEqual(
    momentRows(steps, 'before').map(({ index }) => index),
    [0, 2, 3],
    'Before leaves out new ones',
  );
  assert.equal(oneSide([row(null, 'a'), row(null, 'b')]), 'new');
  assert.equal(oneSide([row('a', null)]), 'removed');
  assert.equal(oneSide([row('a', 'a'), row(null, 'b')]), null);
  assert.equal(algorithmCounts([row('a', 'a'), row(null, 'b'), row('c', 'd')]), '3 steps, 2 changed');
  assert.equal(algorithmCounts([row(null, 'a')]), 'new flow · 1 step');
  assert.equal(stepCite({ unit: 'src/orders.ts#findOrders', line: 'N10' }), 'orders N10');
  assert.deepEqual(
    ['if the tab is open:', 'else if x', 'on click:', 'every minute', 'ifs and buts', 'once:', 'click on it'].map(
      opensBlock,
    ),
    [true, true, true, true, false, true, false],
    'a block opens on a whole word at the start only',
  );
  assert.deepEqual(stepParts('else if the tab is open: skip it'), [
    { text: 'else if', keyword: true },
    { text: ' the tab is open: ' },
    { text: 'skip', keyword: true },
    { text: ' it' },
  ]);
  assert.deepEqual(
    stepParts('on click: open it if `g` is on'),
    [
      { text: 'on', keyword: true },
      { text: ' click: open it ' },
      { text: 'if', keyword: true },
      { text: ' ' },
      { text: 'g', name: true },
      { text: ' is on' },
    ],
    'an entry word only leads; a name loses its backticks',
  );
  assert.deepEqual(stepParts('iffy online'), [{ text: 'iffy online' }], 'words, not keywords');
  assert.deepEqual(stepParts('`if x` runs'), [{ text: 'if x', name: true }, { text: ' runs' }], 'no keyword in a name');
});

test('pseudocode: an algorithm reads in blocks, one per entry point, its steps under it', () => {
  const row = (depth: number, before: string | null, now: string | null) => ({
    depth,
    before,
    now,
    unit: 'a.ts#f',
    line: 'N1',
  });
  const rows = [
    row(0, 'check the input', 'check the input'),
    row(0, 'on opening the page:', 'on opening the page:'),
    row(1, 'close the unit', 'close the unit and the flow page'),
    row(1, null, 'if there are more:'),
    row(2, null, 'show a button'),
    row(0, null, 'on pressing `g`:'),
    row(1, null, 'show the overview'),
  ];
  const now = algorithmBlocks(rows, 'now');
  assert.deepEqual(
    now.map((block) => [
      block.trigger?.index ?? null,
      block.steps.map((step) => [step.index, step.depth]),
      block.whole,
    ]),
    [
      [null, [[0, 0]], null],
      [
        1,
        [
          [2, 0],
          [3, 0],
          [4, 1],
        ],
        null,
      ],
      [5, [[6, 0]], 'added'],
    ],
    "an entry point's steps start at depth 0; a block that is all new says so",
  );
  assert.deepEqual(
    algorithmBlocks(rows, 'before').map((block) => block.steps.length),
    [1, 1],
    'Before has none of the new steps, and no block for the new entry point',
  );
  assert.equal(algorithmBlocks([row(0, null, 'on x:'), row(1, null, 'y')], 'now')[0].whole, null, 'a new flow: no tag');
});
