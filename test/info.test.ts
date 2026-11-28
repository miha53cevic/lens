import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { lensInfo, runInfo } from '../src/cli-app/info.ts';
import { parseWorktrees } from '../src/cli-app/git.ts';
import { toPosix } from '../src/cli-app/paths.ts';
import { writeSettings } from '../src/cli-app/summary/settings.ts';
import { lavishIntegration } from '../src/cli-app/integrations.ts';
import type { LavishSetup } from '../src/cli-app/api/contract.ts';
import manifest from '../package.json' with { type: 'json' };

/** Runs `fn` in a fresh temp git repo (branch "main", one commit), cleaned up afterwards. */
async function withRepo(fn: (dir: string, git: (...args: string[]) => string) => Promise<void>): Promise<void> {
  // the real path: Windows' temp dir can come as a short 8.3 name, which git resolves differently
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'lens-info-')));
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  try {
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 't@t');
    git('config', 'user.name', 't');
    writeFileSync(join(dir, 'a.ts'), 'export const a = 1;\n');
    writeFileSync(join(dir, 'b.ts'), 'export const b = 1;\n');
    git('add', '-A');
    git('commit', '-qm', 'base');
    await fn(dir, git);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("lens info: the branch, what's changed and staged, and how far ahead of the base", async () => {
  await withRepo(async (dir, git) => {
    git('checkout', '-qb', 'feature');
    writeFileSync(join(dir, 'c.ts'), 'export const c = 1;\n');
    git('add', '-A');
    git('commit', '-qm', 'one');
    writeFileSync(join(dir, 'c.ts'), 'export const c = 2;\n');
    git('commit', '-qam', 'two');

    writeFileSync(join(dir, 'a.ts'), 'export const a = 2;\n'); // changed, not staged
    writeFileSync(join(dir, 'b.ts'), 'export const b = 2;\n');
    git('add', 'b.ts'); // staged
    writeFileSync(join(dir, 'new.ts'), 'export const fresh = 1;\n'); // untracked: `lens diff` shows it as added
    writeFileSync(join(dir, '.gitignore'), 'ignored.ts\n');
    git('add', '.gitignore');
    writeFileSync(join(dir, 'ignored.ts'), 'export const ignored = 1;\n'); // ignored: not a change

    const { repo, git: gitVersion, version } = await lensInfo(dir);
    assert.ok(repo);
    assert.match(gitVersion ?? '', /^\d+\.\d+/);
    assert.match(version, /^\d+\.\d+\.\d+/);
    assert.equal(repo.root, toPosix(dir));
    assert.equal(repo.branch, 'feature');
    assert.deepEqual(repo.branches, ['feature', 'main']);
    assert.equal(repo.base, 'main', 'no remote: a local main is the base');
    assert.equal(repo.ahead, 2);
    assert.equal(repo.changed, 2, 'a.ts, and the untracked new.ts');
    assert.equal(repo.staged, 2, 'b.ts and .gitignore');
    assert.equal(repo.github, null);
  });
});

test('lens info: from a subfolder, with a GitHub remote and a base of your choosing', async () => {
  await withRepo(async (dir, git) => {
    git('remote', 'add', 'origin', 'git@github.com:acme/storefront.git');
    git('checkout', '-qb', 'release');
    git('checkout', '-qb', 'feature');
    writeFileSync(join(dir, 'a.ts'), 'export const a = 3;\n');
    git('commit', '-qam', 'work');
    mkdirSync(join(dir, 'src'));

    const { repo } = await lensInfo(join(dir, 'src'), { base: 'release' });
    assert.ok(repo);
    assert.equal(repo.root, toPosix(dir), "the repository's root, not the folder asked from");
    assert.deepEqual(repo.github, { remote: 'origin', owner: 'acme', repo: 'storefront' });
    assert.equal(repo.base, 'release');
    assert.equal(repo.ahead, 1);

    await assert.rejects(lensInfo(dir, { base: 'nope' }), /"nope" is not a branch or commit here/);
  });
});

test("lens info: the remote's default branch is the base, by its local name when there is one", async () => {
  await withRepo(async (dir, git) => {
    git('branch', '-m', 'trunk');
    git('update-ref', 'refs/remotes/origin/trunk', 'HEAD');
    git('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/trunk');
    git('checkout', '-qb', 'feature');
    assert.equal((await lensInfo(dir)).repo?.base, 'trunk');

    git('branch', '-D', 'trunk');
    assert.equal((await lensInfo(dir)).repo?.base, 'origin/trunk', 'no local copy: the remote-tracking branch');
  });
});

