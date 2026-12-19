/// <reference types="bun" />
// The app's own pages: the real bundles of the launcher and the tab strip running in happy-dom,
// with window.lensApp (what the preload gives them) stubbed, driven like a reader would.
// Type-checked by tsconfig.desktop.json (it needs the DOM types).

import { test, beforeAll } from 'bun:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { fireEvent } from '@testing-library/dom';
import { bundlePage } from '../src/cli-app/render/web/bundle.ts';
import {
  type LauncherState,
  type MenuState,
  type RepoInfo,
  type StripState,
  type ThemeSwatch,
} from '../src/desktop/shared/api.ts';
import { LAUNCHER_CALLS, MENU_CALLS, STRIP_CALLS } from '../src/desktop/shared/ipc.ts';
import { themeAttributes } from '../src/desktop/shared/page.ts';
import { agentIntegration, gitIntegration } from '../src/cli-app/integrations.ts';

const app = join(import.meta.dirname, '..', 'src', 'desktop');
const ui = join(import.meta.dirname, '..', 'src', 'ui');
let launcher = '';
let strip = '';
let menu = '';

beforeAll(async () => {
  launcher = (await bundlePage(join(app, 'launcher', 'main.tsx'))).script;
  strip = (await bundlePage(join(app, 'shell', 'main.tsx'))).script;
  menu = (await bundlePage(join(app, 'menu', 'main.tsx'))).script;
});

const VESPER: ThemeSwatch = { name: 'vesper', bg: '#101010', fg: '#ffffff', accent: '#ffc799', chrome: null };
const LIGHT: ThemeSwatch = { name: 'github-light', bg: '#ffffff', fg: '#24292e', accent: '#6f42c1', chrome: null };

const REPO: RepoInfo = {
  root: '/Users/ana/repos/storefront',
  name: 'storefront',
  main: '/Users/ana/repos/storefront',
  worktrees: [{ root: '/Users/ana/repos/storefront', branch: 'feature', head: 'abc1234', missing: false }],
  branch: 'feature',
  head: 'abc1234',
  branches: ['feature', 'main', 'release'],
  base: 'main',
  ahead: 5,
  changed: 0,
  staged: 2,
  github: { remote: 'origin', owner: 'acme', repo: 'storefront' },
  prCli: null,
  commits: [
    commit('d', 'c', 'Show the total', true),
    commit('c', 'b', 'Count the orders', true),
    commit('b', 'a', 'Release 1.2', false),
    commit('a', null, 'First commit', false),
  ],
};

/** A commit whose SHA is its letter, forty times */
function commit(letter: string, parent: string | null, subject: string, onBranch: boolean) {
  const sha = (char: string) => char.repeat(40);
  const date = Math.floor(Date.now() / 1000) - 2 * 3600;
  return { sha: sha(letter), parent: parent && sha(parent), subject, author: 'Ana', date, onBranch };
}

const HOUR = 3_600_000;

const START: LauncherState = {
  screen: 'start',
  canGoBack: false,
  recents: [
    {
      root: '/Users/ana/repos/lens',
      name: 'lens',
      path: '~/repos/lens',
      branch: 'main',
      opened: Date.now() - 2 * HOUR,
      main: null,
    },
    // opened before the app kept when: nothing to say beside it
    {
      root: '/Users/ana/repos/storefront',
      name: 'storefront',
      path: '~/repos/storefront',
      branch: null,
      opened: null,
      main: null,
    },
  ],
  repo: null,
  commitCount: 20,
  prs: null,
  prsAnswered: false,
  prsAsking: false,
  repoPath: null,
  worktreePaths: {},
  current: null,
  running: null,
  openTabs: {},
  reopening: null,
  opening: false,
  status: { kind: 'idle' },
  git: '2.47.1',
  version: '0.1.0',
  integrations: [gitIntegration('2.47.1')],
  checking: false,
  setup: {
    cli: { state: 'installed', where: '~/.local/bin/lens', note: null },
    skills: { state: 'installed', where: '~/.claude/skills · ~/.agents/skills', note: null },
  },
  update: { kind: 'idle' },
  whatsNew: null,
  justUpdated: false,
  dailyUpdateCheck: true,
  updateCheckedAt: null,
  theme: VESPER,
  zoom: 100,
  platform: 'darwin',
};
const PICKER: LauncherState = {
  ...START,
  screen: 'picker',
  canGoBack: true,
  repo: REPO,
  repoPath: '~/repos/storefront',
};

// ---- the page harness ----

interface Page<State> {
  /** Every call the page made to the main process: ["open", { kind: "diff", … }] */
  calls: unknown[][];
  /** The main process says the page shows something else */
  push(state: State): Promise<void>;
}

/** Lets React render. */
async function settle() {
  for (let round = 0; round < 3; round++) await new Promise((resolve) => setTimeout(resolve, 0));
}

type Area = 'launcher' | 'strip' | 'menu';
const CALLS: Record<Area, readonly string[]> = { launcher: LAUNCHER_CALLS, strip: STRIP_CALLS, menu: MENU_CALLS };

/** Opens one of the app's pages on a state, with the preload's API in place of the real one. */
async function open<State>(bundle: string, area: Area, state: State): Promise<Page<State>> {
  GlobalRegistrator.register({ url: 'lens-app://app/' + area + '.html', width: 1320, height: 840 });
  const calls: unknown[][] = [];
  let listener: (state: State) => void = () => {};
  const api: Record<string, unknown> = {
    state: async () => state,
    onState: (heard: (state: State) => void) => {
      listener = heard;
    },
  };
  for (const call of CALLS[area]) {
    api[call] = (...args: unknown[]) => void calls.push([call, ...args]);
  }
  (window as unknown as { lensApp: unknown }).lensApp = { [area]: api };
  document.body.innerHTML = '<div id="root"></div>';
  new Function(bundle)();
  await settle();
  return {
    calls,
    async push(next) {
      listener(next);
      await settle();
    },
  };
}

function pageTest<State>(name: string, area: Area, state: State, run: (page: Page<State>) => Promise<void>) {
  test(name, async () => {
    const page = await open({ launcher, strip, menu }[area], area, state);
    try {
      await run(page);
    } finally {
      await GlobalRegistrator.unregister();
    }
  });
}

async function click(element: Element) {
  fireEvent.click(element);
  await settle();
}

async function type(element: Element, text: string) {
  fireEvent.change(element, { target: { value: text } });
  await settle();
}

function $(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  assert.ok(element, 'no element matches ' + selector);
  return element;
}
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const text = (selector: string) => $(selector).textContent!.replace(/\s+/g, ' ').trim();
/** What the status bar says: its label, then its reason when it gives one */
const status = () =>
  $$('#status [data-part="status-label"], #status [data-part="status-detail"]').map((part) => part.textContent);
/** The picker's choices, the picked one marked: ["worktree", "*staged", …] */
const choices = () =>
  $$('[data-part="choice"]').map((row) => (row.hasAttribute('data-checked') ? '*' : '') + row.dataset.range);

// ---- Start ----

pageTest('Start: one button, and the recent folders with none picked for you', 'launcher', START, async (page) => {
  assert.equal(text('[data-part="start-tagline"]'), 'Code review for the agentic era.');
  assert.deepEqual(
    $$('[data-part="recent-open"]').map((row) => row.textContent),
    ['lens~/repos/lensmain · 2h ago', 'storefront~/repos/storefront'],
  );
  assert.equal(text('#open-repository'), 'Open repository ⌘O');
  assert.equal(text('#status'), 'Ready');
  assert.equal($$('#setup-notice').length, 0, 'the command is installed: nothing to say about it');
  assert.equal(document.documentElement.dataset.appearance, 'dark');
  assert.equal(document.documentElement.style.getPropertyValue('--theme-accent'), VESPER.accent);

  await click($('#open-repository'));
  fireEvent.keyDown(document, { key: 'o', metaKey: true });
  await click($$('[data-part="recent-open"]')[1]);
  await click($('[aria-label="Forget lens"]'));
  assert.deepEqual(page.calls, [
    ['openRepository'],
    ['openRepository'],
    ['openRecent', '/Users/ana/repos/storefront'],
    ['forgetRecent', '/Users/ana/repos/lens'],
  ]);

  // while a folder is being read, nothing else can be opened
  await page.push({ ...START, status: { kind: 'working', label: 'Reading storefront…', cancellable: false } });
  assert.equal(text('#status'), 'Reading storefront…');
  assert.equal(($('#open-repository') as HTMLButtonElement).disabled, true);
  assert.equal($$('#status-action').length, 0, 'not something to cancel');

  await page.push({ ...START, theme: LIGHT });
  assert.equal(document.documentElement.dataset.appearance, 'light', 'the page follows the code theme');
});

