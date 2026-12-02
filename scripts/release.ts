// bun run release: the release workflow (.github/workflows/macos-app.yml) from this Mac, for when
// GitHub Actions can't run it. The same release-please opens the release PR; the app is tested and
// built from it before the one question, and only a yes merges, tags and attaches the zip.
// `--dry-run` does all of it but what changes GitHub, on main as it is there.
//
// What is released is GitHub's main, built in a worktree of its own, so this checkout doesn't
// matter. Each run starts from what GitHub has, so one that stopped halfway (or that the workflow
// overtook) is finished by running it again.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { APP_ASSET, REPOSITORY } from '../src/desktop/shared/release.ts';

const RELEASE_PLEASE = 'release-please@17.11.2';
const PR_BRANCH = 'release-please--branches--main--components--lens';
const MANIFEST = '.release-please-manifest.json';

const root = resolve(import.meta.dirname, '..');
const dryRun = process.argv.includes('--dry-run');

// Failures name the command without its arguments past the second: release-please's hold the token
function run(command: string, args: string[], cwd = root): void {
  const { status, error } = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (status !== 0)
    throw new Error(`${command} ${args.slice(0, 2).join(' ')} failed${error ? `: ${error.message}` : ''}`);
}

function read(command: string, args: string[]): string {
  const { status, stdout, error } = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (status !== 0)
    throw new Error(`${command} ${args.slice(0, 2).join(' ')} failed${error ? `: ${error.message}` : ''}`);
  return stdout.trim();
}

const git = (...args: string[]) => read('git', args);
const gh = (...args: string[]) => read('gh', [...args, '--repo', REPOSITORY]);

function releasePlease(command: 'release-pr' | 'github-release', ...flags: string[]): void {
  const target = [`--token=${read('gh', ['auth', 'token'])}`, `--repo-url=${REPOSITORY}`, '--target-branch=main'];
  run(process.execPath, ['x', RELEASE_PLEASE, command, ...target, ...flags]);
}

function versionAt(commit: string): string {
  return JSON.parse(git('show', `${commit}:${MANIFEST}`))['.'];
}

// From the list, where a release that isn't there and a GitHub that doesn't answer differ
function isReleased(tag: string): boolean {
  const releases: { tagName: string }[] = JSON.parse(gh('release', 'list', '--limit', '100', '--json', 'tagName'));
  return releases.some((release) => release.tagName === tag);
}

function hasApp(tag: string): boolean {
  const { assets }: { assets: { name: string }[] } = JSON.parse(gh('release', 'view', tag, '--json', 'assets'));
  return assets.some((asset) => asset.name === APP_ASSET);
}

function checkMachine(): void {
  if (process.platform !== 'darwin' || process.arch !== 'arm64')
    throw new Error('the app is built on an Apple silicon Mac');
}

/** Runs `use` with the zip of the app built from `commit`, which is gone afterwards. */
function withApp(commit: string, use: (zip: string) => void): void {
  const folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'lens-release-')));
  const checkout = join(folder, 'lens');
  try {
    run('git', ['worktree', 'add', '--detach', checkout, commit]);
    run(process.execPath, ['install', '--frozen-lockfile'], checkout);
    run(process.execPath, ['run', 'test'], checkout);
    run(process.execPath, ['run', 'app:zip'], checkout);
    use(join(checkout, 'release', APP_ASSET));
  } finally {
    rmSync(folder, { recursive: true, force: true });
    spawnSync('git', ['worktree', 'prune'], { cwd: root });
  }
}

function confirmed(question: string): void {
  if (!confirm(question)) throw new Error('stopped; run it again to go on from here');
}

/** Tags the merged release (unless the workflow did) and attaches the app (unless it's there). */
function publish(tag: string, zip: string): void {
  if (!isReleased(tag)) releasePlease('github-release');
  if (!isReleased(tag)) throw new Error(`GitHub has no ${tag} release yet: run it again in a minute`);
  if (!hasApp(tag)) run('gh', ['release', 'upload', tag, zip, '--repo', REPOSITORY]);
  console.log(`\nhttps://github.com/${REPOSITORY}/releases/tag/${tag}`);
}

/** A release merged on main that lacks its tag or its app. */
function finish(tag: string): void {
  const commit = git('log', '-1', '--format=%H', 'origin/main', '--', MANIFEST);
  console.log(`${tag} is merged but not fully released: finishing it`);
  withApp(commit, (zip) => {
    if (dryRun) return;
    confirmed(`Publish ${tag}?`);
    publish(tag, zip);
  });
}

function releaseNext(): void {
  if (dryRun) {
    releasePlease('release-pr', '--dry-run');
    withApp('origin/main', () => {});
    return;
  }
  releasePlease('release-pr');
  const prs: { number: number; headRefOid: string; title: string; body: string }[] = JSON.parse(
    gh('pr', 'list', '--state', 'open', '--head', PR_BRANCH, '--json', 'number,headRefOid,title,body'),
  );
  const pr = prs[0];
  if (!pr) {
    console.log('nothing to release');
    return;
  }
  git('fetch', 'origin', PR_BRANCH);
  const tag = `v${versionAt(pr.headRefOid)}`;
  withApp(pr.headRefOid, (zip) => {
    console.log(`\n${pr.title} (#${pr.number})\n\n${pr.body}\n`);
    confirmed(`Merge it and publish ${tag}?`);
    const head = ['--match-head-commit', pr.headRefOid];
    run('gh', ['pr', 'merge', String(pr.number), '--squash', ...head, '--repo', REPOSITORY]);
    git('fetch', 'origin', 'main');
    const merged = git('log', '-1', '--format=%H', 'origin/main', '--', MANIFEST);
    // main moved on under the PR (or the fetch was too early): the zip isn't what would be tagged
    if (git('rev-parse', `${merged}^{tree}`) !== git('rev-parse', `${pr.headRefOid}^{tree}`))
      throw new Error('what was merged is not what was built: run it again to build that');
    publish(tag, zip);
  });
}

try {
  checkMachine();
  git('fetch', 'origin', 'main');
  const unpushed = git('log', '--oneline', 'origin/main..main');
  if (unpushed) console.log(`not pushed, so not in this release:\n${unpushed}\n`);
  const tag = `v${versionAt('origin/main')}`;
  if (isReleased(tag) && hasApp(tag)) releaseNext();
  else finish(tag);
} catch (error) {
  console.error(`release: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