test("lens info: a branch started off another marks only its own commits, whatever main's state", async () => {
  await withRepo(async (dir, git) => {
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('checkout', '-qb', 'parent');
    git('commit', '-q', '--allow-empty', '-m', 'the parent');
    git('push', '-q', '.', 'parent:refs/remotes/origin/parent');
    git('checkout', '-qb', 'feature');
    git('commit', '-q', '--allow-empty', '-m', 'pushed');
    git('push', '-q', '.', 'feature:refs/remotes/origin/feature');
    git('commit', '-q', '--allow-empty', '-m', 'not pushed');
    git('branch', '-D', 'parent');

    const { repo } = await lensInfo(dir);
    assert.deepEqual(
      repo!.commits.map(({ subject, onBranch }) => ({ subject, onBranch })),
      [
        { subject: 'not pushed', onBranch: true },
        { subject: 'pushed', onBranch: true },
        { subject: 'the parent', onBranch: false },
        { subject: 'base', onBranch: false },
      ],
      'the remote parent has its commit; the branch’s own remote copy takes none',
    );

    git('checkout', '-q', '--detach');
    assert.ok(
      (await lensInfo(dir)).repo!.commits.every((commit) => !commit.onBranch),
      'detached: no branch',
    );
  });
});

test("lens info: a local base that's only behind its remote copy gives way to it", async () => {
  await withRepo(async (dir, git) => {
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
    git('checkout', '-qb', 'merged');
    writeFileSync(join(dir, 'c.ts'), 'export const c = 1;\n');
    git('add', '-A');
    git('commit', '-qm', 'merged since');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('checkout', '-qb', 'feature');
    writeFileSync(join(dir, 'd.ts'), 'export const d = 1;\n');
    git('add', '-A');
    git('commit', '-qm', 'mine');

    const stale = (await lensInfo(dir)).repo!;
    assert.equal(stale.base, 'origin/main', 'main was never pulled');
    assert.equal(stale.ahead, 1);
    assert.deepEqual(
      stale.commits.map(({ subject, onBranch }) => ({ subject, onBranch })),
      [
        { subject: 'mine', onBranch: true },
        { subject: 'merged since', onBranch: false },
        { subject: 'base', onBranch: false },
      ],
    );

    git('checkout', '-q', 'main');
    git('commit', '-q', '--allow-empty', '-m', 'local only');
    git('checkout', '-q', 'feature');
    assert.equal((await lensInfo(dir)).repo?.base, 'main', 'a main with its own commits stays the base');

    assert.equal((await lensInfo(dir, { base: 'main' })).repo?.base, 'main', 'a chosen base is kept');
  });
});

test("lens info: HEAD's commits along first parents, the branch's own marked", async () => {
  await withRepo(async (dir, git) => {
    git('checkout', '-qb', 'side');
    writeFileSync(join(dir, 'side.ts'), 'export const side = 1;\n');
    git('add', '-A');
    git('commit', '-qm', 'on the side');
    git('checkout', '-q', 'main');
    git('checkout', '-qb', 'feature');
    writeFileSync(join(dir, 'c.ts'), 'export const c = 1;\n');
    git('add', '-A');
    git('commit', '-qm', 'one\n\nthe body is left out');
    git('merge', '-q', '--no-ff', '-m', 'merge side', 'side');

    const { repo } = await lensInfo(dir);
    const sha = (rev: string) => git('rev-parse', rev).trim();
    assert.deepEqual(
      repo!.commits.map(({ sha, parent, subject, author, onBranch }) => ({ sha, parent, subject, author, onBranch })),
      [
        { sha: sha('HEAD'), parent: sha('HEAD^1'), subject: 'merge side', author: 't', onBranch: true },
        { sha: sha('HEAD~1'), parent: sha('main'), subject: 'one', author: 't', onBranch: true },
        { sha: sha('main'), parent: null, subject: 'base', author: 't', onBranch: false },
      ],
      'the merged commit is not in the line, the root has no parent',
    );
    assert.ok(Math.abs(repo!.commits[0].date - Date.now() / 1000) < 600, 'in seconds');
  });
});

test("lens info: --commits lists that many of HEAD's commits, and takes only a sensible count", async () => {
  await withRepo(async (dir, git) => {
    for (const name of ['one', 'two', 'three']) git('commit', '-q', '--allow-empty', '-m', name);
    assert.equal((await lensInfo(dir)).repo!.commits.length, 4, 'fewer than the default: all of them');
    assert.deepEqual(
      (await lensInfo(dir, { commits: 2 })).repo!.commits.map((commit) => commit.subject),
      ['three', 'two'],
    );
    await assert.rejects(runInfo(['--commits', '0'], dir, true, null), /--commits needs a whole number from 1 to 200/);
    await assert.rejects(runInfo(['--commits'], dir, true, null), /--commits needs a whole number/);
  });
});

