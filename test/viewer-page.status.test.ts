/// <reference types="bun" />
// The viewer page: the status bar, and what the page says about the server and the change.
// The harness is test/fixtures/viewerPage.ts.

import type { ChromeColors, DiffColors } from '../src/cli-app/render/themeColors.ts';
import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { fireEvent } from '@testing-library/dom';
import { renderPage, type ViewerPayload } from '../src/cli-app/render/web/server.ts';
import { noticesThatFit } from '../src/ui/StatusBar.tsx';
import {
  payload,
  lightTokens,
  withMarks,
  findOrdersId,
  open,
  postedView,
  close,
  settle,
  key,
  click,
  type,
  $,
  $$,
  pageTest,
  status,
  REST,
  pause,
  answering,
  usePage,
  type Page,
} from './fixtures/viewerPage.ts';

usePage();

pageTest('the status bar says what is running once it has run a moment, then rests again', async () => {
  assert.deepEqual(status(), REST);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const stub = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    if (String(input).includes('/api/tokens')) await held;
    return stub(input, init);
  }) as typeof fetch;
  await click($('#theme-github-light'));
  assert.deepEqual(status(), REST, 'a quick action never shows');
  assert.equal(($('#theme-github-light') as HTMLButtonElement).disabled, true, 'its control waits at once');
  await pause(220);
  assert.deepEqual(status(), { kind: 'working', label: 'Applying github-light…', detail: '' });
  release();
  await settle();
  await settle();
  assert.deepEqual(status(), REST, 'the page turning light is the confirmation');
  assert.equal(document.documentElement.dataset.appearance, 'light');
});

pageTest("a failed refresh stays in the status bar, with the server's reason, until it's dismissed", async () => {
  const undo = answering((path) =>
    path === '/api/refresh'
      ? new Response(JSON.stringify({ error: "fatal: bad revision 'main...feature'" }), { status: 500 })
      : undefined,
  );
  await key('r');
  await settle();
  const failed = { kind: 'failed', label: 'Refresh failed', detail: "fatal: bad revision 'main...feature'" };
  assert.deepEqual(status(), failed);
  await pause(120);
  assert.deepEqual(status(), failed, "a failure doesn't fade");
  assert.equal(($('#refresh') as HTMLButtonElement).disabled, false, 'refresh can be tried again');
  assert.equal($('#status-dismiss').getAttribute('aria-label'), 'Dismiss');
  assert.equal($$('#status-action').length, 0, 'nothing else to do to it');
  await click($('#status-dismiss'));
  assert.deepEqual(status(), REST);
  // the next action clears a failure too
  await key('r');
  await settle();
  assert.equal(status().kind, 'failed');
  undo();
  await key('r');
  await settle();
  assert.deepEqual(status(), { kind: 'done', label: 'Refreshed', detail: 'nothing changed' });
});

pageTest('a server that stopped shows in the status bar until a request gets through', async () => {
  const undo = answering(() => Promise.reject(new TypeError('fetch failed')));
  await key('r');
  await settle();
  assert.equal(status().kind, 'gone');
  assert.equal(status().label, 'Server stopped');
  assert.equal($('#status-action').textContent, 'Retry');
  await click($('#status-action'));
  await settle();
  assert.equal(status().kind, 'gone', 'still not there');
  undo();
  await click($('#status-action'));
  await settle();
  assert.deepEqual(status(), REST, 'lens is back');
});

pageTest('a refresh says how many files it changed', async () => {
  const edited = structuredClone(payload);
  edited.files[0].source += '\n// edited';
  const undo = answering((path) => (path === '/api/refresh' ? new Response(JSON.stringify(edited)) : undefined));
  await key('r');
  await settle();
  assert.deepEqual(status(), { kind: 'done', label: 'Refreshed', detail: '1 file changed' });
  undo();
});

pageTest('a standing notice shows only while it has something to say, and leads to it', async () => {
  const notices = () => $$('#status-bar [data-part="status-notices"] > *').map((notice) => notice.textContent);
  assert.deepEqual(notices(), []);
  // the agent submitted a summary while the reader was away
  const undo = answering((path) =>
    path === '/api/stamp'
      ? new Response(JSON.stringify({ summary: payload.summary!.stamp! + 1, change: payload.changeStamp }))
      : undefined,
  );
  window.dispatchEvent(new Event('focus'));
  await settle();
  undo();
  assert.deepEqual(notices(), ['New summary waiting']);
  await click($('#status-bar [data-part="status-notice"]'));
  await settle();
  assert.ok($('#summary-pane [data-part="sum-headline"]'), 'the Summary tab, with the summary loaded');
  assert.deepEqual(notices(), []);
  assert.deepEqual(status(), { kind: 'done', label: 'New summary loaded', detail: '' });
});