// the forget button has no text: it is found by its accessible name
pageTest(
  'Start: forgetting a folder, a missing command, and a folder that is no repository',
  'launcher',
  START,
  async (page) => {
    await click($('[aria-label="Forget storefront"]'));
    assert.deepEqual(page.calls, [['forgetRecent', '/Users/ana/repos/storefront']]);

    // what Setup needs is the strip's dot alone: the status line never says it
    const missing = { ...START.setup, cli: { state: 'missing' as const, where: '~/.local/bin/lens', note: null } };
    const noSkills = { state: 'missing' as const, where: '~/.claude/skills · ~/.agents/skills', note: null };
    const agentOut = {
      id: 'claude' as const,
      name: 'Claude Code',
      loginCommand: 'claude auth login',
      path: '/opt/homebrew/bin/claude',
      version: '2.1.311',
      problem: 'logged-out' as const,
    };
    await page.push({
      ...START,
      recents: [],
      setup: { ...missing, skills: noSkills },
      integrations: [gitIntegration('2.47.1'), agentIntegration(agentOut)],
    });
    assert.equal($$('[data-part="recents"]').length, 0, 'no Recent section without recents');
    assert.equal($$('#setup-notice').length, 0);
    assert.doesNotMatch(text('[data-part="status-bar"]'), /install|set up|log/i);

    await page.push({
      ...START,
      status: { kind: 'failed', label: "Couldn't open ~/Downloads/notes", detail: 'not inside a git repository' },
    });
    assert.deepEqual(status(), ["Couldn't open ~/Downloads/notes", 'not inside a git repository']);
    assert.ok($('#status').dataset.kind === 'failed');
    await click($('#status-dismiss'));
    assert.deepEqual(page.calls.at(-1), ['dismiss']);

    await page.push({ ...START, git: null });
    assert.deepEqual(status(), ["git wasn't found", 'lens reads changes and PRs through git']);
    await click($('#status-action'));
    assert.deepEqual(page.calls.at(-1), ['recheck']);
  },
);

pageTest(
  "Start: a repository's linked worktrees under it, named by their branch",
  'launcher',
  {
    ...START,
    recents: [
      {
        root: '/Users/ana/repos/lens-wt/plan',
        name: 'plan',
        path: '~/repos/lens-wt/plan',
        branch: 'features/plan',
        opened: Date.now(),
        main: '/Users/ana/repos/lens',
      },
      START.recents[0],
      {
        root: '/Users/ana/repos/shop-wt/fix',
        name: 'fix',
        path: '~/repos/shop-wt/fix',
        branch: 'fix',
        opened: null,
        main: '/Users/ana/repos/shop',
      },
    ],
  },
  async (page) => {
    assert.deepEqual(
      $$('[data-part="recent-group"]').map((group) =>
        [...group.querySelectorAll('[data-part="recent-open"], [data-part="recent-repo"]')].map(
          (row) => (row.closest('[data-worktree]') ? '  ' : '') + row.textContent,
        ),
      ),
      [
        ['lens~/repos/lensmain · 2h ago', '  features/plan~/repos/lens-wt/planjust now'],
        // only its worktree was opened here: the repository is a heading, not a row to open
        ['shop', '  fix~/repos/shop-wt/fix'],
      ],
    );
    await click($$('[data-part="recent-open"]')[1]);
    await click($('[aria-label="Forget features/plan"]'));
    assert.deepEqual(page.calls, [
      ['openRecent', '/Users/ana/repos/lens-wt/plan'],
      ['forgetRecent', '/Users/ana/repos/lens-wt/plan'],
    ]);
  },
);

// ---- the picker ----

pageTest(
  'the picker: starts on what there is to review, and shows the command it will run',
  'launcher',
  PICKER,
  async (page) => {
    assert.equal(text('[data-part="repo-id"]'), 'storefrontfeature~/repos/storefront');
    // nothing changed in the working tree, two files staged: Staged is where it starts
    assert.deepEqual(choices(), ['worktree', '*staged', 'commits', 'branch', 'custom']);
    assert.deepEqual(
      $$('[data-part="choice-meta"]').map((meta) => meta.textContent),
      ['0 files', '2 files', '', '5 commits', ''],
    );
    assert.equal(text('[data-part="copy-cmd-text"]'), 'lens diff --staged');

    // nothing in the working tree: not offered, since the CLI would find nothing to show
    assert.ok($('[data-part="choice"][data-range="worktree"]').hasAttribute('data-disabled'));
    assert.equal(
      text('[data-part="choice"][data-range="worktree"] [data-part="choice-sub"]'),
      'Nothing unstaged right now',
    );

    await page.push({ ...PICKER, repo: { ...REPO, changed: 1 } });
    await click($('[data-part="choice"][data-range="worktree"] input'));
    assert.equal(text('[data-part="copy-cmd-text"]'), 'lens diff');
    await click($('#open-review'));
    assert.deepEqual(page.calls, [['open', { kind: 'diff', range: 'worktree' }]]);

    // what was picked emptied since (committed in a terminal): it stays picked, and says why it can't open
    await page.push({ ...PICKER, repo: { ...REPO, changed: 0 } });
    assert.equal(text('[data-part="picker-problem"]'), 'Nothing unstaged to review');
    assert.equal(($('#open-review') as HTMLButtonElement).disabled, true);
  },
);

const WORKTREES: LauncherState = {
  ...PICKER,
  repo: {
    ...REPO,
    root: '/Users/ana/repos/storefront-wt/search',
    name: 'search',
    branch: 'search',
    worktrees: [
      { root: '/Users/ana/repos/storefront', branch: 'main', head: 'abc1234', missing: false },
      { root: '/Users/ana/repos/storefront-wt/search', branch: 'search', head: 'def5678', missing: false },
      { root: '/Users/ana/repos/storefront-wt/perf', branch: 'perf', head: 'abc1234', missing: false },
      { root: '/tmp/bisect', branch: null, head: '0123abc', missing: true },
    ],
  },
  repoPath: '~/repos/storefront-wt/search',
  worktreePaths: {
    '/Users/ana/repos/storefront': '~/repos/storefront',
    '/Users/ana/repos/storefront-wt/search': '~/repos/storefront-wt/search',
    '/Users/ana/repos/storefront-wt/perf': '~/repos/storefront-wt/perf',
    '/tmp/bisect': '/tmp/bisect',
  },
  openTabs: { '/Users/ana/repos/storefront': 1, '/Users/ana/repos/storefront-wt/search': 2 },
};

pageTest('the picker: a repository with no other worktree has no menu of them', 'launcher', PICKER, async () => {
  assert.equal(text('[data-part="repo-id"] [data-part="tag"]'), 'feature');
  assert.equal(document.getElementById('worktrees'), null);
});

pageTest(
  "the picker: the repository's worktrees, each opening in a tab of its own",
  'launcher',
  WORKTREES,
  async (page) => {
    assert.equal(text('#worktrees'), 'search');
    const rows = $$('[data-part="worktree"]');
    assert.deepEqual(
      rows.map((row) => row.textContent),
      [
        'main~/repos/storefrontin tab 1',
        'search~/repos/storefront-wt/searchthis tab',
        'perf~/repos/storefront-wt/perf',
        'detached at 0123abc/tmp/bisect · folder gone',
      ],
    );
    const item = (index: number) => rows[index].closest('button')!;
    assert.deepEqual(
      rows.map((_, index) => item(index).disabled),
      [false, true, false, true],
      'its own is where it is, and a folder that is gone opens nothing',
    );
    await click($('#worktrees'));
    await click(item(2));
    await click(item(0));
    assert.deepEqual(page.calls, [
      ['openWorktree', '/Users/ana/repos/storefront-wt/perf'],
      ['openWorktree', '/Users/ana/repos/storefront'],
    ]);
  },
);

pageTest(
  'the picker: this branch against a base you choose, and custom git diff arguments',
  'launcher',
  PICKER,
  async (page) => {
    // the other branches; the one checked out is not something to compare itself against
    assert.deepEqual(
      $$('#picker-base option').map((option) => option.textContent),
      ['main', 'release'],
    );
    await type($('#picker-base'), 'release');
    assert.deepEqual(
      choices(),
      ['worktree', 'staged', 'commits', '*branch', 'custom'],
      'picking a base picks its choice',
    );
    assert.equal(text('[data-part="copy-cmd-text"]'), 'lens diff release...HEAD');
    assert.deepEqual(page.calls, [['setBase', 'release']], 'the commits are recounted against it');
    assert.equal(
      $('[data-range="branch"] [data-part="choice-meta"]').textContent,
      '',
      'the count shown was against main: gone until the new one arrives',
    );
    await page.push({ ...PICKER, repo: { ...REPO, base: 'release', ahead: 2 } });
    assert.equal($('[data-range="branch"] [data-part="choice-meta"]').textContent, '2 commits');
    assert.deepEqual(
      choices(),
      ['worktree', 'staged', 'commits', '*branch', 'custom'],
      'the picker keeps what was picked',
    );

    await type($('#picker-custom'), 'HEAD~3 -- "my dir"');
    assert.deepEqual(choices(), ['worktree', 'staged', 'commits', 'branch', '*custom']);
    assert.equal(text('[data-part="copy-cmd-text"]'), 'lens diff HEAD~3 -- "my dir"');
    await click($('#open-review'));
    assert.deepEqual(page.calls.at(-1), ['open', { kind: 'diff', range: 'custom', args: 'HEAD~3 -- "my dir"' }]);

    // a lens flag is not a git diff argument: said, and not opened
    await type($('#picker-custom'), 'HEAD~1 --json');
    assert.equal(text('[data-part="picker-problem"]'), '--json is a lens flag, not a git diff argument');
    assert.equal(($('#open-review') as HTMLButtonElement).disabled, true);
  },
);

