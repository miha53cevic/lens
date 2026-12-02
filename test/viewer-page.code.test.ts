/// <reference types="bun" />
// The viewer page: the Code view: folds, hunks, side by side, the tree, tabs, keys.
// The harness is test/fixtures/viewerPage.ts.

import { test } from 'bun:test';
import { codeFontHint } from '../src/viewer/codeFont.ts';
import type { ViewerPayload } from '../src/cli-app/render/web/server.ts';
import { fireEvent } from '@testing-library/dom';
import assert from 'node:assert/strict';
import {
  payload,
  lightTokens,
  withMarks,
  postedMarks,
  postedView,
  open,
  close,
  settle,
  key,
  click,
  type,
  $,
  $$,
  rows,
  treeFiles,
  pageTest,
  HUNKS,
  splitRows,
  selectRows,
  ticks,
  pause,
  usePage,
  rightClick,
} from './fixtures/viewerPage.ts';

usePage();

pageTest('the page opens on the first file of the tree, folded, hunks only', async () => {
  assert.deepEqual(treeFiles(), ['orders.ts'], 'hide tests is on by default');
  assert.equal($('[data-part="tab"][data-active] [data-part="tab-name"]').textContent, 'orders.ts');
  assert.deepEqual(rows(), HUNKS);
  assert.deepEqual(
    $$('#code .row.gap').map((gap) => gap.lastElementChild!.textContent),
    ['5 hidden lines', '1 hidden line', '7 hidden lines'],
  );
  // the editor's header: its path as a breadcrumb, the lines the diff added and removed; the tab has its status
  assert.equal($('[data-part="tab"][data-active] [data-part="status-letter"]').textContent, 'M');
  assert.equal($$('[data-part="code-head"] [data-part="status-badge"]').length, 0, 'the tab says it');
  assert.deepEqual(
    $$('[data-part="code-head"] [data-part="crumb"]').map((crumb) => crumb.textContent),
    ['src'],
  );
  assert.equal($('[data-part="code-head"] [data-part="crumb-file"]').textContent, 'orders.ts');
  assert.equal($('[data-part="code-head"] [data-part="counts"]').textContent, '+2−5');
  assert.equal($('#tree [data-part="file"] [data-part="status-letter"]').textContent, 'M');
  assert.equal($('#nav [data-part="progress-count"]').textContent, '0 of 1');
});

pageTest('a shortcut drops the focus a click left, so no ring stays on it; other keys keep it', async () => {
  const file = $('#tree [data-part="file"]');
  file.focus();
  await key('Enter');
  assert.equal(document.activeElement, file, 'Enter still presses what has the focus');
  await key('e');
  assert.equal(document.activeElement, document.body);
});

pageTest('a fold opens on a click; expand all, collapse all and a fold chip act on all of them', async () => {
  const fold = (category: string) => $(`#code .region[data-cat="${category}"]`);
  const chip = (category: string) =>
    $$('#toggles [data-part="chip"]')
      .find((candidate) => candidate.textContent === category)!
      .querySelector('input')!;
  await click(fold('guard').querySelector('.pill-row')!);
  assert.ok(fold('guard').classList.contains('open'));
  assert.ok(!fold('logging').classList.contains('open'));

  await key('e');
  assert.ok(fold('guard').classList.contains('open') && fold('logging').classList.contains('open'));
  assert.deepEqual(
    $$('#toggles [data-part="chip"] input').map((box) => (box as HTMLInputElement).checked),
    [true, true, true],
    "every chip, import's too",
  );

  await key('c');
  assert.equal($$('#code .region.open').length, 0);
  await click(chip('logging'));
  assert.ok(fold('logging').classList.contains('open'));
  assert.ok(!fold('guard').classList.contains('open'));
});

pageTest('the fold level pins the regions scored above it', async () => {
  await click($('#threshold [data-value="0"]'));
  assert.deepEqual(
    $$('#code .region.pinned').map((region) => region.dataset.cat),
    ['guard', 'logging'],
    'both score 1',
  );
  await click($('#threshold [data-value="1"]'));
  assert.equal($$('#code .region.pinned').length, 0);
  assert.equal($('#threshold [aria-checked="true"]').dataset.value, '1');
  assert.equal($('#threshold-hint').textContent, 'Level 1 folds import, guard, logging.');
});

pageTest(
  "the fold level is kept with the config's it was picked over, and the config's keeps nothing",
  async (page) => {
    assert.equal(payload.config.foldLevel, 1);
    await click($('#threshold [data-value="0"]'));
    assert.deepEqual(postedView(page).at(-1), { foldLevel: { level: 0, base: 1 } });
    await click($('#threshold [data-value="1"]'));
    assert.deepEqual(postedView(page).at(-1), { foldLevel: null });
  },
);

pageTest(
  'a reopened viewer comes back at the fold level the reader picked',
  async () => {
    assert.equal($('#threshold [aria-checked="true"]').dataset.value, '0');
    assert.deepEqual(
      $$('#code .region.pinned').map((region) => region.dataset.cat),
      ['guard', 'logging'],
    );
  },
  { foldLevel: { level: 0, base: 1 } },
);

pageTest(
  'a fold level picked over another config is dropped: the new config wins',
  async () => {
    assert.equal($('#threshold [aria-checked="true"]').dataset.value, '1');
    assert.equal($$('#code .region.pinned').length, 0);
  },
  { foldLevel: { level: 0, base: 2 } },
);

pageTest('the code size: the stepper sets it, the cookie keeps it, and the default keeps none', async () => {
  const codeSize = () => document.documentElement.style.getPropertyValue('--text-code');
  const [smaller, larger] = $$('#code-size [data-part="icon-btn"]');
  assert.equal($('#code-size output').textContent, '12px');
  assert.equal(codeSize(), '', 'at the default the token rules');

  await click(larger);
  await click(larger);
  assert.equal($('#code-size output').textContent, '14px');
  assert.equal(codeSize(), '14px');
  assert.ok(document.cookie.includes('lens-code-size=14'));
  assert.equal($('#code-size-hint').textContent, 'default 12px');

  await click(smaller);
  await click(smaller);
  assert.equal(codeSize(), '');
  assert.ok(!document.cookie.includes('lens-code-size'), 'the default keeps no cookie');

  for (let step = 0; step < 5; step++) await click(smaller);
  assert.ok(document.cookie.includes('lens-code-size=10'));
  assert.equal($('#code-size output').textContent, '10px', 'it stops at the smallest size');
  assert.equal((smaller as HTMLButtonElement).disabled, true);
  await click(larger);
  await click(larger);
});