pageTest("the agent's summary run is the status while it goes: units in, then the final pass", async () => {
  const notices = () => $$('#status-bar [data-part="status-notices"] > *').map((notice) => notice.textContent);
  let building: unknown = { done: 12, total: 30, stage: 'changes', drawings: false, quietMs: 1000 };
  const undo = answering((path) =>
    path === '/api/stamp'
      ? new Response(JSON.stringify({ summary: payload.summary!.stamp, change: payload.changeStamp, building }))
      : undefined,
  );
  window.dispatchEvent(new Event('focus'));
  await settle();
  const writing = (detail: string) => ({ kind: 'working', label: 'Agent writing summary…', detail });
  assert.deepEqual(status(), writing('12 of 30 units'));
  assert.deepEqual(notices(), [], 'said once: not a notice as well');
  assert.equal($$('#status [data-part="status-item"]')[0].tagName, 'SPAN', "the reader's own agent: no run to show");
  building = { done: 30, total: 30, stage: 'story', drawings: false, quietMs: 1000 };
  window.dispatchEvent(new Event('focus'));
  await settle();
  assert.deepEqual(status(), writing('writing the story'));
  building = null;
  window.dispatchEvent(new Event('focus'));
  await settle();
  undo();
  assert.notEqual(status().label, 'Agent writing summary…', 'the run is done');
});

pageTest("a run's writes along the way aren't a new summary waiting: its end is", async () => {
  const notices = () => $$('#status-bar [data-part="status-notices"] > *').map((notice) => notice.textContent);
  const writing = { kind: 'working', label: 'Agent writing summary…', detail: '12 of 30 units' };
  let building: unknown = { done: 12, total: 30, stage: 'changes', drawings: false, quietMs: 1000 };
  // a submit merged into summary.json while the run goes on
  const undo = answering((path) =>
    path === '/api/stamp'
      ? new Response(JSON.stringify({ summary: payload.summary!.stamp! + 1, change: payload.changeStamp, building }))
      : undefined,
  );
  window.dispatchEvent(new Event('focus'));
  await settle();
  assert.deepEqual(notices(), [], 'the Code view: nothing waits yet');
  assert.equal($$('#summary-dot').length, 0);
  assert.deepEqual(status(), writing);
  // the Summary tab takes the write as it lands, and the run stays the status
  await click($('#view-summary'));
  await settle();
  assert.ok($('#summary-pane [data-part="sum-headline"]'));
  assert.deepEqual(status(), writing, 'no "New summary loaded" mid-run');
  await click($('#view-code'));
  await settle();
  window.dispatchEvent(new Event('focus'));
  await settle();
  assert.deepEqual(notices(), []);
  building = null;
  window.dispatchEvent(new Event('focus'));
  await settle();
  undo();
  assert.deepEqual(notices(), ['New summary waiting'], 'the run is done');
});

test("a run going over a written overview is only the status bar's, and a stalled one goes back to saying what to run", async () => {
  const summary = payload.summary!;
  const data: ViewerPayload = {
    ...payload,
    summary: { ...summary, overview: { what: 'x', title: null, stale: true } },
  };
  await open({}, '', '', data);
  try {
    let quietMs = 1000;
    const undo = answering((path) =>
      path === '/api/stamp'
        ? new Response(
            JSON.stringify({
              summary: summary.stamp,
              change: payload.changeStamp,
              building: { done: 3, total: 61, stage: 'changes', drawings: false, quietMs },
            }),
          )
        : undefined,
    );
    await key('v');
    window.dispatchEvent(new Event('focus'));
    await settle();
    assert.equal($$('#summary-pane [data-part="run-progress"]').length, 0, 'the overview stays as it is');
    assert.match($('#status-bar').textContent!, /Agent writing summary…3 of 61 units/);
    assert.equal($$('#summary-pane [data-part="sum-note"][data-stale]').length, 0, "it's being written: no command");
    quietMs = 60 * 60 * 1000;
    window.dispatchEvent(new Event('focus'));
    await settle();
    undo();
    assert.equal($$('#summary-pane [data-part="run-progress"]').length, 0);
    assert.ok($('#summary-pane [data-part="sum-note"][data-stale]'));
  } finally {
    await close();
  }
});