pageTest('the picker asks for its repository again when it comes back into sight', 'launcher', PICKER, async (page) => {
  const asked = () => page.calls.filter(([call]) => call === 'refresh').length;
  assert.equal(asked(), 0);
  // the window gets the focus back (you staged something in a terminal): the loop runs what is due
  window.dispatchEvent(new Event('focus'));
  await settle();
  assert.equal(asked(), 1);
  // the counts are what the main process says now; the picked choice is the page's own
  await page.push({ ...PICKER, repo: { ...REPO, changed: 3, staged: 0 } });
  await click($('[data-part="choice"][data-range="worktree"]'));
  await page.push({ ...PICKER, repo: { ...REPO, changed: 4, staged: 0 } });
  assert.equal($('[data-part="choice"][data-range="worktree"] [data-part="choice-meta"]').textContent, '4 files');
  assert.ok($('[data-part="choice"][data-range="worktree"]').hasAttribute('data-checked'));
});

pageTest('Start and Setup have nothing to ask again', 'launcher', START, async (page) => {
  window.dispatchEvent(new Event('focus'));
  await settle();
  await page.push({ ...START, screen: 'setup' });
  window.dispatchEvent(new Event('focus'));
  await settle();
  assert.deepEqual(
    page.calls.filter(([call]) => call === 'refresh'),
    [],
  );
});

pageTest('the picker: a pull request by number, on the remote it names', 'launcher', PICKER, async (page) => {
  await click($('#picker-mode [data-value="pr"]'));
  assert.equal($$('[data-part="choice"]').length, 0);
  assert.match(
    text('[data-part="pr-panel"] [data-part="hint"]'),
    /^On origin → github\.com\/acme\/storefront\. Fetched with plain git/,
  );
  // the repository's name is a link: the main process builds the address from the remote
  await click($('[data-part="pr-panel"] [data-part="repo-link"]'));
  assert.deepEqual(page.calls.at(-1), ['openRepo']);
  assert.equal(text('[data-part="picker-problem"]'), 'Enter a PR number or URL');
  assert.equal(($('#open-review') as HTMLButtonElement).disabled, true);

  await type($('#picker-pr'), '482');
  assert.equal(text('[data-part="copy-cmd-text"]'), 'lens pr 482');
  await click($('#open-review'));
  assert.deepEqual(
    page.calls,
    [['loadPrs'], ['openRepo'], ['open', { kind: 'pr', ref: '482' }]],
    'the panel asked for open PRs once',
  );

  await page.push({ ...PICKER, repo: { ...REPO, github: null } });
  assert.match(text('[data-part="pr-panel"] [data-part="hint"]'), /^No remote here points at GitHub/);
});

pageTest("the picker: with a PR CLI, the repository's open PRs to pick from", 'launcher', PICKER, async (page) => {
  const prs = [
    { number: 482, title: 'Fix the checkout total', author: 'ana', draft: false, updatedAt: '' },
    { number: 471, title: 'New onboarding', author: 'cy', draft: true, updatedAt: '' },
  ];
  const withCli = { ...REPO, prCli: 'gh' as const };
  await page.push({ ...PICKER, repo: withCli });
  await click($('#picker-mode [data-value="pr"]'));
  // asked, not answered yet: the list's shape, never the plain hint first
  assert.equal($$('[data-part="prs-loading"]').length, 1);
  assert.equal($$('[data-part="pr-panel"] [data-part="hint"]').length, 0);
  assert.equal($$('#prs-refresh').length, 0, 'nothing to ask again yet');
  await page.push({ ...PICKER, repo: withCli, prs, prsAnswered: true });
  assert.equal($$('[data-part="prs-loading"]').length, 0);
  assert.equal($$('[data-part="pr-panel"] [data-part="hint"]').length, 0, 'the list instead of the hint');
  const rows = () => $$('[data-part="open-prs"] [data-part="list-row"]');
  assert.deepEqual(
    rows().map((row) => row.textContent),
    ['A#482Fix the checkout totalana', 'C#471New onboardingDraftcy'],
  );
  await click(rows()[1]);
  assert.equal(text('[data-part="copy-cmd-text"]'), 'lens pr 471');
  assert.ok(rows()[1].hasAttribute('data-selected'));
  await click($('#open-review'));
  assert.deepEqual(page.calls.at(-1), ['open', { kind: 'pr', ref: '471' }]);

  // nothing asks again in the background: the header's refresh does, and the list stays while it asks
  assert.equal(text('[data-part="prs-header"]'), 'Open pull requests · 2');
  await click($('#prs-refresh'));
  assert.deepEqual(page.calls.at(-1), ['loadPrs']);
  await page.push({ ...PICKER, repo: withCli, prs, prsAnswered: true, prsAsking: true });
  assert.equal(rows().length, 2);
  assert.equal($$('[data-part="prs-loading"]').length, 0);
  assert.equal(($('#prs-refresh') as HTMLButtonElement).disabled, true);
  assert.ok($('#prs-refresh').hasAttribute('data-checking'));

  // the CLI answered, with none open: said as that, not as the plain hint
  await page.push({ ...PICKER, repo: withCli, prs: [], prsAnswered: true });
  assert.equal($$('[data-part="pr-panel"] [data-part="hint"]').length, 0);
  const empty = $('[data-part="no-open-prs"]');
  assert.match(
    text('[data-part="no-open-prs"]'),
    /^No open pull requests.*type its number above\.github\.com\/acme\/storefront$/,
  );
  await click(empty.querySelector('button')!);
  assert.deepEqual(page.calls.at(-1), ['openRepo']);
  assert.equal(text('[data-part="prs-header"]'), 'Open pull requests');
  await click($('#prs-refresh'));
  assert.deepEqual(page.calls.at(-1), ['loadPrs']);
  // no answer (no CLI, or it failed): the plain hint
  await page.push({ ...PICKER, repo: withCli, prs: null, prsAnswered: true });
  assert.match(text('[data-part="pr-panel"] [data-part="hint"]'), /^On origin/);
  assert.equal($$('#prs-refresh').length, 0, 'the plain hint has nothing to refresh');
});

pageTest(
  'the picker: opening, failing, a lens that already runs, and the way back',
  'launcher',
  PICKER,
  async (page) => {
    await page.push({ ...PICKER, status: { kind: 'working', label: 'Fetching PR #482…', cancellable: true } });
    assert.equal(text('#status'), 'Fetching PR #482…');
    assert.equal(($('#open-review') as HTMLButtonElement).disabled, true);
    await click($('#status-action'));
    assert.deepEqual(page.calls.at(-1), ['cancel']);

    const failed = {
      kind: 'failed' as const,
      label: "Couldn't open the review",
      detail: 'no changed supported files in this diff',
    };
    await page.push({ ...PICKER, status: failed });
    assert.deepEqual(status(), ["Couldn't open the review", 'no changed supported files in this diff']);

    // lasting, so a notice: the status stays free for what happens
    await page.push({ ...PICKER, running: { port: 5326 } });
    assert.deepEqual(status(), ['Ready']);
    const running = $$('[data-part="status-notice"]').find((notice) => /already open/.test(notice.textContent!))!;
    assert.equal(running.textContent, 'lens already open on port 5326');
    await click(running);
    assert.deepEqual(page.calls.at(-1), ['showRunning']);

    assert.equal($('#picker-back').getAttribute('aria-label'), 'Back to Start');
    await click($('#picker-back'));
    assert.deepEqual(page.calls.at(-1), ['back']);
  },
);

pageTest(
  "the picker: the commits' count picks 20, 40 or 60, in the list's corner",
  'launcher',
  PICKER,
  async (page) => {
    const parentOf = (repo: RepoInfo) => ({
      ...repo,
      commits: repo.commits.map((commit) => ({ ...commit, parent: 'f'.repeat(40) })),
    });
    await page.push({ ...PICKER, repo: parentOf(PICKER.repo!) });
    await click($('[data-part="choice"][data-range="commits"] input'));
    assert.deepEqual(
      $$('#commit-count option').map((option) => option.textContent),
      ['20 commits', '40 commits', '60 commits'],
    );
    assert.equal(($('#commit-count') as HTMLSelectElement).value, '20');
    ($('#commit-count') as HTMLSelectElement).value = '40';
    fireEvent.change($('#commit-count'));
    await settle();
    assert.deepEqual(page.calls.at(-1), ['setCommitCount', 40]);

    // asked for more than there are, the list ends at the first commit and the count stays to go back
    await page.push({ ...PICKER, commitCount: 40 });
    assert.equal(($('#commit-count') as HTMLSelectElement).value, '40');
  },
);