pageTest('the UI size: the stepper zooms the whole page, the cookie keeps it, and the default keeps none', async () => {
  const root = document.documentElement;
  const [smaller, larger] = $$('#ui-zoom [data-part="icon-btn"]');
  assert.equal($('#ui-zoom output').textContent, '100%');
  assert.equal(root.style.getPropertyValue('zoom'), '', 'at the default the page is as it is');
  assert.equal($('#ui-zoom-hint').textContent, 'default 100%');

  await click(larger);
  await click(larger);
  assert.equal($('#ui-zoom output').textContent, '125%');
  assert.equal(root.style.getPropertyValue('zoom'), '1.25');
  assert.equal(root.style.getPropertyValue('--ui-zoom'), '1.25', 'for what the zoom gets wrong (ui/zoom.ts)');
  assert.ok(document.cookie.includes('lens-ui-zoom=125'));
  assert.equal($('#code-size output').textContent, '12px', 'the code size is its own');

  await click(larger);
  assert.equal($('#ui-zoom output').textContent, '150%', 'it stops at the largest');
  assert.equal((larger as HTMLButtonElement).disabled, true);

  for (let step = 0; step < 3; step++) await click(smaller);
  assert.equal(root.style.getPropertyValue('zoom'), '');
  assert.equal(root.style.getPropertyValue('--ui-zoom'), '');
  assert.ok(!document.cookie.includes('lens-ui-zoom'), 'the default keeps no cookie');

  await click(smaller);
  await click(smaller);
  assert.equal($('#ui-zoom output').textContent, '80%', 'it stops at the smallest');
  assert.equal((smaller as HTMLButtonElement).disabled, true);
  await click(larger);
  await click(larger);
});

test('the UI size comes back from its cookie', async () => {
  await open({}, '', 'lens-ui-zoom=110; path=/');
  try {
    assert.equal(document.documentElement.style.getPropertyValue('zoom'), '1.1');
    assert.equal($('#ui-zoom output').textContent, '110%');
  } finally {
    await close();
  }
});

test('the code size comes back from its cookie', async () => {
  await open({}, '', 'lens-code-size=18; path=/');
  try {
    assert.equal(document.documentElement.style.getPropertyValue('--text-code'), '18px');
    assert.equal($('#code-size output').textContent, '18px');
  } finally {
    await close();
  }
});

pageTest('the code font: typed as a font list, kept in a cookie, and only a font list reaches the CSS', async () => {
  const codeFont = () => document.documentElement.style.getPropertyValue('--font-code');
  const field = $('#code-font');
  assert.equal(codeFont(), '', 'none typed: the token rules');

  await type(field, "'Fira Code', Menlo");
  assert.equal(
    codeFont(),
    "'Fira Code', Menlo, var(--font-mono)",
    'the default stack after it, for a font not installed',
  );
  assert.ok(document.cookie.includes('lens-code-font='));

  await type(field, "'Fira Co");
  assert.equal(codeFont(), '', 'a quote still open is no font yet');
  assert.equal($('#code-font-hint').textContent, 'not a font list yet · the default shows');
  assert.equal((field as HTMLInputElement).value, "'Fira Co", 'the field keeps what was typed');

  await type(field, 'Menlo; color: red');
  assert.equal(codeFont(), '', 'anything but names, quotes and commas is not used');

  await type(field, 'JetBrains Mono,');
  assert.equal(codeFont(), 'JetBrains Mono, var(--font-mono)', 'a trailing comma mid-typing is dropped');

  await click($('#code-font-clear'));
  assert.equal(codeFont(), '');
  assert.ok(!document.cookie.includes('lens-code-font'), 'the default keeps no cookie');
});

test('the code font hint: which of the fonts typed the code shows in', () => {
  const installed = (name: string) => name === 'Menlo';
  assert.equal(codeFontHint('', installed), 'font names, comma-separated');
  assert.equal(codeFontHint("'Menlo'", installed), 'showing Menlo');
  assert.equal(codeFontHint("'Fira Code', Menlo", installed), 'Fira Code not installed · showing Menlo');
  assert.equal(codeFontHint('Fira Code, Hack', installed), 'Fira Code, Hack not installed · the default shows');
  assert.equal(codeFontHint('Fira Code, monospace', installed), 'Fira Code not installed · showing monospace');
  assert.equal(codeFontHint('Menlo; x', installed), 'not a font list yet · the default shows');
  assert.equal(
    codeFontHint('Menlo', () => null),
    'font names, comma-separated',
    "a browser that can't tell says nothing",
  );
});

test('the code font comes back from its cookie', async () => {
  await open({}, '', 'lens-code-font=' + encodeURIComponent("'Fira Code', Menlo") + '; path=/');
  try {
    assert.equal(
      document.documentElement.style.getPropertyValue('--font-code'),
      "'Fira Code', Menlo, var(--font-mono)",
    );
    assert.equal(($('#code-font') as HTMLInputElement).value, "'Fira Code', Menlo");
  } finally {
    await close();
  }
});

pageTest('hunks only: a click shows a hidden stretch, h shows the whole file', async () => {
  await click($$('#code .row.gap')[0]);
  assert.deepEqual(rows().slice(0, 4), ['R1', '4', '5', 'R6']);
  await key('h');
  assert.equal($$('#code .row.gap').length, 0);
  assert.equal($$('#code .row[data-line]').length, 27);
});

pageTest('removed lines show where they were removed; x hides them', async () => {
  await key('x');
  assert.deepEqual(
    rows().filter((row) => row.startsWith('−')),
    [],
  );
  await key('x');
  assert.deepEqual(rows(), HUNKS);
});

pageTest('word diff (d, on by default) marks the words a replaced line changed, in both views', async (page) => {
  const added = () => $$('#code .row[data-line="10"] .w-add').map((word) => word.textContent);
  assert.equal($('#word-diff').getAttribute('aria-checked'), 'true', 'on by default');
  await key('d');
  assert.deepEqual(added(), [], 'd turns it off');
  assert.equal($('#word-diff').getAttribute('aria-checked'), 'false', 'the Settings switch follows the key');
  assert.deepEqual(postedView(page).at(-1), { wordDiff: false }, 'kept by the server');
  await key('d');
  // the inserted log line (9) doesn't shift the pair: the old query pairs with the new one
  assert.deepEqual(added(), ['and deleted = 0']);
  assert.equal($$('#code .row[data-line="9"] .w-add').length, 0);
  assert.equal($$('#code .row.removed .w-del').length, 0, 'the old query only gained words');
  await key('x');
  assert.deepEqual(added(), [], 'with the removed lines hidden there is no pair to show');
  await key('x');
  await key('v');
  await key('j');
  assert.deepEqual(
    $$('[data-part="unit-code"] .row[data-line="10"] .w-add').map((word) => word.textContent),
    ['and deleted = 0'],
  );
});