pageTest("a run with no write for a long time says that, and doesn't say an agent is writing", async () => {
  const notices = () => $$('#status-bar [data-part="status-notices"] > *').map((notice) => notice.textContent);
  const building = { done: 3, total: 61, stage: 'changes', drawings: false, quietMs: 2 * 60 * 60 * 1000 };
  const undo = answering((path) =>
    path === '/api/stamp'
      ? new Response(JSON.stringify({ summary: payload.summary!.stamp, change: payload.changeStamp, building }))
      : undefined,
  );
  window.dispatchEvent(new Event('focus'));
  await settle();
  undo();
  assert.deepEqual(notices(), ['Summary unfinished · 3 of 61 units · last write 2 h ago']);
  assert.notEqual(status().label, 'Agent writing summary…');
});

test("a first run: the page opened before any summary, and shows the agent's run and then its summary", async () => {
  const summary = payload.summary!;
  const fresh: ViewerPayload = {
    ...payload,
    summary: { ...summary, stamp: null, units: summary.units.map((unit) => ({ ...unit, summary: null })) },
  };
  await open({}, '', '', fresh);
  try {
    const notices = () => $$('#status-bar [data-part="status-notices"] > *').map((notice) => notice.textContent);
    let stamp: unknown = {
      summary: null,
      change: payload.changeStamp,
      building: { done: 0, total: 2, stage: 'changes', drawings: true, quietMs: 5000 },
    };
    const undo = answering((path) => (path === '/api/stamp' ? new Response(JSON.stringify(stamp)) : undefined));
    window.dispatchEvent(new Event('focus'));
    await settle();
    assert.deepEqual(notices(), []);
    assert.match($('#status-bar').textContent!, /Agent writing summary…0 of 2 units/);
    // the page says where the run is, and doesn't ask for what is already running
    await click($('#view-summary'));
    await settle();
    const run = $('#summary-pane [data-part="run-progress"]');
    assert.ok(run, 'the overview shows the run');
    assert.match(run.textContent!, /Your agent is writing this/);
    assert.match(run.textContent!, /last write 5 s ago/);
    assert.deepEqual(
      $$('#summary-pane [data-part="run-step"]').map((step) => [step.textContent, step.dataset.active !== undefined]),
      [
        ['Changes 0 of 2', true],
        ['Story', false],
        ['Drawings', false],
      ],
    );
    assert.equal($$('#no-summary').length, 0, 'no command to run');
    await key('j');
    await settle();
    assert.match($('#summary-pane [data-part="sum-note"]').textContent!, /^On its way: your agent is writing/);
    await key('g');
    await key('v');
    await settle();
    // the first submit: summary.json is there now, where there was none
    stamp = { summary: summary.stamp, change: payload.changeStamp, building: null };
    window.dispatchEvent(new Event('focus'));
    await settle();
    undo();
    assert.deepEqual(notices(), ['New summary waiting']);
    await click($('#status-bar [data-part="status-notice"]'));
    await settle();
    assert.ok($('#summary-pane [data-part="sum-headline"]'), 'the Summary tab, with the summary loaded');
  } finally {
    await close();
  }
});

pageTest('the stamp poll is what notices a stopped server is back', async () => {
  const undo = answering(() => Promise.reject(new TypeError('fetch failed')));
  window.dispatchEvent(new Event('focus'));
  await settle();
  assert.equal(status().label, 'Server stopped');
  undo();
  window.dispatchEvent(new Event('focus'));
  await settle();
  assert.deepEqual(status(), REST, 'the next poll got through, with no click');
});

test('a PR diffed against a guessed base says so, and one with its own base says nothing', async () => {
  const notices = () => $$('#status-bar [data-part="status-notices"] > *').map((notice) => notice.textContent);
  await open({}, '', '', { ...payload, label: 'a/b#7', guessedBase: 'main' });
  try {
    assert.deepEqual(notices(), ['PR base unknown · diffed against main']);
  } finally {
    await close();
  }
  await open({}, '', '', { ...payload, label: 'a/b#7', guessedBase: null });
  try {
    assert.deepEqual(notices(), []);
  } finally {
    await close();
  }
});