pageTest('the picker: one commit, or a run of them, from the list', 'launcher', PICKER, async (page) => {
  assert.deepEqual($$('[data-part="commits"]'), [], 'the list shows only while Commits is picked');
  await click($('[data-part="choice"][data-range="commits"] input'));
  assert.deepEqual(
    $$('[role="option"]').map((row) => [...row.children].map((part) => part.textContent).join('|')),
    [
      '|ddddddd|Show the totalthis branch|2h ago',
      '|ccccccc|Count the ordersthis branch|2h ago',
      '|bbbbbbb|Release 1.2|2h ago',
      '|aaaaaaa|First commit|2h ago',
    ],
  );
  assert.equal(text('[data-part="commits-bar"]'), 'Pick a commit⇧click for a run');
  assert.equal(text('[data-part="picker-problem"]'), 'Pick a commit');
  assert.equal($$('[data-part="commits-count"]').length, 0, 'the list reaches the first commit: nothing more to list');

  // a click focuses the list without scrolling it: a long list scrolled to its top would move the row from under the pointer
  const focused: (FocusOptions | undefined)[] = [];
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (this: HTMLElement, options?: FocusOptions) {
    focused.push(options);
    return focus.call(this, options);
  };
  try {
    fireEvent.mouseDown($('[data-sha="' + 'c'.repeat(40) + '"]'));
  } finally {
    HTMLElement.prototype.focus = focus;
  }
  assert.deepEqual(focused, [{ focusVisible: false, preventScroll: true }]);
  await click($('[data-sha="' + 'c'.repeat(40) + '"]'));
  assert.equal(text('[data-part="commits-picked"]'), 'ccccccc');
  assert.equal(text('[data-part="copy-cmd-text"]'), 'lens diff bbbbbbb ccccccc');
  assert.equal(text('[data-part="choice"][data-range="commits"] [data-part="choice-meta"]'), '1 commit');

  // ⇧ click reaches the first commit: the run is diffed from git's empty tree
  fireEvent.click($('[data-sha="' + 'a'.repeat(40) + '"]'), { shiftKey: true });
  await settle();
  assert.deepEqual(
    $$('[role="option"][aria-selected="true"]').map((row) => row.dataset.sha![0]),
    ['c', 'b', 'a'],
  );
  assert.equal(text('[data-part="commits-picked"]'), 'aaaaaaa → ccccccc');
  assert.equal(text('[data-part="copy-cmd-text"]'), 'lens diff 4b825dc ccccccc');
  await click($('#open-review'));
  assert.deepEqual(page.calls.at(-1), [
    'open',
    { kind: 'diff', range: 'commits', from: '4b825dc642cb6eb9a060e54bf8d69288fbee4904', to: 'c'.repeat(40), count: 3 },
  ]);

  // ↑ moves the pick, ⇧↓ extends it
  fireEvent.keyDown($('[role="listbox"]'), { key: 'ArrowUp' });
  await settle();
  assert.equal(text('[data-part="commits-picked"]'), 'bbbbbbb');
  fireEvent.keyDown($('[role="listbox"]'), { key: 'ArrowUp', shiftKey: true });
  await settle();
  assert.equal(text('[data-part="commits-picked"]'), 'bbbbbbb → ccccccc');

  // a new commit on top (the list is polled) keeps the pick on its commits
  await page.push({ ...PICKER, repo: { ...REPO, commits: [commit('e', 'd', 'Later', true), ...REPO.commits] } });
  assert.equal(text('[data-part="commits-picked"]'), 'bbbbbbb → ccccccc');

  await click($('#commits-clear'));
  assert.equal(text('[data-part="picker-problem"]'), 'Pick a commit');
});

pageTest(
  'the picker over a commits review: it starts on that run',
  'launcher',
  {
    ...PICKER,
    current: { kind: 'diff', range: 'commits', from: 'b'.repeat(40), to: 'd'.repeat(40), count: 2 },
  } satisfies LauncherState,
  async () => {
    assert.deepEqual(choices(), ['worktree', 'staged', '*commits', 'branch', 'custom']);
    assert.equal(text('[data-part="commits-picked"]'), 'ccccccc → ddddddd');
    assert.equal(text('[data-part="copy-cmd-text"]'), 'lens diff bbbbbbb ddddddd');
  },
);

pageTest(
  'the picker over a review: it starts on what the review shows',
  'launcher',
  { ...PICKER, current: { kind: 'diff', range: 'branch', base: 'release' } } satisfies LauncherState,
  async () => {
    assert.deepEqual(choices(), ['worktree', 'staged', 'commits', '*branch', 'custom']);
    assert.equal(($('#picker-base') as HTMLSelectElement).value, 'release');
    assert.equal(text('[data-part="copy-cmd-text"]'), 'lens diff release...HEAD');
    assert.equal($('#picker-back').getAttribute('aria-label'), 'Back to the review');
  },
);

// ---- a reopened tab ----

const WORKTREE = { kind: 'diff', range: 'worktree' } as const;
const REOPENING: LauncherState = {
  ...PICKER,
  canGoBack: true,
  current: WORKTREE,
  reopening: { name: 'storefront', review: 'working tree' },
  status: { kind: 'working', label: 'Opening working tree…', cancellable: true },
};

/** The loading screen: what it is called, and whether it is the review's shape with nothing to read or press */
const reopening = () => {
  const screen = $('#reopening');
  const shaped = screen.querySelectorAll('[data-part="review-skeleton"] .skeleton').length > 20;
  return [screen.getAttribute('aria-label'), screen.getAttribute('aria-busy'), shaped, $$('#reopening button').length];
};

pageTest(
  'a reopened tab: a loading screen until its review shows, with nothing to pick from',
  'launcher',
  { ...START, reopening: { name: 'storefront', review: null } } as LauncherState,
  async (page) => {
    // its repository is still being read: not Start's button and recents
    assert.deepEqual(reopening(), ['Reading storefront', 'true', true, 0]);
    assert.equal(
      text('#reopening [data-part="brand"]'),
      'lens.',
      'what is known is real: only the rest is a placeholder',
    );
    assert.ok(!$('#reopening').hasAttribute('data-over'), 'the whole screen, at once');
    assert.deepEqual($$('#open-repository, [data-part="recent"], #picker-back, #open-review'), []);

    // read: its review starts, and the picker stays out of sight
    await page.push(REOPENING);
    assert.deepEqual(reopening(), ['Reopening storefront, working tree', 'true', true, 0]);
    assert.deepEqual($$('#picker-back, #open-review, [data-part="picker-header"]'), []);
    assert.deepEqual(status(), ['Opening working tree…']);
    await click($('#status-action'));
    assert.deepEqual(page.calls.at(-1), ['cancel']);

    // it couldn't start: the picker, on the review it showed, with the reason
    await page.push({
      ...REOPENING,
      reopening: null,
      status: { kind: 'failed', label: "Couldn't open the review", detail: 'nothing changed' },
    });
    assert.deepEqual($$('#reopening'), []);
    assert.ok($('#picker-back'));
    assert.deepEqual(status(), ["Couldn't open the review", 'nothing changed']);
  },
);

pageTest(
  'a review the picker started: its shape covers the picker, which keeps its pick underneath',
  'launcher',
  PICKER,
  async (page) => {
    await click($$('[data-part="choice"]')[1]);
    const picked = choices();
    const opening: LauncherState = {
      ...PICKER,
      opening: true,
      status: { kind: 'working', label: 'Opening staged changes…', cancellable: true },
    };
    await page.push(opening);
    assert.deepEqual(reopening(), ['Opening the review', 'true', true, 0]);
    assert.ok($('#reopening').hasAttribute('data-over'), 'over the picker, once the wait is worth showing');
    assert.ok($('#open-review'), 'the picker is still there');
    assert.deepEqual(status(), ['Opening staged changes…']);

    // it couldn't start: the picker as it was left, with the reason
    await page.push({
      ...PICKER,
      status: { kind: 'failed', label: "Couldn't open the review", detail: 'nothing is staged' },
    });
    assert.deepEqual($$('#reopening'), []);
    assert.deepEqual(choices(), picked, 'the pick is intact');
    assert.deepEqual(status(), ["Couldn't open the review", 'nothing is staged']);
  },
);

// ---- Setup ----

const SETUP: LauncherState = {
  ...START,
  screen: 'setup',
  setup: {
    cli: { state: 'missing', where: '~/.local/bin/lens', note: null },
    skills: { state: 'installed', where: '~/.claude/skills', note: null },
  },
};