/** The payload with line 11 re-indented as well: removed and added again, only its whitespace changed. */
function withReindentedLine(): ViewerPayload {
  const files = payload.files.map((file) => {
    if (!file.file.endsWith('orders.ts') || file.file.includes('test')) return file;
    const block = { afterLine: 10, oldStart: 10, lines: ['\treturn rows.map( toOrder );'] };
    const at = file.removals!.findIndex((removal) => removal.afterLine > block.afterLine);
    const removals = [...file.removals!];
    const removedTokens = [...file.removedTokens];
    removals.splice(at, 0, block);
    removedTokens.splice(at, 0, [[[block.lines[0], null]]]);
    return { ...file, changedLines: [...file.changedLines!, 11].sort((a, b) => a - b), removals, removedTokens };
  });
  return { ...payload, files };
}

pageTest(
  'ignore whitespace (i, off by default) shows a line that only changed its whitespace as unchanged',
  async (page) => {
    const reindented = () => $('#code .row[data-line="11"]').classList.contains('changed');
    assert.equal($('#ignore-whitespace').getAttribute('aria-checked'), 'false', 'off by default');
    assert.ok(reindented());
    assert.ok(rows().includes('−10'), 'its old version shows removed');
    assert.equal($('[data-part="code-head"] [data-part="counts"]').textContent, '+3−6');
    await key('i');
    assert.equal(reindented(), false, 'i: unchanged');
    assert.equal(rows().includes('−10'), false, 'and its old version goes');
    assert.equal($('[data-part="code-head"] [data-part="counts"]').textContent, '+2−5');
    assert.ok($('#code .row[data-line="10"]').classList.contains('changed'), 'a real change stays one');
    assert.equal($('#ignore-whitespace').getAttribute('aria-checked'), 'true', 'the Settings switch follows the key');
    assert.deepEqual(postedView(page).at(-1), { ignoreWhitespace: true }, 'kept by the server');
    await key('i');
    assert.ok(reindented(), 'i again: changed');
  },
  {},
  '',
  withReindentedLine,
);

/** Side by side's rows: "10|11" old|new numbers, "−9|·" a removed line beside nothing, "R6" a fold, "⋯" a gap */

pageTest(
  'side by side (l, on by default) puts each removed line beside what replaced it, in both views',
  async (page) => {
    assert.ok($$('#code .srow').length > 0, 'on by default');
    await key('l');
    assert.equal($$('#code .srow').length, 0, 'l turns it off');
    assert.deepEqual(postedView(page).at(-1), { sideBySide: false });
    await key('l');
    assert.equal($('#side-by-side').getAttribute('aria-checked'), 'true', 'the Settings switch follows the key');
    assert.deepEqual(postedView(page).at(-1), { sideBySide: true }, 'kept by the server');
    // unchanged lines on both sides, numbered on each; the old query sits apart from the new one, past the log fold
    assert.deepEqual(splitRows(), [
      '⋯',
      'R6',
      '−9|·',
      'R9',
      '·|10',
      '10|11',
      '11|12',
      '12|13',
      '⋯',
      '14|15',
      '15|16',
      '16|17',
      '−17|·',
      '−18|·',
      '−19|·',
      '−20|·',
      '21|18',
      '22|19',
      '23|20',
      '⋯',
    ]);
    // a fold's pill sits on the new side, over the code it quotes; the old side says what it folds
    const foldHalves = (row: Element) =>
      [...row.children].map((half) => (half.classList.contains('none') ? '·' : half.textContent!.trim()));
    assert.deepEqual($$('#code .region > .srow.pill-row').map(foldHalves), [
      ['6guard1 guard → throw Error (3 lines)', '63 lines folded'],
      ['9logginglog.info — "finding orders"', '·'],
    ]);
    assert.ok($$('#code .region .pill-row > .left .pill').length === 0, 'no pill on the old side');
    // hidden lines: the count on each half, and each side's own lines in its tooltip
    assert.deepEqual(
      $$('#code .gap-row').map((row) =>
        [...row.children].map((half) => half.textContent!.trim() + ' · ' + (half as HTMLElement).dataset.tip),
      ),
      [
        ['5 hidden lines · lines 1–5', '5 hidden lines · lines 1–5'],
        ['1 hidden line · lines 14', '1 hidden line · lines 13'],
        ['7 hidden lines · lines 21–27', '7 hidden lines · lines 24–30'],
      ],
    );
    await click($('#code .region > .srow.pill-row > .left'));
    assert.ok($('#code .region[data-cat="guard"]').classList.contains('open'), 'either half opens the fold');
    await click($('#code .region > .srow.pill-row > .left'));
    // a lookup by line finds the new side
    assert.ok($('#code .row[data-line="11"]').classList.contains('right'));
    assert.equal($$('[data-part="code-pane"] [data-part="ruler"]').length, 0, 'no overview ruler');
    const removed = $('#show-removed') as HTMLButtonElement;
    assert.ok(removed.disabled, 'the removed lines are its left side');
    assert.equal(removed.getAttribute('aria-checked'), 'true');
    await key('x');
    assert.equal($$('#code .half.removed').length, 5, 'x leaves them');
    await key('x');
    // word diff, on by default
    assert.deepEqual(
      $$('#code .half.right[data-line="10"] .w-add').map((word) => word.textContent),
      ['and deleted = 0'],
    );
    await key('v');
    await key('j');
    assert.ok($('[data-part="unit-code"] .code').classList.contains('split'), 'the Summary tab too');
    assert.ok($$('[data-part="unit-code"] .srow').length > 0);
    assert.equal($$('[data-card="unit-card"] [data-part="ruler"]').length, 0);
    await key('l');
    assert.equal($$('[data-part="unit-code"] .srow').length, 0, 'l works on the Summary tab');
    assert.deepEqual(postedView(page).at(-1), { sideBySide: false });
  },
  // the viewer's own default, not the harness's
  { sideBySide: undefined },
);

/** Selects from the start of one row to the first character of another, as a drag would. */