test('problems in .lens.json show as a notice, and a click opens Settings on the list of them', async () => {
  const notices = () => $$('#status-bar [data-part="status-notices"] > *');
  const configProblems = [
    { file: '.lens.json', path: 'folds.loging', message: 'no rule makes "loging" regions' },
    { file: '.lens.json', path: 'foldLevel', message: 'must be a whole number from -1 (fold nothing) to 3, not 7' },
  ];
  await open({}, '', '', { ...payload, configProblems });
  try {
    assert.deepEqual(
      notices().map((notice) => notice.textContent),
      ['.lens.json: 2 problems'],
    );
    await click(notices()[0]);
    assert.ok(($('#settings-modal') as HTMLDialogElement).open);
    assert.deepEqual(
      $$('#settings-modal [data-part="config-problem"]').map((problem) => problem.textContent),
      ['folds.loging', 'foldLevel'],
    );
    assert.equal($('#settings-tab-config').getAttribute('aria-selected'), 'true', 'on the Config page');
    assert.equal($('[data-part="settings-page"][data-page="config"]').hidden, false);
  } finally {
    await close();
  }
  assert.deepEqual(payload.configProblems, [], "the fixture's config has none");
});

pageTest(
  'the Config page says what folds and why, each category with its own patterns, in a one-line foot',
  async (page) => {
    await key(',');
    await click($('#settings-tab-config'));
    const config = $('[data-part="settings-page"][data-page="config"]');
    assert.match(
      $('[data-part="config-lead"]').textContent!,
      /^Fold level 1\d+ of \d+ categories fold: those scored 1 or lower\.$/,
    );
    const state = (category: string) =>
      config.querySelector(`[data-category="${category}"] [data-part="config-state"]`)!.textContent;
    assert.equal(state('import'), 'Folds');
    const logging = config.querySelector('[data-category="logging"]')!;
    assert.match(logging.textContent!, /calls on/, "logging's call patterns sit with it");
    // a long list shows its first few, and the rest on a click
    const methods = logging.querySelectorAll('[data-part="config-chips"]')[1];
    const more = methods.querySelector<HTMLButtonElement>('[data-part="config-more"]')!;
    assert.match(more.textContent!, /^\+\d+ more$/);
    await click(more);
    assert.equal(methods.querySelectorAll('[data-part="config-more"]').length, 0);

    const foot = $('[data-part="config-foot"]');
    if (payload.configSource) {
      assert.match(foot.textContent!, /^Defaults \+.*\.lens\.json·edit it, then r to reload$/);
      await click($('#config-source'));
      assert.ok(page.requests.some((request) => request.method === 'POST' && request.path === '/api/config/reveal'));
    } else {
      assert.equal(foot.textContent, 'Built-in defaults · no .lens.json here');
    }
  },
);

pageTest(
  'code that changed on disk shows as a notice: undoing the change takes it back, a click refreshes',
  async () => {
    const notices = () => $$('#status-bar [data-part="status-notices"] > *').map((notice) => notice.textContent);
    assert.ok(payload.changeStamp, 'a diff has a fingerprint');
    let change = 'the fingerprint after an edit';
    const undo = answering((path) =>
      path === '/api/stamp' ? new Response(JSON.stringify({ summary: payload.summary!.stamp, change })) : undefined,
    );
    // the page asks when its window gets the focus, as it does every few seconds while in sight
    window.dispatchEvent(new Event('focus'));
    await settle();
    assert.deepEqual(notices(), ['Code changed on disk'], 'the click refreshes: its tooltip says so');
    change = payload.changeStamp!; // the edit was undone
    window.dispatchEvent(new Event('focus'));
    await settle();
    assert.deepEqual(notices(), [], 'the notice is only there while it is true');
    change = 'the fingerprint after another edit';
    window.dispatchEvent(new Event('focus'));
    await settle();
    undo();
    await click($('#status-bar [data-part="status-notice"]'));
    await settle();
    assert.deepEqual(notices(), []);
    assert.deepEqual(status(), { kind: 'done', label: 'Refreshed', detail: 'nothing changed' });
  },
);