pageTest(
  "Setup: each part installs and uninstalls on its own; one that is not the app's has no button",
  'launcher',
  SETUP,
  async (page) => {
    assert.equal(text('[data-part="setup-version"]'), 'lens 0.1.0');
    assert.equal($$('#setup-notice').length, 0, 'the notice leads here: it is not shown here');
    assert.doesNotMatch(text('[data-part="status-bar"]'), /git/, "git's version is in its row, not the bar too");
    await click($('#setup-cli button'));
    await click($('#setup-skills button'));
    assert.deepEqual(page.calls, [
      ['install', 'cli'],
      ['uninstall', 'skills'],
    ]);
    assert.match(text('#setup-skills'), /Installed\s*Uninstall$/);
    assert.ok($('#setup-cli').hasAttribute('data-needed'), 'the row the dot is about is marked');
    assert.ok(!$('#setup-skills').hasAttribute('data-needed'));
    assert.equal(text('#setup-cli [data-part="setup-state"]'), 'Not installed');
    assert.equal($$('#setup-cli .dot').length, 1);
    assert.match(text('#setup-git'), /2\.47\.1$/);

    await page.push({ ...SETUP, status: { kind: 'done', label: 'Installed the lens command' } });
    assert.equal(text('#status'), 'Installed the lens command');
    assert.ok($('#status').dataset.kind === 'done');

    const external = {
      state: 'external' as const,
      where: '~/.nvm/bin/lens',
      note: 'Not installed by the app, so the app leaves it alone.',
    };
    await page.push({ ...SETUP, setup: { ...SETUP.setup, cli: external } });
    assert.equal($$('#setup-cli button').length, 0);
    assert.match(
      text('#setup-cli'),
      /~\/\.nvm\/bin\/lens · Not installed by the app, so the app leaves it alone\.\s*Not the app's$/,
    );

    const stale = {
      state: 'stale' as const,
      where: '~/.local/bin/lens',
      note: 'It points at another copy of the app.',
    };
    await page.push({ ...SETUP, setup: { ...SETUP.setup, cli: stale } });
    assert.ok($('#setup-cli').hasAttribute('data-needed'));
    assert.equal(text('#setup-cli [data-part="setup-state"]'), 'Out of date');
    assert.equal(text('#setup-cli button'), 'Reinstall');
    await click($('#setup-cli button'));
    assert.deepEqual(page.calls.at(-1), ['install', 'cli'], 'reinstalling is installing again');

    // logged in or installed from a terminal since: the section's Check again asks lens again
    await page.push({ ...SETUP, git: null, integrations: [gitIntegration(null)] });
    assert.equal($$('#setup-git button').length, 0, 'no button of its own on the card');
    await click($('#integrations-check'));
    assert.deepEqual(page.calls.at(-1), ['recheck']);
    await page.push({ ...SETUP, checking: true });
    assert.ok(($('#integrations-check') as HTMLButtonElement).disabled, 'a check under way is not asked for twice');
    assert.ok($('#integrations-check').hasAttribute('data-checking'));

    await click($('#setup-sandbox button'));
    assert.deepEqual(page.calls.at(-1), ['sandbox'], 'the way to the sandbox');
  },
);

const CLAUDE = {
  id: 'claude' as const,
  name: 'Claude Code',
  loginCommand: 'claude auth login',
  path: '/opt/homebrew/bin/claude',
  version: '2.1.311',
  problem: null,
};

const withIntegrations = (...more: LauncherState['integrations']) => ({
  ...SETUP,
  integrations: [gitIntegration('2.47.1'), ...more],
});

pageTest('Setup: the integrations lens uses, each in its states', 'launcher', SETUP, async (page) => {
  assert.deepEqual(
    $$('[data-part="integration"]').map((row) => row.id),
    ['setup-git'],
    'nothing picked: git alone',
  );
  assert.equal($$('#setup-git .dot').length, 0, 'git ready carries no dot');

  await page.push(withIntegrations(agentIntegration(CLAUDE)));
  const card = () => $('#setup-claude');
  assert.equal(card().dataset.state, 'ready');
  assert.equal($$('#setup-claude [data-part="ready-dot"]').length, 1, 'the green dot: it can run');
  assert.ok(!card().hasAttribute('data-needed'));
  assert.equal(
    text('#setup-claude'),
    'Claude Codelens runs Claude Code as its agent./opt/homebrew/bin/claude · 2.1.311Ready',
  );
  assert.equal($$('#setup-claude button').length, 0, 'nothing to click on the card');

  await page.push(withIntegrations(agentIntegration({ ...CLAUDE, path: null, version: null, problem: 'missing' })));
  assert.ok(card().hasAttribute('data-needed'));
  assert.equal(text('#setup-claude'), "Claude CodeInstall Claude Code to use it as lens's agent.Not installed");

  await page.push(withIntegrations(agentIntegration({ ...CLAUDE, problem: 'logged-out' })));
  assert.ok(card().hasAttribute('data-needed'));
  assert.equal(text('#setup-claude [data-part="copy-cmd-text"]'), 'claude auth login');
  assert.equal(text('#setup-claude [data-part="setup-state"]'), 'Not logged in');

  await page.push(withIntegrations(agentIntegration({ ...CLAUDE, problem: 'unknown' })));
  assert.ok(!card().hasAttribute('data-needed'), "what lens can't read is no alarm");
  assert.equal($$('#setup-claude .dot').length, 0);

  await page.push({ ...SETUP, git: null, integrations: [gitIntegration(null)] });
  assert.ok($('#setup-git').hasAttribute('data-needed'), 'no git: an error, lens needs it');
  assert.ok($('#setup-git .dot').className.includes('--danger'));
  assert.equal(text('#setup-git [data-part="setup-state"]'), 'Not found');
});