test("lens info: a shallow clone leaves out its oldest commit, whose parent git doesn't have", async () => {
  await withRepo(async (dir, git) => {
    for (const name of ['one', 'two']) {
      writeFileSync(join(dir, name + '.ts'), 'export const x = 1;\n');
      git('add', '-A');
      git('commit', '-qm', name);
    }
    const clone = dir + '-shallow';
    execFileSync('git', [
      'clone',
      '-q',
      '--depth',
      '2',
      'file://' + (toPosix(dir).startsWith('/') ? '' : '/') + toPosix(dir),
      clone,
    ]);
    try {
      const { repo } = await lensInfo(clone);
      assert.deepEqual(
        repo!.commits.map((commit) => commit.subject),
        ['two'],
        '"one" shows no parent here but has one: picking it would show the whole repository added',
      );
    } finally {
      rmSync(clone, { recursive: true, force: true });
    }
  });
});

test('lens info: a detached HEAD, a repository without commits, and no repository at all', async () => {
  await withRepo(async (dir, git) => {
    git('checkout', '-q', '--detach');
    const { repo } = await lensInfo(dir);
    assert.equal(repo?.branch, null);
    assert.match(repo?.head ?? '', /^[0-9a-f]{7,}$/);
  });

  const empty = realpathSync.native(mkdtempSync(join(tmpdir(), 'lens-info-empty-')));
  try {
    assert.equal((await lensInfo(empty)).repo, null, 'not a repository');
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: empty });
    const { repo } = await lensInfo(empty);
    assert.ok(repo, 'a repository before its first commit');
    assert.equal(repo.head, null);
    assert.equal(repo.branch, 'main');
    assert.equal(repo.ahead, null);
    assert.deepEqual(repo.branches, []);
    assert.deepEqual(repo.commits, []);
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

test("lens info --themes: the theme menu's themes with their colors, the config's own first", async () => {
  await withRepo(async (dir) => {
    assert.equal((await lensInfo(dir)).themes, undefined, 'only when asked: loading them takes a moment');
    const plain = await lensInfo(dir, { themes: true });
    assert.equal(plain.theme, 'andromeda-italic');
    assert.equal(plain.themes?.[0].name, 'andromeda-italic');
    assert.match(plain.themes?.[0].accent ?? '', /^#[0-9a-f]{3,8}$/i);

    writeFileSync(join(dir, '.lens.json'), JSON.stringify({ theme: 'poimandres' }));
    const custom = await lensInfo(dir, { themes: true });
    assert.equal(custom.theme, 'poimandres');
    assert.equal(custom.themes?.[0].name, 'poimandres', 'a theme outside the menu is listed too');

    const asked = await lensInfo(dir, { themes: true, theme: 'monokai' });
    assert.equal(asked.theme, 'monokai', "--theme goes before the config's");
    assert.equal(asked.themes?.length, plain.themes?.length, "one of the menu's own isn't listed twice");
    await assert.rejects(lensInfo(dir, { theme: 'nope' }), /unknown theme "nope"/);
  });
});

test("lens --version prints package.json's version", () => {
  const cli = join(import.meta.dirname, '..', 'src', 'cli-app', 'cli.ts');
  const out = execFileSync(process.execPath, [cli, '--version'], { encoding: 'utf8' });
  assert.equal(out.trim(), 'lens ' + manifest.version);
});

test("lens info: the repository's worktrees, from any of them, the main one first", async () => {
  await withRepo(async (dir, git) => {
    const feature = dir + '-feature';
    const gone = dir + '-gone';
    git('worktree', 'add', '-q', '-b', 'feature', feature);
    git('worktree', 'add', '-q', '--detach', gone);
    rmSync(gone, { recursive: true, force: true }); // git still lists it, as prunable
    try {
      const head = git('rev-parse', '--short=7', 'HEAD').trim();
      const expected = [
        { root: toPosix(dir), branch: 'main', head, missing: false },
        { root: toPosix(feature), branch: 'feature', head, missing: false },
        { root: toPosix(gone), branch: null, head, missing: true },
      ];

      const { repo } = await lensInfo(feature);
      assert.ok(repo);
      assert.equal(repo.root, toPosix(feature), 'a linked worktree is a repository of its own, at its own root');
      assert.equal(repo.main, toPosix(dir));
      assert.deepEqual(repo.worktrees, expected);

      const fromMain = (await lensInfo(dir)).repo;
      assert.equal(fromMain?.main, toPosix(dir));
      assert.deepEqual(fromMain?.worktrees, expected);
    } finally {
      git('worktree', 'remove', '--force', feature);
      git('worktree', 'prune');
    }
  });
});

test('parseWorktrees: both of git porcelain forms, a bare main worktree left out', () => {
  const plain = [
    'worktree /srv/app.git',
    'bare',
    '',
    'worktree /srv/app',
    'HEAD 0123456789abcdef0123456789abcdef01234567',
    'branch refs/heads/main',
    '',
    'worktree /srv/new',
    'HEAD 0000000000000000000000000000000000000000',
    'branch refs/heads/fresh',
    'locked',
    '',
  ].join('\n');
  const expected = {
    main: '/srv/app.git',
    worktrees: [
      { root: '/srv/app', branch: 'main', head: '0123456', missing: false },
      { root: '/srv/new', branch: 'fresh', head: null, missing: false },
    ],
  };
  assert.deepEqual(parseWorktrees(plain, false), expected);
  assert.deepEqual(parseWorktrees(plain.replaceAll('\n', '\0'), true), expected);
  assert.equal(parseWorktrees('', true), null);
});

test('lens info: the picked agent and whether it can run; nothing checked while none is picked', async () => {
  await withRepo(async (dir) => {
    const fake = join(dir, '.fake-claude');
    writeFileSync(
      fake,
      `#!/bin/sh\nexec '${process.execPath}' '${join(import.meta.dirname, 'fixtures', 'fakeClaude.ts')}' "$@"\n`,
    );
    chmodSync(fake, 0o755);
    const saved = { ...process.env };
    process.env.LENS_CLAUDE = fake;
    try {
      assert.equal((await lensInfo(dir)).agent, null);
      writeFileSync(join(dir, '.lens.json'), JSON.stringify({ agent: 'claude' }));
      assert.deepEqual((await lensInfo(dir)).agent, {
        id: 'claude',
        name: 'Claude Code',
        loginCommand: 'claude auth login',
        path: fake,
        version: '2.1.311',
        problem: null,
      });
      process.env.FAKE_CLAUDE_AUTH = 'out';
      assert.equal((await lensInfo(dir)).agent?.problem, 'logged-out');
      assert.equal((await lensInfo(dir)).integrations, undefined, 'only when asked');
      writeFileSync(join(dir, '.lens.json'), JSON.stringify({ agent: 'claude', planTab: true }));
      const listed = (await lensInfo(dir, { integrations: true })).integrations!;
      assert.deepEqual(
        listed.map((integration) => integration.id),
        ['git', 'claude', 'lavish'],
      );
      assert.equal(listed[0].state, 'ready');
      assert.deepEqual(listed[1], {
        id: 'claude',
        kind: 'agent',
        name: 'Claude Code',
        required: false,
        state: 'logged-out',
        says: 'Installed, but not logged in. Log in once in a terminal:',
        label: 'Not logged in',
        found: fake + ' · 2.1.311',
        loginCommand: 'claude auth login',
      });
      writeFileSync(join(dir, '.lens.json'), JSON.stringify({ agent: 'claude' }));
      // the reader's pick wins over the config's, as the other switches do: none picked here
      writeSettings({ agent: null });
      assert.equal((await lensInfo(dir)).agent, null);
    } finally {
      writeSettings({ agent: undefined });
      process.env = saved;
    }
  });
});

test('lavishIntegration: the first thing Lavish lacks, in the order it needs them', () => {
  const ready: LavishSetup = { skill: '~/.claude/skills/lavish', node: '22.11.0', nodeNeeded: 22, cli: 'npx' };
  assert.equal(lavishIntegration(ready).state, 'ready');
  assert.equal(lavishIntegration(ready).found, '~/.claude/skills/lavish · node 22.11.0 · npx');
  const said = (setup: Partial<LavishSetup>) => lavishIntegration({ ...ready, ...setup });
  assert.equal(said({ node: null, cli: null }).says, 'Install node 22 or newer to use Lavish.');
  assert.equal(said({ node: '18.19.0', cli: null }).label, 'Needs node 22');
  assert.equal(said({ cli: null }).says, "Install Lavish's CLI, or npm's npx, to use Lavish.");
  assert.equal(said({ skill: null }).says, "Install the Lavish skill to see your agent's plans in the Plan tab.");
  assert.ok([said({ node: null }), said({ skill: null })].every((one) => one.state === 'missing' && !one.required));
});