pageTest(
  'side by side: an Ask selection takes the lines of the side it started on, and only that side shows it',
  async (page) => {
    page.ask = { listening: true, questions: [] };
    await key('l');
    await key('\\');
    const half = (side: string, line: number) => $('#code .half.' + side + '[data-line="' + line + '"]');
    // from the old side of line 11 to the old side of line 12: the new side of 12 is in between in the markup
    await selectRows(half('left', 11), half('left', 12));
    assert.equal($('#ask-chips').textContent, 'orders.tssrc/orders.ts:11–12');
    assert.ok(half('left', 11).classList.contains('ask-sel'));
    assert.ok(!half('right', 11).classList.contains('ask-sel'), "the unchanged line's other half isn't tinted");
    // and the other way round
    await selectRows(half('right', 11), half('right', 12));
    assert.equal($('#ask-chips').textContent, 'orders.tssrc/orders.ts:11–12');
    assert.ok(half('right', 12).classList.contains('ask-sel'));
    assert.ok(!half('left', 12).classList.contains('ask-sel'));
    await type($('#ask-input'), 'why?');
    await click($('#ask-send'));
    const sent = page.requests.find((request) => request.method === 'POST' && request.path === '/api/ask')!;
    const body = sent.body as { selection: { lines: { n: number; side: string }[] } };
    assert.deepEqual(
      body.selection.lines.map((line) => line.side + line.n),
      ['new11', 'new12'],
    );
  },
);

/** The overview ruler's ticks: "add N9" a run of changes from line 9, "del O17" removed lines, "bug N10" a concern */

pageTest('the ruler ticks the changes by row; a click opens the fold around one and flashes it', async () => {
  // the changed log line (9) is folded: its tick sits at the fold's pill, one run with line 10
  assert.deepEqual(ticks(), ['del O9', 'add N9', 'del O17']);
  const tick = $$('[data-part="code-pane"] [data-part="ruler"] [data-part="tick"]')[1];
  // rows: ⋯ R6 −9 R9 10 … (20 on screen): the run is rows 3–4
  assert.equal(tick.style.top, (3 / 20) * 100 + '%');
  assert.equal(tick.style.height, (2 / 20) * 100 + '%');
  await click(tick);
  assert.ok($('#code .row[data-line="9"]').closest('.region')!.classList.contains('open'));
  assert.ok($('#code .row[data-line="9"]').classList.contains('flash'));
});

pageTest("a unit's ruler ticks its open concerns too; a dismissed one drops off", async () => {
  await key('v');
  await key('j');
  assert.deepEqual(ticks('[data-card="unit-card"]'), ['del O9', 'add N9', 'bug N10']);
  // only a concern's tick takes the concern color
  assert.deepEqual(
    $$('[data-card="unit-card"] [data-part="ruler"] [data-part="tick"]:not([data-kind="add"], [data-kind="del"])').map(
      (tick) => tick.dataset.label,
    ),
    ['N10'],
  );
  await click($('[data-part="sum-inner"] [data-part="vbtn"][data-mark="dismissed"]'));
  assert.deepEqual(ticks('[data-card="unit-card"]'), ['del O9', 'add N9']);
});

pageTest('hide tests: t shows the test file, and hiding it again leaves it', async () => {
  await key('t');
  assert.deepEqual(treeFiles(), ['orders.test.ts', 'orders.ts']);
  await click($$('#tree [data-part="file"]').find((file) => file.textContent!.includes('orders.test.ts'))!);
  assert.equal($('[data-part="tab"][data-active] [data-part="tab-name"]').textContent, 'orders.test.ts');
  await key('t');
  assert.deepEqual(treeFiles(), ['orders.ts']);
  assert.equal(
    $('[data-part="tab"][data-active] [data-part="tab-name"]').textContent,
    'orders.ts',
    'the open test file gives way',
  );
});

test('a viewed mark is kept by the server, and comes back with the review', async () => {
  const page = await open();
  let saved = '';
  try {
    await key('m');
    assert.ok($('#tree [data-part="file"]').hasAttribute('data-viewed'));
    assert.equal($('#nav [data-part="progress-count"]').textContent, '1 of 1');
    const [tick] = postedMarks(page) as { list: string; key: string; on: boolean }[];
    assert.equal(tick.list, 'files');
    assert.match(tick.key, /^src\/orders\.ts@/);
    assert.equal(tick.on, true);
    saved = tick.key;
    assert.equal(localStorage.getItem('lens.viewedFiles'), null, 'not in the browser');

    await key('m');
    assert.deepEqual(postedMarks(page).at(-1), { list: 'files', key: saved, on: false });
  } finally {
    await close();
  }
  await open({}, '', '', withMarks({ files: [saved] }));
  try {
    assert.ok($('#tree [data-part="file"]').hasAttribute('data-viewed'));
  } finally {
    await close();
  }
});

test('↻ takes the marks the review has now: another branch is another review', async () => {
  await open();
  try {
    await key('m');
    assert.ok($('#tree [data-part="file"]').hasAttribute('data-viewed'));
    // the refresh's payload has no marks: the review checked out now has none
    await click($('#refresh'));
    assert.ok(!$('#tree [data-part="file"]').hasAttribute('data-viewed'));
  } finally {
    await close();
  }
});

pageTest(
  'a file viewed before its code changed says so, until it is viewed again',
  async () => {
    const box = () => $('#tree [data-part="file"] [data-part="viewed-box"]');
    assert.equal(box().getAttribute('aria-checked'), 'false', 'not viewed: the code is new');
    assert.ok(box().hasAttribute('data-changed'));
    assert.match($('#tree [data-part="file"]').getAttribute('data-tip')!, /changed since you viewed it/);
    assert.equal($('#nav [data-part="progress-count"]').textContent, '0 of 1');
    assert.equal($('#nav [data-part="legend"][data-changed]').textContent, '1 changed since viewed');

    // its folder: each file viewed, one changed since: the dot, not the tick
    const folder = () => $('#tree [data-part="dir"]');
    assert.ok(folder().dataset.through === 'changed');
    assert.match(folder().getAttribute('data-tip')!, /a file changed since you viewed it/);

    await key('m');
    assert.equal(box().getAttribute('aria-checked'), 'true');
    assert.ok(!box().hasAttribute('data-changed'));
    assert.equal($$('#nav [data-part="legend"][data-changed]').length, 0);
    assert.ok(folder().dataset.through === 'done', 'every file in it viewed: the tick');
    await key('m');
    assert.ok(!box().hasAttribute('data-changed'), 'unticked now: never viewed, as far as it shows');
    assert.ok(folder().dataset.through !== 'done' && folder().dataset.through !== 'changed');
    await key('t');
    await key('m');
    assert.ok(folder().dataset.through !== 'done', 'the test file shows now, and is not viewed');
  },
  {},
  '',
  () => withMarks({ files: ['src/orders.ts@old'] }),
);

test('a change reviewed before its code changed says so in the Summary list', async () => {
  const unit = payload.summary!.units.find((candidate) => candidate.name === 'findOrders')!;
  await open({}, '', '', withMarks({ units: [unit.id + '@old'] }));
  try {
    await key('v');
    const item = $$('[data-part="inbox-card"]').find(
      (candidate) => candidate.querySelector('[data-part="caption-unit"]')!.textContent === 'findOrders',
    )!;
    assert.ok(item.textContent!.includes('changed since you read it'));
  } finally {
    await close();
  }
});