pageTest("Setup: the app's update, from asking to restarting", 'launcher', SETUP, async (page) => {
  assert.equal($('#setup-update').dataset.state, 'idle');
  assert.equal(text('#setup-update button'), 'Check for updates', 'nothing is checked until asked');
  await click($('#setup-update button'));
  assert.deepEqual(page.calls.at(-1), ['checkUpdate']);

  await page.push({ ...SETUP, update: { kind: 'checking' } });
  assert.equal(text('#setup-update [data-part="update-busy"]'), 'Checking…');
  assert.equal($$('#setup-update button').length, 0);

  await page.push({ ...SETUP, update: { kind: 'current' } });
  assert.match(text('#setup-update'), /^Up to datelens 0\.1\.0 is the latest release\.LatestCheck again$/);

  const available = {
    kind: 'available' as const,
    version: '0.2.0',
    canApply: true,
    folder: '/Applications',
    notes: null,
  };
  await page.push({ ...SETUP, update: available });
  assert.match(text('#setup-update'), /^lens 0\.2\.0 is available/);
  assert.equal($$('#setup-update .dot').length, 1);
  assert.equal(text('#setup-update button'), 'Update and restart');
  await click($('#setup-update button'));
  assert.deepEqual(page.calls.at(-1), ['applyUpdate']);

  await page.push({ ...SETUP, update: { ...available, canApply: false } });
  assert.equal($$('#setup-update button[data-variant="primary"]').length, 0, "an app it can't replace: no button");
  assert.match(text('#setup-update [data-part="copy-cmd-text"]'), /install\.sh \| sh$/, 'the curl line instead');

  await page.push({ ...SETUP, update: { kind: 'applying', version: '0.2.0', progress: null } });
  assert.equal(text('#setup-update [data-part="update-busy"]'), 'Downloading…', 'no size known: no share of it');
  await page.push({ ...SETUP, update: { kind: 'applying', version: '0.2.0', progress: 0.624 } });
  assert.equal(text('#setup-update [data-part="update-busy"]'), 'Downloading… 62%');

  const failed = { kind: 'failed' as const, label: "Couldn't check for updates", detail: 'GitHub answered 503.' };
  await page.push({ ...SETUP, update: failed });
  assert.match(text('#setup-update'), /^Couldn't check for updatesGitHub answered 503\.Check again$/);

  await page.push({ ...SETUP, update: { kind: 'source' } });
  assert.match(text('#setup-update'), /git pull updates it\.$/);
  assert.equal($$('#setup-update button').length, 0, 'a checkout updates with git, not here');
});

pageTest('Setup: Auto-check for updates, and when the app last asked', 'launcher', SETUP, async (page) => {
  const daily = '#setup-daily-update [data-part="switch"]';
  assert.equal(text('#setup-daily-update'), 'Auto-check for updatesChecks once a day.');
  assert.equal($(daily).getAttribute('aria-checked'), 'true');
  assert.match(text('#setup-update'), /once a day, and when you ask\.Check for updates$/);
  await click($(daily));
  assert.deepEqual(page.calls.at(-1), ['setDailyUpdateCheck', false]);

  await page.push({ ...SETUP, dailyUpdateCheck: false });
  assert.equal($(daily).getAttribute('aria-checked'), 'false');
  assert.match(text('#setup-update'), /when you ask, and nothing more\.Check for updates$/);
  await click($(daily));
  assert.deepEqual(page.calls.at(-1), ['setDailyUpdateCheck', true]);

  await page.push({ ...SETUP, update: { kind: 'current' }, updateCheckedAt: Date.now() - 3 * HOUR });
  assert.match(text('#setup-update'), /is the latest release\. Checked 3h ago\./);

  await page.push({ ...SETUP, update: { kind: 'source' } });
  assert.equal($$('#setup-daily-update').length, 0, 'a checkout checks nothing: no switch');
});

const NOTES =
  '### Features\n\n* show the update everywhere\n* keep <b>tags</b> and [links](https://example.com) as text';

pageTest("Setup: a newer release's notes, open, and this version's, folded", 'launcher', SETUP, async (page) => {
  const available = { kind: 'available' as const, version: '0.2.0', canApply: true, folder: '/Applications' };
  await page.push({ ...SETUP, update: { ...available, notes: NOTES } });
  assert.equal(text('#setup-update [data-part="disclosure"]'), "What's new in 0.2.0");
  assert.ok($('#setup-update [data-part="release-notes"]').hasAttribute('data-open'), 'what you are about to take');
  const notes = $('#setup-update [data-part="release-notes-text"]');
  assert.ok(notes.querySelector('h3')!.classList.contains('eyebrow'));
  assert.deepEqual(
    [...notes.querySelectorAll('li')].map((item) => item.textContent),
    ['show the update everywhere', 'keep <b>tags</b> and links as text'],
  );
  assert.equal(notes.querySelectorAll('b, a, img').length, 0, 'text to show, never markup or a way out');
  await click($$('#setup-update button').find((button) => /Full notes on GitHub/.test(button.textContent!))!);
  assert.deepEqual(page.calls.at(-1), ['openReleaseNotes'], 'the main process picks the address');

  await page.push({ ...SETUP, update: { ...available, notes: null } });
  assert.equal($$('#setup-update [data-part="release-notes"]').length, 0, 'a release with no notes: nothing to open');

  await page.push({ ...SETUP, update: { kind: 'current' }, whatsNew: { version: '0.1.0', notes: NOTES } });
  assert.equal(text('#setup-update [data-part="disclosure"]'), "What's new in 0.1.0");
  assert.equal($$('#setup-update [data-part="release-notes-text"]').length, 0, "this version's: folded");
  await click($('#setup-update [data-part="disclosure"]'));
  assert.equal($$('#setup-update [data-part="release-notes-text"] li').length, 2);

  await page.push({ ...SETUP, update: { kind: 'applying', version: '0.2.0', progress: 0.5 } });
  assert.equal($$('#setup-update [data-part="release-notes"]').length, 0, 'while it updates, only that');
});

pageTest('the update shows in the status bar of every screen but the App page', 'launcher', PICKER, async (page) => {
  const notice = () => $$('[data-part="status-notice"]').find((item) => /lens \d/.test(item.textContent!));
  assert.equal(notice(), undefined, 'nothing checked: nothing to say');

  await page.push({ ...PICKER, update: { kind: 'applying', version: '0.2.0', progress: 0.62 } });
  assert.equal(notice()!.textContent, 'Updating to lens 0.2.0 · 62%');
  await click(notice()!);
  assert.deepEqual(page.calls.at(-1), ['setup'], 'it leads to the App page');
  assert.equal(status()[0], 'Ready', "the app's, not the tab's: the status stays free");

  await page.push({ ...PICKER, update: { kind: 'applying', version: '0.2.0', progress: null } });
  assert.equal(notice()!.textContent, 'Updating to lens 0.2.0…');

  const offered = {
    kind: 'available' as const,
    version: '0.2.0',
    canApply: true,
    folder: '/Applications',
    notes: null,
  };
  await page.push({ ...PICKER, update: offered });
  assert.equal(notice()!.textContent, 'lens 0.2.0 available');

  const failed = { kind: 'failed' as const, label: "Couldn't update to 0.2.0", detail: 'GitHub answered 503.' };
  await page.push({ ...PICKER, update: failed });
  const warning = $$('[data-part="status-notice"]').find((item) => /Couldn't update/.test(item.textContent!))!;
  assert.equal(warning.querySelectorAll('[data-part="notice-warn"]').length, 1);

  const whatsNew = { version: '0.1.0', notes: NOTES };
  await page.push({ ...PICKER, whatsNew, justUpdated: true });
  assert.equal(notice()!.textContent, "Updated to lens 0.1.0 · What's new");
  await page.push({ ...PICKER, whatsNew, justUpdated: false });
  assert.equal(notice(), undefined, 'gone once the App page was opened');

  const applying = { kind: 'applying' as const, version: '0.2.0', progress: 0.62 };
  await page.push({ ...SETUP, update: applying, whatsNew, justUpdated: true });
  assert.equal(notice(), undefined, 'the App page says it in its row');
});

// ---- the sandbox ----

// The design system's sandbox (ui/sandbox), on the screen Setup opens. It must show every
// primitive of src/ui, so a primitive added without a place there fails.

test('the sandbox imports every primitive of ui/', () => {
  const source = readFileSync(join(ui, 'sandbox', 'Sandbox.tsx'), 'utf8');
  const primitives = readdirSync(ui).filter((name) => /^[A-Z].*\.tsx$/.test(name));
  // Tip is shown through the buttons that carry it
  const missing = primitives.filter((name) => name !== 'Tip.tsx' && !source.includes(`'../${name}'`));
  assert.deepEqual(missing, []);
});

const SANDBOX: LauncherState = { ...START, screen: 'sandbox' };

pageTest(
  'the sandbox: each primitive renders, with the states the design system names',
  'launcher',
  SANDBOX,
  async (page) => {
    const count = (selector: string) => $$(selector).length;
    assert.equal(text('main h1'), 'Sandbox');
    assert.equal(count('[data-part="setup"], [data-part="start"]'), 0, 'the screen is its own');
    assert.equal(count('#g-button [data-part="btn"]'), 9);
    assert.equal(count('#g-button [data-variant="primary"]'), 1);
    assert.equal(count('#g-button [data-part="btn"][data-size="xs"]'), 1, 'the size a card row uses');
    assert.equal(count('#g-kbd [data-part="kbd-combo"][data-size="sm"]'), 1, 'a keycap for a hint');
    assert.equal(count('#g-disclosure [data-part="disclosure"][aria-expanded="true"]'), 1);
    assert.equal(count('#g-disclosure [data-part="disclosure"]:disabled'), 1);
    assert.equal(count('#g-text-link p [data-part="text-link"]'), 3, 'a link inside a sentence');
    assert.equal(count('#g-text-link [data-part="text-link"]:disabled'), 1);
    assert.equal(
      count('#g-button [data-part="btn"][data-tip-key="r"]:not([data-tip-side])'),
      1,
      'a button with a key teaches it',
    );
    assert.equal(count('#g-icon-button [data-part="icon-btn"]'), 4);
    assert.equal(count('#g-icon-button [data-part="icon-btn"][data-size="sm"]'), 1);
    assert.equal(count('#g-icon-button [data-part="icon-btn"][aria-pressed="true"]'), 1);
    assert.equal(count('#g-segmented [data-part="seg"]'), 3);
    assert.equal(count('#g-segmented [data-size="lg"] [aria-checked="true"]'), 1);
    assert.equal(count('#g-stepper [data-part="stepper"]'), 2);
    assert.equal(
      count('#g-stepper [data-part="stepper"] [data-part="icon-btn"][data-size="sm"]:disabled'),
      1,
      'a stepper at its end can only go back',
    );
    assert.equal(count('#g-chip [data-part="chip"]'), 3);
    assert.equal(count('#g-chip [data-part="chip"] .dot'), 2, 'a chip without a color has no dot');
    assert.equal(count('#g-choice [role="radiogroup"] [data-part="choice"] [data-part="choice-radio"]'), 3);
    assert.equal(count('#g-choice [role="group"] [data-part="choice"] [data-part="choice-checkbox"]'), 2);
    assert.equal(count('#g-choice [data-part="choice"][data-checked]'), 2, 'the picked radio and the ticked box');
    assert.equal(count('#g-choice [data-part="choice"][data-disabled] input:disabled'), 1);
    assert.equal(count('#g-tag [data-part="tag"]'), 6);
    assert.equal(count('#g-tag button[data-part="tag"]'), 2, 'a tag that does something is a button');
    assert.equal(count('#g-tag [data-toned]'), 1);
    assert.equal(count('#g-tag [data-part="tag"][aria-pressed="true"]'), 1);
    assert.equal(
      count('#g-tab [role="tablist"] [data-part="tab"]'),
      6,
      "the editor's row, and the app strip's whose tabs move",
    );
    assert.equal(count('#g-tab [data-part="tab"][data-active] [role="tab"][aria-selected="true"]'), 2);
    assert.equal(count('#g-tab [data-part="tab"] [data-part="tab-close"]'), 6);
    assert.equal(count('#g-list-row [data-part="list-row"]'), 3);
    assert.equal(count('#g-list-row [data-part="list-row"][data-selected]'), 1);
    assert.equal(count('#g-select [data-part="select"] select'), 2);
    assert.equal(count('#g-select [data-part="select"] select:disabled'), 1);
    assert.equal(count('#g-textarea textarea'), 1);
    assert.equal(count('#g-kbd .spin'), 1);
    assert.equal(count('#g-field [data-part="field"]'), 3);
    assert.equal(
      count('#g-field [data-size="md"] [data-part="icon-btn"][data-size="sm"]'),
      1,
      'a field with text offers to clear it',
    );
    assert.equal(count('#g-menu [role="menu"]:not(:has(#theme-github-light, [id^=theme-])) [role="menuitem"]'), 2);
    assert.equal(
      count('#g-menu [popovertarget] [data-part="swatch"]'),
      1,
      'the theme menu shows the theme on its button',
    );
    assert.equal(count('#g-menu [role="menu"]:has([id^=theme-]) [role="menuitem"] [data-part="swatch"]'), 2);
    assert.equal(
      count('#g-menu [role="menu"]:has([id^=theme-]) [data-part="theme-check"]'),
      1,
      'the theme the menu is given is checked',
    );
    assert.equal(count('[data-part="hover-card"]'), 0, 'a hover card waits for the pointer');
    fireEvent.pointerOver($('#g-hover-card [data-part="hover-target"]'));
    await settle();
    assert.equal(count('[data-part="hover-card"][popover="manual"] pre'), 1, 'it says what the name is');
    fireEvent.pointerOut($('#g-hover-card [data-part="hover-target"]'));
    await settle();
    assert.equal(count('[data-part="hover-card"]'), 0, 'and goes with it');
    assert.equal(count('#g-status [data-part="status-letter"]'), 5);
    assert.equal(count('#g-status [data-part="status-badge"]'), 5);
    assert.equal(count('#g-kbd [data-part="kbd-combo"]'), 5);
    assert.equal(count('#g-kbd [data-variant="primary"] kbd'), 2, 'keycaps on a primary button');
    assert.equal(count('#g-kbd [data-part="copy-cmd"]'), 2);
    assert.equal(count('#g-kbd [data-part="copy-cmd"][data-wrap]'), 1, 'a block that wraps its command');
    assert.equal(count('#g-kbd [data-part="progress"]'), 1);
    assert.equal(count('#g-skeleton .skeleton'), 8);
    assert.equal(count('#g-skeleton [data-round]'), 2);
    assert.equal(count('#g-skeleton .skeleton[aria-hidden="true"]'), 8, 'a placeholder says nothing to a reader');
    assert.equal(count('#g-review-skeleton [data-part="review-skeleton"] header'), 1, 'the name is real');
    assert.equal(count('#g-review-skeleton .font-code > .h-\\[1\\.75em\\]'), 48);
    assert.equal(
      count('#g-error-boundary [data-part="crash"][role="alert"] [data-part="copy-cmd"]'),
      1,
      'a crash says what broke',
    );
    assert.equal(count('#g-error-boundary [data-part="crash"] [data-variant="primary"]'), 1, 'and offers a reload');
    assert.equal(count('#g-bars [data-part="header"] [data-part="brand"]'), 1);
    assert.equal(count('#g-bars [data-part="header"] [data-part="swatch"]'), 2);
    assert.equal(count('#g-bars #status[data-kind="failed"] #status-action'), 0, 'the action sits beside the status');
    assert.equal(count('#g-bars [data-part="status-bar"] #status-action'), 1);
    assert.equal(count('#g-bars [data-part="status-bar"] #status-dismiss'), 1, 'and the ×');
    assert.equal(count('#g-bars [data-part="status-notices"] > *'), 3);
    assert.equal(count('#g-bars [data-part="status-notices"] [data-part="notice-dot"]'), 1, 'a plain fact has no dot');
    assert.equal(count('#g-bars [data-part="status-notices"] [data-part="notice-warn"]'), 1, 'a warning, a triangle');

    // a field's clear button empties it and goes
    const field = $('#g-field [data-size="md"]');
    await click(field.querySelector('[data-part="icon-btn"][data-size="sm"]')!);
    assert.equal(field.querySelector('input')!.value, '');
    assert.equal(field.querySelector('[data-part="icon-btn"][data-size="sm"]'), null);

    // its theme is the app's: the strip's button switches it, as on every page
    assert.equal(document.documentElement.dataset.appearance, 'dark');
    await page.push({ ...SANDBOX, theme: LIGHT });
    assert.equal(document.documentElement.dataset.appearance, 'light');
    assert.equal(document.documentElement.style.getPropertyValue('--code-bg'), LIGHT.bg);
    assert.deepEqual(page.calls, [], 'nothing here asks the main process for anything');
  },
);

test('a page is served in the theme: its colors on <html>, and nothing for a color that is not a plain one', () => {
  assert.equal(
    themeAttributes(LIGHT),
    ' data-appearance="light" style="--code-fg:#24292e;--code-bg:#ffffff;--theme-accent:#6f42c1"',
  );
  assert.match(themeAttributes(VESPER), /^ data-appearance="dark" /);
  assert.equal(themeAttributes({ ...LIGHT, accent: 'red;background:url(x)"><script>' }), '');
  assert.match(themeAttributes(LIGHT, 125), /--theme-accent:#6f42c1;zoom:1.25;--ui-zoom:1.25"$/, 'the UI size');
  assert.doesNotMatch(themeAttributes(LIGHT, 100), /zoom/, 'nothing at the default');
  assert.doesNotMatch(themeAttributes(LIGHT, 333), /zoom/, 'nor for a size lens has no step for');
});

pageTest("the launcher follows the viewer's UI size, and drops it at the default", 'launcher', START, async (page) => {
  const root = document.documentElement;
  assert.equal(root.style.getPropertyValue('zoom'), '');
  await page.push({ ...START, zoom: 125 });
  assert.equal(root.style.getPropertyValue('zoom'), '1.25');
  assert.equal(root.style.getPropertyValue('--ui-zoom'), '1.25');
  await page.push({ ...START, zoom: 100 });
  assert.equal(root.style.getPropertyValue('zoom'), '');
  assert.equal(root.style.getPropertyValue('--ui-zoom'), '');
});

// ---- the tab strip ----

const STRIP: StripState = {
  tabs: [
    { id: 1, icon: 'folder', title: 'lens', detail: 'staged changes', canChange: true },
    { id: 2, icon: 'folder', title: 'storefront', detail: 'PR #482', canChange: true },
    { id: 3, icon: 'new', title: 'New tab', detail: '', canChange: false },
  ],
  activeId: 1,
  theme: VESPER,
  platform: 'darwin',
  fullscreen: false,
  hints: false,
  setupMissing: false,
  gitMissing: false,
  update: { kind: 'idle' },
};

pageTest(
  'the strip: the tabs, the one in front, and what applies to the whole app on the right',
  'strip',
  STRIP,
  async (page) => {
    assert.deepEqual(
      $$('[data-tab]').map((tab) => (tab.hasAttribute('data-active') ? '*' : '') + tab.textContent),
      ['*lensstaged changes', 'storefrontPR #482', 'New tab'],
    );
    assert.equal(document.documentElement.dataset.platform, 'darwin');
    assert.deepEqual(
      $$('[data-tab]').map((tab) => tab.querySelectorAll('[aria-label="Change what\'s reviewed"]').length),
      [1, 1, 0],
      'every tab with a review can change it, in front or not',
    );
    assert.deepEqual(
      $$('[data-tab]').map((tab) => tab.querySelectorAll('[data-part="tab-buttons"] button').length),
      [2, 2, 1],
      "a tab's buttons float over its end, keeping no room of their own",
    );

    await click($$('[data-tab] [data-part="tab-main"]')[1]);
    await click($('[aria-label="Change what\'s reviewed"]'));
    await click($('[aria-label="Close storefront"]'));
    await click($('#new-tab'));
    await click($('#setup-btn'));
    await click($('#theme-btn'));
    assert.deepEqual(page.calls.slice(0, 5), [['select', 2], ['change', 1], ['close', 2], ['add'], ['setup']]);
    assert.equal(page.calls[5][0], 'themeMenu', 'the themes open in a menu the main process shows, under the button');
    assert.equal($('#theme-btn').dataset.part, 'icon-btn', "the viewer's own theme button");
    assert.equal($$('#theme-btn [data-part="swatch"]').length, 1);
    assert.deepEqual($$('[role=menu]'), [], 'its menu is not in this page: it would open under the tab');

    // more tabs than fit scroll sideways: the one that comes to the front is brought into sight
    const sighted: (string | undefined)[] = [];
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      sighted.push(this.dataset.tab);
    };
    await page.push({ ...STRIP, activeId: 2, theme: LIGHT, fullscreen: true });
    assert.ok($$('[data-tab]')[1].hasAttribute('data-active'));
    assert.deepEqual(sighted, ['2']);
    assert.equal(document.documentElement.dataset.appearance, 'light');
    assert.ok(document.documentElement.hasAttribute('data-fullscreen'));
  },
);

pageTest("the strip: Setup's button carries a dot while something isn't installed", 'strip', STRIP, async (page) => {
  assert.equal($('#setup-btn').getAttribute('aria-label'), 'App');
  assert.equal($$('#setup-btn .dot').length, 0);

  await page.push({ ...STRIP, setupMissing: true });
  assert.ok($('#setup-btn').hasAttribute('data-missing'));
  assert.equal($$('#setup-btn .dot').length, 1);
  assert.equal($('#setup-btn').getAttribute('aria-label'), 'App: not everything is installed');

  await page.push({ ...STRIP, setupMissing: false });
  assert.ok(!$('#setup-btn').hasAttribute('data-missing'));

  await page.push({
    ...STRIP,
    setupMissing: true,
    gitMissing: true,
    update: { kind: 'failed', label: 'x', detail: 'y' },
  });
  assert.equal(
    $('#setup-btn').getAttribute('aria-label'),
    "App: git wasn't found",
    'no git comes before a failed update',
  );
  assert.ok($$('#setup-btn .dot')[0].className.includes('--danger'));
});

pageTest("the strip: the App button carries the app's update, on every tab", 'strip', STRIP, async (page) => {
  const dot = () => $$('#setup-btn .dot')[0];
  const label = () => $('#setup-btn').getAttribute('aria-label');
  const applying = { kind: 'applying' as const, version: '0.2.0', progress: 0.3 };

  await page.push({ ...STRIP, update: applying });
  assert.equal($('#setup-btn').dataset.update, 'applying');
  assert.equal(label(), 'App: updating to lens 0.2.0');
  assert.ok(dot().classList.contains('pulse'), 'it runs');
  assert.ok(dot().className.includes('--accent'));

  await page.push({ ...STRIP, setupMissing: true, update: applying });
  assert.equal(label(), 'App: updating to lens 0.2.0', 'an update running says so first');

  const offered = {
    kind: 'available' as const,
    version: '0.2.0',
    canApply: true,
    folder: '/Applications',
    notes: null,
  };
  await page.push({ ...STRIP, setupMissing: true, update: offered });
  assert.equal(label(), 'App: not everything is installed', 'what needs you comes before what is offered');
  assert.ok(dot().className.includes('--risk'));

  await page.push({ ...STRIP, update: offered });
  assert.equal(label(), 'App: lens 0.2.0 is available');
  assert.ok(!dot().classList.contains('pulse'));

  const failed = { kind: 'failed' as const, label: "Couldn't update to 0.2.0", detail: 'GitHub answered 503.' };
  await page.push({ ...STRIP, update: failed });
  assert.equal(label(), "App: Couldn't update to 0.2.0");
  assert.ok(dot().className.includes('--risk'));

  await page.push({ ...STRIP, update: { kind: 'current' } });
  assert.equal($$('#setup-btn .dot').length, 0);
  assert.ok(!$('#setup-btn').hasAttribute('data-update'));
});

pageTest('the strip: ⌘ held alone numbers the tabs, the ninth key the last one', 'strip', STRIP, async (page) => {
  const hints = () => $$('[data-tab]').map((tab) => tab.querySelector('[data-part="kbd-combo"]')?.textContent ?? '');
  assert.deepEqual(hints(), ['', '', ''], 'no numbers until the main process says ⌘ is held');

  await page.push({ ...STRIP, hints: true });
  assert.deepEqual(hints(), ['1', '2', '3']);
  assert.ok($('[role=tablist]').hasAttribute('data-hints'));

  const tabs = Array.from({ length: 11 }, (_, index) => ({ ...STRIP.tabs[0], id: index + 1, title: 'tab' + index }));
  await page.push({ ...STRIP, tabs, hints: true });
  assert.deepEqual(hints(), ['1', '2', '3', '4', '5', '6', '7', '8', '', '', '9'], '⌘9 is the last tab, past eight');

  await page.push({ ...STRIP, tabs, hints: false });
  assert.deepEqual(hints(), Array(11).fill(''));
});

/** Lays the strip's tabs out side by side, 100px wide with a 4px gap, in a 1000px row. */
function layOutTabs() {
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const index = this.dataset.part === 'tab' ? $$('[data-part="tab"]').indexOf(this) : -1;
    const [left, width] = index === -1 ? [0, 1000] : [index * 104, 100];
    return { left, right: left + width, width, top: 0, bottom: 30, height: 30, x: left, y: 0 } as DOMRect;
  };
}

function pointer(type: string, clientX: number, target: EventTarget = window) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX }));
}

