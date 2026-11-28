import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { resolvePr } from '../src/cli-app/pr.ts';
import { gh, parseOpenPrs } from '../src/cli-app/prcli/gh.ts';
import { prCliIntegration } from '../src/cli-app/integrations.ts';
import type { PrCli } from '../src/cli-app/prcli/index.ts';

const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

/** Runs `body` with LENS_GH pointing at the fake, the FAKE_GH_* values set, and a log of its runs. */
async function withFakeGh(vars: Record<string, string>, body: (log: () => string[][]) => Promise<void>) {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'lens-gh-')));
  const fake = join(dir, 'gh');
  writeFileSync(
    fake,
    `#!/bin/sh\nexec '${process.execPath}' '${join(import.meta.dirname, 'fixtures', 'fakeGh.ts')}' "$@"\n`,
  );
  chmodSync(fake, 0o755);
  const logFile = join(dir, 'log');
  writeFileSync(logFile, '');
  const saved = { ...process.env };
  Object.assign(process.env, { LENS_GH: fake, FAKE_GH_LOG: logFile, ...vars });
  try {
    await body(() =>
      readFileSync(logFile, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line)),
    );
  } finally {
    process.env = saved;
    rmSync(dir, { recursive: true, force: true });
  }
}

test.skipIf(process.platform === 'win32')('gh: installed and logged in, or not, as its status says', async () => {
  await withFakeGh({}, async () => {
    assert.deepEqual(await gh.status(), { path: process.env.LENS_GH, version: '2.106.0', problem: null });
    process.env.FAKE_GH_AUTH = 'out';
    assert.equal((await gh.status()).problem, 'logged-out');
  });
  const saved = { ...process.env };
  process.env.LENS_GH = '';
  process.env.PATH = '/nowhere';
  try {
    // no gh anywhere it looks (the installers' folders may still have one on this machine)
    const status = await gh.status();
    assert.ok(status.problem === 'missing' || status.path !== null);
  } finally {
    process.env = saved;
  }
});

test.skipIf(process.platform === 'win32')(
  "gh: a PR's facts and the open PRs, asked of the named repository; null when gh can't say",
  async () => {
    const pr = JSON.stringify({ baseRefName: 'dev', title: 'Fix the total', url: 'https://github.com/o/r/pull/7' });
    const prs = JSON.stringify([
      {
        number: 7,
        title: 'Fix the total',
        author: { login: 'ana' },
        isDraft: false,
        updatedAt: '2026-11-28T10:00:00Z',
      },
      {
        number: 6,
        title: 'New onboarding',
        author: { login: 'ben' },
        isDraft: true,
        updatedAt: '2026-11-27T10:00:00Z',
      },
    ]);
    await withFakeGh({ FAKE_GH_PR: pr, FAKE_GH_PRS: prs }, async (log) => {
      assert.deepEqual(await gh.pr({ owner: 'o', repo: 'r', number: 7 }, tmpdir()), {
        base: 'dev',
        title: 'Fix the total',
        url: 'https://github.com/o/r/pull/7',
      });
      assert.deepEqual(
        (await gh.openPrs('o', 'r', tmpdir()))?.map((open) => [open.number, open.author, open.draft]),
        [
          [7, 'ana', false],
          [6, 'ben', true],
        ],
      );
      for (const args of log()) if (args[0] === 'pr') assert.ok(args.includes('--repo') && args.includes('o/r'));
    });
    await withFakeGh({}, async () => {
      assert.equal(await gh.pr({ owner: 'o', repo: 'r', number: 7 }, tmpdir()), null, 'no access: not known');
      assert.equal(await gh.openPrs('o', 'r', tmpdir()), null);
    });
  },
);

test('parseOpenPrs keeps the entries it can read', () => {
  assert.equal(parseOpenPrs({ not: 'a list' }), null);
  assert.deepEqual(parseOpenPrs([{ number: 'x' }, { number: 3, title: 'Ok', author: null }]), [
    { number: 3, title: 'Ok', author: 'unknown', draft: false, updatedAt: '' },
  ]);
});

test('the PR CLI on the App page: its words for each state', () => {
  const status = { path: '/opt/homebrew/bin/gh', version: '2.106.0', problem: null };
  assert.deepEqual(prCliIntegration(gh, status), {
    id: 'gh',
    kind: 'prs',
    name: 'GitHub CLI',
    required: false,
    state: 'ready',
    says: 'lens asks GitHub CLI about pull requests.',
    label: 'Ready',
    found: '/opt/homebrew/bin/gh · 2.106.0',
    loginCommand: null,
  });
  assert.equal(prCliIntegration(gh, { ...status, problem: 'logged-out' }).loginCommand, 'gh auth login');
  assert.equal(
    prCliIntegration(gh, { path: null, version: null, problem: 'missing' }).says,
    'Install GitHub CLI to use it for pull requests.',
  );
});

/**
 * A clone whose origin is "github.com/o/r", rewritten to a local bare repository: main, and dev
 * one commit past it; PR 7 branches off dev and GitHub serves no merge ref for it (closed, or in
 * conflict), so git alone can only guess the base.
 */
function prRepo(): { clone: string; mainBase: string; devBase: string; done: () => void } {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'lens-pr-')));
  const work = join(dir, 'work');
  const bare = join(dir, 'remote.git');
  execFileSync('git', ['init', '-q', '-b', 'main', work]);
  const commit = (file: string, text: string) => {
    writeFileSync(join(work, file), text);
    git(work, 'add', file);
    git(work, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', file);
    return git(work, 'rev-parse', 'HEAD');
  };
  const mainBase = commit('a.txt', 'one\n');
  git(work, 'checkout', '-q', '-b', 'dev');
  const devBase = commit('b.txt', 'two\n');
  git(work, 'checkout', '-q', '-b', 'feature');
  const head = commit('c.txt', 'three\n');
  execFileSync('git', ['clone', '-q', '--bare', work, bare]);
  git(bare, 'update-ref', 'refs/pull/7/head', head);
  git(bare, 'update-ref', '-d', 'refs/heads/feature');
  git(bare, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  const clone = join(dir, 'clone');
  execFileSync('git', ['clone', '-q', bare, clone]);
  git(clone, 'remote', 'set-url', 'origin', 'https://github.com/o/r.git');
  git(clone, 'config', `url.${bare}.insteadOf`, 'https://github.com/o/r.git');
  return { clone, mainBase, devBase, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("resolvePr: the CLI's base wins over the guess, and brings the title; a CLI that can't say changes nothing", async () => {
  const { clone, mainBase, devBase, done } = prRepo();
  const cli = (facts: Awaited<ReturnType<PrCli['pr']>>): PrCli => ({ ...gh, pr: async () => facts });
  try {
    const alone = await resolvePr('7', clone);
    assert.equal(alone.guessedBase, 'main', 'git alone: the default branch, said to be a guess');
    assert.equal(alone.diffArgs[0], mainBase);
    assert.equal(alone.title, null);

    const told = await resolvePr('7', clone, cli({ base: 'dev', title: 'Fix the total', url: '' }));
    assert.equal(told.guessedBase, null);
    assert.equal(told.diffArgs[0], devBase, "diffed from the PR's own base");
    assert.equal(told.title, 'Fix the total');

    assert.deepEqual(await resolvePr('7', clone, cli(null)), alone);
    const gone = await resolvePr('7', clone, cli({ base: 'deleted', title: 'T', url: '' }));
    assert.equal(gone.guessedBase, 'main', 'a base the remote no longer has: the guess, as without a CLI');
  } finally {
    done();
  }
});