pageTest('the review pill marks the file viewed and opens the next one, stopping at the ends of the tree', async () => {
  const pill = () => $('#review-next').textContent!.trim();
  const open = () => $('[data-part="tab"][data-active] [data-part="tab-name"]').textContent;
  const prev = () => $('#review-prev') as HTMLButtonElement;
  await key('t'); // the test file shows too, first in the tree: orders.ts is now the last file
  assert.equal($('#nav [data-part="progress-count"]').textContent, '0 of 2');
  assert.equal(pill(), 'Mark viewed', 'the last file: nothing after it to open');
  await key('j');
  assert.equal(open(), 'orders.ts', 'j stops at the last file');
  await click(prev());
  assert.equal(open(), 'orders.test.ts');
  assert.ok(prev().disabled, 'the first file: no Prev');
  await key('k');
  assert.equal(open(), 'orders.test.ts', 'k stops at the first file');
  assert.equal(pill(), 'Viewed · next file');
  await click($('#review-next'));
  assert.equal(open(), 'orders.ts', 'the next file not viewed yet');
  assert.equal($('#nav [data-part="progress-count"]').textContent, '1 of 2');
  assert.equal(pill(), 'Mark viewed');
  await click($('#review-next'));
  assert.equal(pill(), 'All 2 files viewed');
  await click($('#review-undo'));
  await click(prev());
  assert.equal(open(), 'orders.test.ts');
  assert.equal(pill(), 'Viewed', 'already viewed: no mark, Undo and Next instead');
  assert.deepEqual(
    $$('#review-pill button').map((button) => button.textContent!.trim()),
    ['Prev', 'Undo', 'Next'],
  );
});

pageTest('Settings (,) holds the view settings, a page per section of its rail', async (page) => {
  const shownPages = () =>
    $$('#settings-modal [data-part="settings-page"]')
      .filter((page) => !page.hidden)
      .map((page) => page.dataset.page);
  await key(',');
  assert.ok(($('#settings-modal') as HTMLDialogElement).open);
  assert.deepEqual(
    $$('#settings-modal [role="tab"]').map((tab) => tab.textContent),
    ['General', 'Code', 'Summary', 'AI', 'Experimental', 'Debug', 'Config'],
  );
  assert.deepEqual(shownPages(), ['general']);
  await click($('#settings-tab-code'));
  assert.deepEqual(shownPages(), ['code']);
  assert.equal($('#settings-tab-code').getAttribute('aria-selected'), 'true');
  assert.deepEqual(
    $$('[data-page="code"] [data-part="settings-group"] > h3').map((title) => title.textContent),
    ['Folding', 'TypeScript', 'Diff'],
  );
  await click($('#hunks-only'));
  assert.equal($('#hunks-only').getAttribute('aria-checked'), 'false');
  assert.equal($$('#code .row.gap').length, 0, 'the whole file');
  assert.equal($$('#code .w-add').length, 1, 'word diff: the replaced query marks its new words');
  const replacedRows = () => $$('#code .row.replaced').map((row) => row.dataset.line ?? 'O' + row.dataset.old);
  assert.ok(replacedRows().length >= 2, 'the query and the line it replaced: their rows take only the line color');
  assert.ok(
    $$('#code .row.changed').some((row) => !row.classList.contains('replaced')),
    'a whole new line: the text color over it too',
  );
  await click($('#word-diff'));
  assert.equal($('#word-diff').getAttribute('aria-checked'), 'false');
  assert.equal($$('#code .w-add').length, 0);
  assert.deepEqual(replacedRows(), [], 'no pairs without word diff: every change is whole');
  fireEvent.keyDown($('#settings-tab-code'), { key: 'ArrowDown' });
  await settle();
  assert.deepEqual(shownPages(), ['summary'], '↓ moves down the rail');
  ($('#settings-modal') as HTMLDialogElement).close();
  await key(',');
  assert.deepEqual(shownPages(), ['summary'], 'it opens again where it was left');
  ($('#settings-modal') as HTMLDialogElement).close();

  assert.deepEqual(
    [...$('#settings-btn').closest('[data-part="menu"]')!.querySelectorAll('[role="menuitem"]')].map((item) => item.id),
    ['settings-btn', 'keys-btn', 'expand-all', 'collapse-all', 'clear-data', 'end-session'],
    '⋯ holds actions only',
  );
  await key(',');
  assert.equal($('#settings-file').textContent, payload.settingsFile, 'where the settings are kept, whole');
  await click($('#settings-file'));
  assert.ok(
    page.requests.some((request) => request.method === 'POST' && request.path === '/api/settings/reveal'),
    'a click asks the server to show it in Finder or Explorer',
  );
  ($('#settings-modal') as HTMLDialogElement).close();
  await click($('#keys-btn'));
  assert.ok(($('#keys-modal') as HTMLDialogElement).open);
  assert.equal(
    document.activeElement,
    $('#keys-filter'),
    'the filter holds focus, not the ✕: opened by a key, the ✕ would wear the keyboard ring',
  );
});

pageTest("a light theme from the theme menu turns the page light, with the theme's accent", async (page) => {
  assert.equal(document.documentElement.dataset.appearance, 'dark');
  await click($('#theme-github-light'));
  await settle();
  assert.ok(page.requests.some((request) => request.path === '/api/tokens'));
  assert.equal(document.documentElement.dataset.appearance, 'light');
  assert.equal(
    document.documentElement.style.getPropertyValue('--theme-accent'),
    (lightTokens as { accent: string }).accent,
  );
  // the diff's colors are the theme's too; the line colors it doesn't set are VS Code's (tokens.css)
  const root = document.documentElement.style;
  assert.deepEqual(
    ['--diff-add-text-src', '--diff-del-text-src', '--diff-add-line-src'].map((name) => root.getPropertyValue(name)),
    ['#34d05822', '#d73a4922', ''],
  );
  // kept where the server reads it: the next launch's page arrives in this theme
  assert.ok(document.cookie.includes('lens-theme=github-light'));
});

pageTest(
  "tokens from another analysis aren't put under this page's files: it takes that analysis whole",
  async (page) => {
    // another tab refreshed, or the server restarted: its files aren't this page's anymore
    page.tokensAnalysis = 'run:2';
    const firstLine = $('#code .row[data-line]').textContent;
    await click($('#theme-github-light'));
    await settle();
    assert.ok(page.requests.some((request) => request.path === '/api/tokens'));
    assert.ok(
      page.requests.some((request) => request.path === '/api/refresh'),
      'a refresh instead',
    );
    // the stub's refresh answers the dark payload: the light tokens were never applied
    assert.equal(document.documentElement.dataset.appearance, 'dark');
    assert.equal($('#code .row[data-line]').textContent, firstLine);
  },
);