pageTest('the strip: a tab dragged along it moves there, and the drop is no click', 'strip', STRIP, async (page) => {
  layOutTabs();
  const order = () => $$('[data-tab]').map((tab) => tab.dataset.tab);
  pointer('pointerdown', 50, $$('[data-tab]')[0]);
  pointer('pointermove', 160);
  assert.ok($$('[data-tab]')[0].hasAttribute('data-dragging'));
  assert.match($$('[data-tab]')[1].style.transform, /-104px/, 'the tab it passed made room');
  pointer('pointermove', 400);
  pointer('pointerup', 400);
  fireEvent.click($$('[data-tab]')[2].querySelector('[data-part="tab-main"]')!);
  await settle();
  assert.deepEqual(order(), ['2', '3', '1'], 'drawn in its new place at once, held against the end');
  assert.deepEqual(page.calls, [['move', 1, 2]], 'the click that ended it picked nothing');

  // the main process's answer has the same order: nothing moves again
  await page.push({ ...STRIP, tabs: [STRIP.tabs[1], STRIP.tabs[2], STRIP.tabs[0]] });
  assert.deepEqual(order(), ['2', '3', '1']);
});

pageTest(
  'the strip: a press that barely moves is a click, and Esc puts a dragged tab back',
  'strip',
  STRIP,
  async (page) => {
    layOutTabs();
    const main = $$('[data-tab]')[1].querySelector('[data-part="tab-main"]')!;
    pointer('pointerdown', 150, main);
    pointer('pointermove', 152);
    pointer('pointerup', 152);
    await click(main);
    assert.deepEqual(page.calls, [['select', 2]]);

    pointer('pointerdown', 150, main);
    pointer('pointermove', 10);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    pointer('pointerup', 10);
    await settle();
    assert.deepEqual(page.calls, [['select', 2]], 'no move');
    assert.deepEqual(
      $$('[data-tab]').map((tab) => tab.dataset.tab),
      ['1', '2', '3'],
    );
    assert.equal($$('[data-tab]')[0].style.transform, '', 'the tabs it passed are back');

    // a press on a tab's own button is that button's
    pointer('pointerdown', 250, $('[aria-label="Close New tab"]'));
    pointer('pointermove', 10);
    pointer('pointerup', 10);
    assert.ok(!$$('[data-tab]')[2].hasAttribute('data-dragging'));
  },
);