pageTest('a refresh brings the newest summary: none is left waiting', async () => {
  const notices = () => $$('#status-bar [data-part="status-notices"] > *').map((notice) => notice.textContent);
  const undo = answering((path) =>
    path === '/api/stamp'
      ? new Response(JSON.stringify({ summary: payload.summary!.stamp! + 1, change: payload.changeStamp }))
      : undefined,
  );
  window.dispatchEvent(new Event('focus'));
  await settle();
  undo();
  assert.deepEqual(notices(), ['New summary waiting']);
  await key('r');
  await settle();
  assert.deepEqual(notices(), []);
  assert.equal(document.querySelector('#summary-dot'), null);
});

test("the page the server sends carries its theme's colors on <html>, before any script runs", () => {
  const light = lightTokens as {
    fg: string;
    bg: string;
    accent: string;
    diff: DiffColors & { addText: string; delText: string };
    chrome: ChromeColors;
  };
  const html = renderPage('<html lang="en"/*__LENS_ROOT__*/><script>/*__LENS_DATA__*/</script>', {
    ...payload,
    ...{ fg: light.fg, bg: light.bg, accent: light.accent, diff: light.diff, chrome: light.chrome },
  });
  assert.equal(light.diff.addText, '#34d05822', "github-light's own, with its alpha");
  assert.ok(
    html.startsWith(
      `<html lang="en" data-appearance="light" style="--code-fg:${light.fg};--code-bg:${light.bg};--theme-accent:${light.accent}` +
        `;--diff-add-text-src:${light.diff.addText};--diff-del-text-src:${light.diff.delText}` +
        `;--bg-src:${light.chrome.bg};--raised-src:${light.chrome.raised}`,
    ),
  );
  assert.match(html, /;--mod-src:#005cc5ff">/, "the theme's chrome colors follow, the ones it sets");
  assert.doesNotMatch(html, /--shadow-src/, 'none for one it leaves to lens');
  assert.ok(renderPage('<html/*__LENS_ROOT__*/>', payload).startsWith('<html data-appearance="dark"'));
});

test('the page the server sends is at the UI size, so it arrives at it instead of jumping to it', () => {
  assert.match(renderPage('<html/*__LENS_ROOT__*/>', payload, 125), /;zoom:1.25;--ui-zoom:1.25">$/);
  assert.doesNotMatch(renderPage('<html/*__LENS_ROOT__*/>', payload, 100), /zoom/, 'nothing at the default');
  assert.doesNotMatch(renderPage('<html/*__LENS_ROOT__*/>', payload, 37), /zoom/, 'nor for a size with no step');
});

pageTest(
  '/ shows a collapsed sidebar, remembers it, and focuses the filter',
  async (page) => {
    assert.equal($('#nav').style.display, 'none');
    await key('/');
    assert.equal($('#nav').style.display, '');
    assert.deepEqual(postedView(page).at(-1), { navCollapsed: false });
    assert.equal(document.activeElement, $('#file-filter'));
  },
  { navCollapsed: true },
);

pageTest('? opens every shortcut on one page, in groups, the view the reader is in first', async () => {
  await key('?');
  assert.ok(($('#keys-modal') as HTMLDialogElement).open);
  assert.equal(document.activeElement, $('#keys-filter'), 'what is typed next filters');
  const groups = () =>
    $$('#keys-modal [data-part="key-group"]').map(
      (group) => group.dataset.group + (group.hasAttribute('data-here') ? '*' : ''),
    );
  const rows = () =>
    $$('#keys-modal [data-part="key-row"]').map(
      (row) => row.querySelector('[data-part="key-combos"]')!.textContent + ' ' + row.firstElementChild!.textContent,
    );
  assert.deepEqual(groups(), ['code*', 'find', 'views', 'code-display', 'diff-display', 'actions', 'summary']);
  // each key its own keycap: ⌘P is ⌘ and P
  const search = $$('#keys-modal [data-part="key-row"]').find((row) => row.textContent!.includes('Search in files'))!;
  assert.deepEqual(
    [...search.querySelectorAll('kbd')].map((cap) => cap.textContent),
    ['⌘', 'P', 'Ctrl', 'P'],
  );
  // a capital letter is drawn with its shift
  const nextNote = $$('#keys-modal [data-part="key-row"]').find((row) => row.textContent!.includes('Next note'))!;
  assert.deepEqual(
    [...nextNote.querySelectorAll('kbd')].map((cap) => cap.textContent),
    ['⇧', 'N'],
  );
  const jk = $$('#keys-modal [data-part="key-row"]').find((row) => row.textContent!.includes('Next / previous file'))!;
  assert.equal(jk.querySelectorAll('[data-part="key-combos"]').length, 1, 'j and k share one cell');

  // a key finds itself, not every action with that letter in it
  await type($('#keys-filter'), 'j');
  assert.deepEqual(rows(), ['j/k Next / previous file', 'j/k Next / previous changeinto a folded flow too']);
  await type($('#keys-filter'), 'word');
  assert.deepEqual(rows(), ['d Word diff']);
  assert.deepEqual(groups(), ['diff-display']);
  await type($('#keys-filter'), 'nothing like it');
  assert.equal($('#keys-modal .no-match')?.textContent, 'no shortcut matches');

  ($('#keys-modal') as HTMLDialogElement).close();
  await settle();
  assert.equal(($('#keys-filter') as HTMLInputElement).value, '', 'closing clears the filter');
});

pageTest('search lists where a name is defined, then its usages; Enter jumps, even into a hidden stretch', async () => {
  await key('p', { ctrlKey: true });
  assert.ok(($('#search-modal') as HTMLDialogElement).open);
  await type($('#search-input'), 'toOrder');
  assert.deepEqual(
    $$('#search-results > div').map((row) => row.textContent),
    [
      'Defined at1',
      '14function toOrder(row: any): Order {function · src/orders.ts',
      'Morders.tssrc1',
      '11return rows.map(toOrder);',
    ],
    'the declaring line is a definition, not also a usage',
  );
  assert.deepEqual(
    $$('#search-results .search-match').map((match) => match.textContent),
    ['toOrder', 'toOrder'],
    'each hit marks its match',
  );
  assert.equal($('[data-part="search-count"]').textContent, '2 matches in 1 file');
  await click($('#search-word'));
  assert.equal($('#search-word').getAttribute('aria-pressed'), 'true', 'word is a toggle in the query');
  fireEvent.keyDown($('#search-input'), { key: 'Enter' });
  await settle();
  assert.ok(!($('#search-modal') as HTMLDialogElement).open);
  assert.ok($('#code .row[data-line="14"]').classList.contains('flash'), 'line 14 was hidden: its stretch opened');
});

pageTest('⌘⇧P finds a file by its path, its name first; ↵ opens it, and ⌘P comes back to that mode', async () => {
  await key('p', { ctrlKey: true, shiftKey: true });
  assert.ok(($('#search-modal') as HTMLDialogElement).open);
  assert.equal($('#search-mode-files').getAttribute('aria-checked'), 'true');
  assert.equal($$('#search-word').length, 0, 'word and case are for the code');
  await type($('#search-input'), 'orders');
  assert.deepEqual(
    $$('#search-results [data-path]').map((row) => row.textContent),
    ['Morders.tssrc'],
    'hide tests leaves the test file out',
  );
  ($('#search-modal') as HTMLDialogElement).close();
  await key('t');
  await key('p', { ctrlKey: true, shiftKey: true });
  assert.deepEqual(
    $$('#search-results [data-path]').map((row) => row.textContent),
    ['Morders.test.tssrc', 'Morders.tssrc'],
    "both names hold it: the files' order",
  );
  await type($('#search-input'), 'ordtest');
  assert.deepEqual(
    $$('#search-results [data-path] .text-accent').map((mark) => mark.textContent),
    ['ord', 'test'],
    'fuzzy: the characters in order, each run marked',
  );
  await type($('#search-input'), 'TEST');
  assert.deepEqual(
    $$('#search-results [data-path]').map((row) => row.textContent),
    ['Morders.test.tssrc'],
    'any case',
  );
  fireEvent.keyDown($('#search-input'), { key: 'Enter' });
  await settle();
  assert.ok(!($('#search-modal') as HTMLDialogElement).open);
  assert.equal($('[data-part="tab"][data-active] [data-part="tab-name"]').textContent, 'orders.test.ts');

  await key('p', { ctrlKey: true });
  assert.equal($('#search-mode-files').getAttribute('aria-checked'), 'true', 'the palette opens as it was left');
  await click($('#search-mode-text'));
  assert.ok($('#search-word'), 'back to the code');
  assert.ok($$('#search-results [data-part="search-hit"]').length > 0);
});

pageTest('↑ and ↓ keep the selected search hit in sight', async () => {
  await key('p', { ctrlKey: true });
  await type($('#search-input'), 'order');
  const scrolled: HTMLElement[] = [];
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
    scrolled.push(this);
  };
  try {
    fireEvent.keyDown($('#search-input'), { key: 'ArrowDown' });
    await settle();
    assert.equal(scrolled.at(-1), $('[data-part="search-hit"][data-selected]'));
  } finally {
    HTMLElement.prototype.scrollIntoView = original;
  }
});

pageTest('the row a jump lands on stays marked after the flash, until the next jump', async () => {
  const landed = () => $$('#code .row.landed').map((row) => row.dataset.line ?? '−' + row.dataset.old);
  await key('p', { ctrlKey: true });
  await type($('#search-input'), 'toOrder');
  fireEvent.keyDown($('#search-input'), { key: 'Enter' });
  await settle();
  assert.deepEqual(landed(), ['14']);
  await key('e'); // the rows re-render: the mark is state, so it stays
  assert.deepEqual(landed(), ['14']);
  await click($$('[data-part="code-pane"] [data-part="ruler"] [data-part="tick"]')[0]);
  assert.deepEqual(landed(), ['−9'], 'a ruler jump moves it');
  await key('v');
  await key('j');
  assert.equal(
    $$('[data-part="unit-code"] .row.landed').length,
    1,
    'the unit shows the same file: the mark is there too',
  );
  await click($('.cite'));
  assert.equal($$('[data-part="unit-code"] .row.landed').length, 1, 'a cite moves it');
});

pageTest('tabs: a double-click keeps a tab, w closes the active one, and a refresh keeps them', async (page) => {
  await key('t');
  fireEvent.dblClick($$('#tree [data-part="file"]').find((file) => file.textContent!.includes('orders.test.ts'))!);
  await settle();
  assert.deepEqual(
    $$('[data-part="tab"] [data-part="tab-name"]').map((tab) => tab.textContent),
    ['orders.ts', 'orders.test.ts'],
  );
  await click($('#refresh'));
  await settle();
  assert.ok(page.requests.some((request) => request.path === '/api/refresh'));
  assert.deepEqual(
    $$('[data-part="tab"] [data-part="tab-name"]').map((tab) => tab.textContent),
    ['orders.ts', 'orders.test.ts'],
  );
  assert.equal($('[data-part="tab"][data-active] [data-part="tab-name"]').textContent, 'orders.test.ts');
  await key('w');
  assert.deepEqual(
    $$('[data-part="tab"] [data-part="tab-name"]').map((tab) => tab.textContent),
    ['orders.ts'],
  );
});

pageTest('a danger menu item has its own hover and focus tints, not the neutral ones', async () => {
  const classes = [...$('#end-session').classList];
  assert.ok(!classes.some((name) => name.endsWith(':bg-hover-bg')));
  assert.equal(classes.filter((name) => name.includes('var(--danger)')).length, 2);
});

pageTest('⏻ end stops the server and leaves a note', async (page) => {
  await click($('#end-session'));
  assert.ok(page.requests.some((request) => request.method === 'POST' && request.path === '/api/shutdown'));
  assert.equal($('[data-part="ended"] h1').textContent, 'Session ended');
  assert.match(
    $('[data-part="ended"]').textContent!,
    /notes are saved: run lens here again/,
    'what was kept, how to come back',
  );
});

pageTest(
  'clear saved data: nothing goes until a kind is ticked, and a cleared summary leaves the Summary tab without it',
  async (page) => {
    await key('v');
    await click($('[data-part="inbox-card"]'));
    assert.equal($('[data-part="sum-headline"]').textContent, 'findOrders skips deleted orders');
    const changedSince = () =>
      $$('[data-part="inbox-card"]').filter((card) => card.textContent!.includes('changed since you read it')).length;
    assert.equal(changedSince(), 1, 'reviewed before its code changed');

    page.clearInfo.kinds.push({
      id: 'marks',
      label: 'Viewed and concern marks',
      unit: ['mark', 'marks'],
      plans: {
        this: { count: 1, paths: ['.lens/marks/diff@main.json'] },
        all: { count: 1, paths: ['.lens/marks/diff@main.json'] },
      },
      warning: null,
    });
    await click($('#clear-data'));
    assert.ok(($('#clear-modal') as HTMLDialogElement).open);
    assert.ok(($('#clear-confirm') as HTMLButtonElement).disabled, 'nothing ticked: nothing to clear');
    assert.equal(
      ($('#clear-scope-summaries') as HTMLSelectElement).value,
      'this',
      'the scope is in sight from the start',
    );
    assert.equal($('[data-part="choice"][data-kind="marks"] [data-part="choice-sub"]').textContent, '1 mark');
    assert.ok(!$('[data-part="choice"][data-kind="summaries"]').hasAttribute('data-checked'));

    await click($('[data-part="choice"][data-kind="summaries"]'));
    assert.ok($('[data-part="choice"][data-kind="summaries"]').hasAttribute('data-checked'), 'the whole row ticks it');
    assert.deepEqual(
      $$('[data-part="clear-gone"] li').map((item) => item.textContent),
      ['.lens/summary/diff@main/'],
    );
    fireEvent.change($('#clear-scope-summaries'), { target: { value: 'all' } });
    await settle();
    assert.ok(
      $('[data-part="choice"][data-kind="summaries"]').hasAttribute('data-checked'),
      'picking the scope leaves the tick as it was',
    );
    await click($('#clear-marks'));
    assert.deepEqual(
      $$('[data-part="clear-gone"] li').map((item) => item.textContent),
      ['.lens/summary/diff@main/', '.lens/summary/pr-87/', '.lens/marks/diff@main.json'],
    );

    await click($('#clear-confirm'));
    await settle();
    assert.deepEqual(
      page.requests
        .filter((request) => request.path === '/api/clear')
        .map((request) => request.method + ' ' + JSON.stringify(request.body)),
      ['GET null', 'POST {"picks":{"summaries":"all","marks":"this"}}'],
      "the marks are this review's, kept by the server",
    );
    assert.ok(!($('#clear-modal') as HTMLDialogElement).open);
    assert.equal(
      $('#status [data-part="status-label"]').textContent,
      'Cleared summaries (2 reviews) and viewed and concern marks (1 mark)',
    );
    assert.ok(!$('#root').textContent!.includes('skips deleted orders'), 'no summary is shown any more');
    assert.equal(changedSince(), 0, 'the page drops them too');

    // opened again, nothing is ticked
    await click($('#clear-data'));
    assert.ok(($('#clear-confirm') as HTMLButtonElement).disabled);
  },
  {},
  '',
  () => withMarks({ units: [findOrdersId() + '@old'] }),
);

test('a summary cleared from elsewhere (another viewer, `lens clear`) leaves this page too, once it looks', async () => {
  const fresh = payload.summary!;
  try {
    await open();
    payload.summary = { ...fresh, stamp: null, units: fresh.units.map((unit) => ({ ...unit, summary: null })) };
    await key('v');
    await settle();
    assert.ok($('#no-summary'), 'the overview says what to run');
    assert.equal($('#status [data-part="status-label"]').textContent, 'The summary was cleared');
  } finally {
    payload.summary = fresh;
    await close();
  }
});

const timingsPosted = (page: Page) =>
  page.requests
    .filter((request) => request.path === '/api/timings')
    .flatMap((request) => (request.body as { timings: { name: string; detail?: string }[] }).timings);

pageTest(
  'with timings on, the page posts how long it took to load and to switch views',
  async (page) => {
    await click($('#view-summary'));
    await pause(1300);
    await settle();
    const names = timingsPosted(page).map((timing) => timing.name);
    assert.ok(names.includes('load'), names.join());
    assert.ok(names.includes('view summary'), names.join());
  },
  undefined,
  undefined,
  () => ({ ...payload, timings: true }),
);

pageTest('with timings off, the page measures nothing, and the ⋯ switch turns them on', async (page) => {
  await click($('#view-summary'));
  await pause(1300);
  assert.deepEqual(timingsPosted(page), []);
  await click($('#timings'));
  await settle();
  assert.deepEqual(
    page.requests.filter((request) => request.path === '/api/settings').map((request) => request.body),
    [{ timings: true }],
  );
});

test("notices that don't fit fold, from the last, into a +N that keeps room for itself", () => {
  assert.equal(noticesThatFit([100, 100, 100], 300), 3, 'they fit: no +N');
  assert.equal(noticesThatFit([100, 100, 100], 250), 2);
  assert.equal(noticesThatFit([100, 100, 100], 200), 1, 'two would fit, but not with the +N');
  assert.equal(noticesThatFit([100, 100], 60), 0, 'all fold');
  assert.equal(noticesThatFit([0, 0, 0], 0), 3, 'no layout: all');
});