pageTest('Code | Summary is one switch: the picked view is checked, and a click or v moves it', async () => {
  const picked = () => $('#view-switch [aria-checked="true"]').id;
  assert.equal($('#view-switch').getAttribute('role'), 'radiogroup');
  assert.equal(picked(), 'view-code');
  await click($('#view-summary'));
  assert.equal(picked(), 'view-summary');
  await key('v');
  assert.equal(picked(), 'view-code');
});

pageTest('the tree filter offers its clear button only while there is text, and it empties the filter', async () => {
  const files = treeFiles().length;
  assert.equal(document.querySelector('#filter-clear'), null);
  await type($('#file-filter'), 'no such file');
  assert.equal(treeFiles().length, 0);
  await click($('#filter-clear'));
  assert.equal(($('#file-filter') as HTMLInputElement).value, '');
  assert.equal(treeFiles().length, files);
  assert.equal(document.querySelector('#filter-clear'), null);
});

pageTest("a tab closes from its button, which is the design system's icon button", async () => {
  const close = $('#tabbar [data-part="tab"] [data-part="tab-close"]');
  assert.ok(close.getAttribute('aria-label'));
  assert.equal(close.getAttribute('aria-label'), 'Close orders.ts', 'it names the tab it closes');
  await click(close);
  assert.equal($$('#tabbar [data-part="tab"]').length, 0);
});

pageTest('Collapse All closes every folder, and a file opened from its tab opens its folders again', async () => {
  const folder = () => $('#tree [data-part="dir"]');
  assert.equal(folder().getAttribute('aria-expanded'), 'true');
  assert.ok($('#tree [data-dir-files] [data-part="guide"]'), 'an open folder draws its indent guide');
  await click($('#collapse-folders'));
  assert.equal(folder().getAttribute('aria-expanded'), 'false');
  assert.deepEqual(treeFiles(), []);
  await click($('#tabbar [data-part="tab"] [data-part="tab-main"]'));
  assert.equal(folder().getAttribute('aria-expanded'), 'true', 'revealed: its folder opened');
  assert.deepEqual(treeFiles(), ['orders.ts']);
  assert.ok($('#tree [data-part="file"][data-active] [data-part="kind-icon"]'));
});

pageTest('Expand All opens every folder Collapse All closed', async () => {
  const shown = treeFiles();
  await click($('#collapse-folders'));
  assert.deepEqual(treeFiles(), []);
  await click($('#expand-folders'));
  assert.deepEqual(treeFiles(), shown);
  assert.ok($$('#tree [data-part="dir"]').every((dir) => dir.getAttribute('aria-expanded') === 'true'));
});

pageTest('the tabs close as in VS Code: others, to the right, viewed, all', async () => {
  const tabNames = () => $$('#tabbar [data-part="tab-name"]').map((name) => name.textContent);
  const activeTab = () => $('#tabbar [data-part="tab"][data-active] [data-part="tab-name"]').textContent;
  const tab = (name: string) =>
    $$('#tabbar [data-part="tab"]').find((candidate) => candidate.textContent!.includes(name))!;
  const treeFile = (name: string) =>
    $$('#tree [data-part="file"]').find((file) => file.querySelector('[data-part="fname"]')!.textContent === name)!;
  const openBoth = async () => {
    fireEvent.dblClick(treeFile('orders.test.ts'));
    await settle();
    await click(treeFile('orders.ts'));
  };
  const fromMenu = async (name: string, item: string) => {
    fireEvent.contextMenu(tab(name), { button: 2 });
    await settle();
    await click($(item));
  };
  await key('t');
  await openBoth();
  assert.deepEqual(tabNames(), ['orders.ts', 'orders.test.ts']);
  assert.equal(activeTab(), 'orders.ts');

  await fromMenu('orders.test.ts', '#tab-menu-others');
  assert.deepEqual(tabNames(), ['orders.test.ts']);
  assert.equal(activeTab(), 'orders.test.ts', 'the one in front closed: the one kept shows');

  await openBoth();
  assert.deepEqual(tabNames(), ['orders.test.ts', 'orders.ts']);
  await fromMenu('orders.test.ts', '#tab-menu-right');
  assert.deepEqual(tabNames(), ['orders.test.ts']);

  await key('m');
  await fromMenu('orders.test.ts', '#tab-menu-viewed');
  assert.deepEqual(tabNames(), [], 'the viewed file closed');

  await openBoth();
  await fromMenu('orders.ts', '#tab-menu-all');
  assert.deepEqual(tabNames(), []);
});

pageTest("the shortcuts' filter sits above the scrolling keys, not in them", async () => {
  await key('?');
  assert.equal($('[data-part="keys-filter-bar"]').closest('[data-part="modal-body"]'), null);
  assert.ok($('#keys-modal [data-part="modal-body"] [data-part="key-groups"]'));
});

test('a changed binary file is a row of the tree: its status, dimmed, and nothing to open', async () => {
  try {
    await open({}, '', '', { ...payload, binary: [{ file: 'src/logo.png', status: 'modified' }] });
    const row = $('#tree [data-part="file"][data-binary]');
    assert.equal(row.querySelector('[data-part="fname"]')!.firstChild!.textContent, 'logo.png');
    assert.equal(row.querySelector('[data-part="kind"]')!.textContent, 'binary');
    assert.ok(
      row.dataset.status === 'modified' && row.querySelector('[data-part="status-letter"][data-status="modified"]'),
    );
    assert.ok((row as HTMLButtonElement).disabled, "it can't be opened");
    assert.equal(row.getAttribute('data-tip'), 'src/logo.png', 'its path, and only while the name is cut off');
    assert.ok(row.hasAttribute('data-tip-cut'));
    assert.equal(
      $$('#tree [data-part="file"] [data-part="viewed-box"]:not(.placeholder)').length,
      1,
      'no viewed box: it is not a file to read',
    );

    // j / k walk the files that open, and the filter finds the row by its name
    const active = () => $('#tree [data-part="file"][data-active] [data-part="fname"]').textContent;
    const first = active();
    await key('j');
    await key('k');
    assert.equal(active(), first);
    await type($('#file-filter'), 'logo');
    assert.deepEqual(
      $$('#tree [data-part="file"]').map(
        (file) => file.dataset.status === 'modified' && file.hasAttribute('data-binary'),
      ),
      [true],
    );
  } finally {
    await close();
  }
});