// ---- the strip's theme menu ----

const MENU: MenuState = { theme: VESPER, themes: [VESPER, LIGHT], at: null };

pageTest(
  "the theme menu: the viewer's list where the strip's button is, a pick by name, and gone when closed",
  'menu',
  MENU,
  async (page) => {
    assert.deepEqual($$('[role=menu]'), [], 'closed: the page is a clear sheet');

    await page.push({ ...MENU, at: { right: 1100, top: 46 } });
    assert.equal($('#theme-menu').dataset.part, 'menu');
    assert.deepEqual([$('#theme-menu').style.top, $('#theme-menu').style.right], ['46px', '220px']);
    assert.deepEqual(
      $$('#theme-menu [role=menuitem]').map(
        (item) => item.textContent + (item.querySelector('[data-part="theme-check"]') ? ' ✓' : ''),
      ),
      ['vesper ✓', 'github-light'],
    );
    assert.equal(document.documentElement.style.getPropertyValue('--theme-accent'), VESPER.accent);

    await click($('#theme-vesper'));
    assert.deepEqual(page.calls, [], 'the theme it is in is not a pick');
    await click($('#theme-github-light'));
    assert.deepEqual(page.calls.at(-1), ['pick', 'github-light']);

    await page.push({ ...MENU, theme: LIGHT, at: null });
    assert.deepEqual($$('[role=menu]'), []);
    assert.equal(document.documentElement.dataset.appearance, 'light');
  },
);