pageTest('j / k keep the open file in sight in the tree', async () => {
  await key('t');
  assert.deepEqual(treeFiles(), ['orders.test.ts', 'orders.ts']);
  const scrolled: string[] = [];
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
    if (this.matches('#tree [data-part="file"]'))
      scrolled.push(this.querySelector('[data-part="fname"]')!.textContent!);
  };
  try {
    await key('k');
    assert.deepEqual(scrolled, ['orders.test.ts']);
    await key('j');
    assert.deepEqual(scrolled, ['orders.test.ts', 'orders.ts']);
  } finally {
    HTMLElement.prototype.scrollIntoView = original;
  }
});

pageTest('the code clears the review pill, as the ruler does', async () => {
  assert.ok($('#code').classList.contains('pb-[64px]'));
});

pageTest('removed lines keep their syntax colors, in both views', async () => {
  const colored = (selector: string) => $$(selector).filter((row) => row.querySelector('span[style*="color"]'));
  // the blank one has nothing to color
  const removed = $$('#code .row.removed').filter((row) => row.lastElementChild!.textContent!.trim() !== '');
  assert.equal(removed.length, 4);
  assert.equal(colored('#code .row.removed').length, 4, 'every removed line is highlighted');
  assert.equal(
    removed[0].lastElementChild!.textContent,
    '  const rows = await db.query("select * from orders where user = ?", [userId]);',
  );
  await key('v');
  await key('j');
  assert.ok(colored('[data-part="unit-code"] .row.removed').length > 0, 'the Summary tab too');
});

pageTest("the page's tooltip: a button's shows on hover, after a wait, and leaves with the pointer", async () => {
  const tooltip = () => $('[data-part="tooltip"]');
  const button = $('#search-btn');
  fireEvent.pointerOver(button);
  assert.ok(!tooltip().dataset.open, 'not at once: the pointer may only be passing');
  await pause(400);
  assert.equal(tooltip().dataset.open, 'true');
  assert.equal(tooltip().querySelector('kbd')?.textContent, '⌘', 'its label and the keycap');
  assert.equal(button.getAttribute('aria-describedby'), tooltip().id, 'read out as the title was');

  fireEvent.pointerOut(button, { relatedTarget: document.body });
  assert.ok(!tooltip().dataset.open);
  assert.ok(!button.hasAttribute('aria-describedby'));

  fireEvent.pointerOver($('#ask-btn'));
  assert.equal(tooltip().dataset.open, 'true', 'just after another: at once');
  assert.match(tooltip().textContent!, /^Ask your agent/);
  await key('Escape');
  assert.ok(!tooltip().dataset.open, 'Esc closes it');

  // a tree row's path shows only while its name is cut off, and the page's rows aren't
  fireEvent.pointerOver($('#tree [data-part="file"]'));
  await pause(400);
  assert.ok(!tooltip().dataset.open, 'nothing the row does not already say');
});

pageTest("the editor's ruler is its scrollbar", async () => {
  assert.equal($$('[data-part="code-pane"] [data-part="ruler-thumb"]').length, 1);
  assert.ok(
    $('[data-part="code-pane"] [data-part="code-card"]').style.getPropertyValue('--view-h'),
    'it knows what is in sight',
  );
});

pageTest('wrap lines (z): until set, only side by side wraps; set, it holds for both layouts', async (page) => {
  const code = () => $('#code');
  assert.equal(code().classList.contains('wrap'), false, 'unified scrolls sideways by default');
  assert.equal($('#wrap-lines').getAttribute('aria-checked'), 'false');
  await key('l');
  assert.ok(code().classList.contains('wrap'), 'side by side wraps by default');
  assert.equal($('#wrap-lines').getAttribute('aria-checked'), 'true', 'the switch says what the layout does');
  await key('z');
  assert.equal(code().classList.contains('wrap'), false, 'z: side by side unwrapped');
  assert.deepEqual(postedView(page).at(-1), { wrapLines: false }, 'kept by the server');
  // both halves as wide as the widest line, so the rows stay level
  const widest = Math.max(...payload.files[0].source.split('\n').map((line) => line.length));
  assert.ok(Number(code().style.getPropertyValue('--widest')) >= widest);
  // as VS Code: both halves in sight, each with its own sideways scrollbar, scrolling together
  const bars = $$('[data-part="split-scroll-bar"]');
  assert.deepEqual(
    bars.map((bar) => bar.dataset.side),
    ['left', 'right'],
  );
  bars[1].scrollLeft = 40;
  fireEvent.scroll(bars[1]);
  assert.equal(code().style.getPropertyValue('--scroll-x'), '40px', 'the halves scroll');
  assert.equal(bars[0].scrollLeft, 40, 'together: the other bar follows');
  await key('z');
  await key('l');
  assert.ok(code().classList.contains('wrap'), 'set on: unified wraps too');
  assert.equal(code().style.getPropertyValue('--widest'), '', 'only unwrapped side by side sizes its halves');
  assert.equal($$('[data-part="split-scroll-bar"]').length, 0, 'wrapped: no sideways scrollbars');
});

pageTest('open in editor: offered nowhere until an editor is picked', async (page) => {
  assert.equal($$('#open-in-editor').length, 0, 'no button on the card');
  await rightClick($('#code .row[data-line="10"]'));
  assert.equal($$('#code-menu-editor').length, 0, 'no item in the menu');
  await key('Escape');
  await key('E');
  assert.equal(page.requests.filter((request) => request.path === '/api/editor').length, 0, 'E does nothing');
});

pageTest(
  'open in editor (E): the server opens the file at the selected line, else at its first change',
  async (page) => {
    const opened = () =>
      page.requests.filter((request) => request.path === '/api/editor').map((request) => request.body);
    assert.equal(($('#editor') as HTMLSelectElement).value, 'vscode', 'Settings → General has the pick');
    await click($('#open-in-editor'));
    assert.deepEqual(opened(), [{ editor: 'vscode', file: 'src/orders.ts', line: 9 }], 'the first change');
    await rightClick($('#code .row[data-line="17"]'));
    await click($('#code-menu-editor'));
    assert.deepEqual(opened().at(-1), { editor: 'vscode', file: 'src/orders.ts', line: 17 }, 'the line right-clicked');
    await key('E');
    assert.equal(opened().length, 3);
  },
  { editor: 'vscode' },
);

pageTest(
  'a mode, a link or a submodule is listed in the tree with what changed; a mode with edits tags the code card',
  async () => {
    const row = (name: string) =>
      $$('#tree [data-part="file"]').find((file) =>
        file.querySelector('[data-part="fname"]')!.textContent!.startsWith(name),
      )!;
    assert.equal(row('deploy.sh').querySelector('[data-part="kind"]')!.textContent, 'mode 644 → 755');
    assert.equal(row('config.json').querySelector('[data-part="kind"]')!.textContent, 'symlink → a.json now → b.json');
    assert.ok((row('config.json') as HTMLButtonElement).disabled, 'nothing of it to open');
    assert.equal($('[data-part="code-head"] [data-part="tag"]').textContent, 'mode 644 → 755');
  },
  {},
  '',
  () => ({
    ...payload,
    files: payload.files.map((file) =>
      file.file === 'src/orders.ts' ? { ...file, mode: { from: '644', to: '755' } } : file,
    ),
    special: [
      { file: 'scripts/deploy.sh', status: 'modified', kind: 'mode', detail: '644 → 755' },
      { file: 'config.json', status: 'modified', kind: 'symlink', detail: '→ a.json now → b.json' },
    ],
  }),
);

pageTest('a search hit far along its line scrolls the halves sideways to it (side by side, unwrapped)', async () => {
  await key('l');
  await key('z');
  const rangeRect = Range.prototype.getBoundingClientRect;
  const elementRect = Element.prototype.getBoundingClientRect;
  // on screen: each half 400px wide, the match 1000px along its line
  Range.prototype.getBoundingClientRect = () => ({ left: 1000, right: 1060, width: 60 }) as DOMRect;
  Element.prototype.getBoundingClientRect = () => ({ left: 0, right: 400, width: 400 }) as DOMRect;
  try {
    await key('p', { ctrlKey: true });
    await type($('#search-input'), 'toOrder');
    fireEvent.keyDown($('#search-input'), { key: 'Enter' });
    await settle();
    // a third of the way in
    assert.equal(Math.round(parseFloat($('#code').style.getPropertyValue('--scroll-x'))), 867);
  } finally {
    Range.prototype.getBoundingClientRect = rangeRect;
    Element.prototype.getBoundingClientRect = elementRect;
  }
});

const bars = (root = '#code') => $$(root + ' [data-part="gutter-bar"]');
const barButtons = (root = '#code') => $$(root + ' button[data-part="gutter-bar"]');
const removedRows = (root = '#code') => $$(root + ' .row.removed').map((row) => row.dataset.old);

pageTest(
  'the Editor layout is experimental: off, nothing of it is there, even picked',
  async (page) => {
    assert.equal($('#editor-layout').getAttribute('aria-checked'), 'false');
    assert.equal($$('#layout').length, 0);
    assert.equal(bars().length, 0);
    await key('l');
    assert.deepEqual(postedView(page).at(-1), { sideBySide: true }, 'l is the side by side switch');
    await key('l');
  },
  { inEditor: true },
);

pageTest(
  'Settings → Experimental offers the Editor layout and goes to it; off, the layout before is back',
  async (page) => {
    const before = rows();
    await click($('#editor-layout'));
    assert.deepEqual(postedView(page).at(-1), { editorLayout: true, inEditor: true });
    assert.equal($('#layout [aria-checked="true"]').textContent, 'Editor');
    assert.equal($$('#side-by-side').length, 0, 'the picker stands in for the switch');
    assert.ok(($('#hunks-only') as HTMLButtonElement).disabled);
    assert.ok(($('#show-removed') as HTMLButtonElement).disabled);
    assert.ok(!rows().includes('⋯'), 'the whole file');
    await key('l');
    assert.ok($$('#code .srow').length > 0, 'l: side by side');
    assert.deepEqual(postedView(page).at(-1), { inEditor: false, sideBySide: true });
    await key('l');
    assert.deepEqual(rows(), before, 'l: unified');
    await key('l');
    assert.ok(bars().length > 0, 'l: Editor');
    await click($('#editor-layout'));
    assert.deepEqual(postedView(page).at(-1), { editorLayout: false, inEditor: false });
    assert.deepEqual(rows(), before);
  },
);

pageTest(
  'the Editor layout: the file as it is now, a click in the gutter shows what a change removed',
  async () => {
    assert.deepEqual(removedRows(), []);
    assert.equal($$('#code .row.changed').length, 0, 'no tint');
    assert.equal($$('#code .w-add').length, 0, 'no word marks');
    // the query was replaced, past the log fold; legacyTotal was removed, marked on the line before it
    const query = $('#code .row[data-line="10"] button.gutter-bar.replaced');
    assert.equal(query.getAttribute('aria-expanded'), 'false');
    assert.ok($('#code .row[data-line="17"] button.gutter-bar.removed.below'));
    await click(query);
    assert.deepEqual(removedRows(), ['9']);
    assert.ok($('#code .row[data-line="10"]').classList.contains('changed'));
    assert.deepEqual(
      $$('#code .row[data-line="10"] .w-add').map((word) => word.textContent),
      ['and deleted = 0'],
    );
    await click($('#code .row.removed button.gutter-bar'));
    assert.deepEqual(removedRows(), [], 'its removed line closes it too');
    // x: every change, and back
    await key('x');
    assert.deepEqual(removedRows(), ['9', '17', '18', '19', '20']);
    await key('x');
    assert.deepEqual(removedRows(), []);
    // a tick of a closed removal opens it
    const tick = $$('[data-part="code-card"] [data-part="tick"][data-kind="del"]').at(-1)!;
    assert.equal(tick.dataset.label, 'O17');
    await click(tick);
    assert.deepEqual(removedRows(), ['17', '18', '19', '20']);
    assert.ok($('#code .row[data-old="17"]').classList.contains('landed'));
  },
  { editorLayout: true, inEditor: true },
);

pageTest(
  'the Editor layout: added lines are only marked',
  async () => {
    await click($$('#tree [data-part="file"]').find((row) => row.textContent!.includes('orders.test.ts'))!);
    assert.ok(bars().length > 0);
    assert.equal(barButtons().length, 0);
  },
  { editorLayout: true, inEditor: true, hideTests: false },
);

pageTest(
  "the Editor layout on the Summary tab: a deleted unit's lines show, a change's on a click",
  async () => {
    const unitCode = '[data-part="unit-code"]';
    await key('v');
    await key('j');
    assert.deepEqual(removedRows(unitCode), []);
    await click($(unitCode + ' .row[data-line="10"] button.gutter-bar'));
    assert.deepEqual(removedRows(unitCode), ['9']);
    await key('j');
    assert.deepEqual(removedRows(unitCode), ['17', '18', '19', '20']);
    assert.equal(barButtons(unitCode).length, 0, 'nothing to close them to');
  },
  { editorLayout: true, inEditor: true },
);
