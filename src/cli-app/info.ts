import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { basename } from 'node:path';
import { loadConfig } from './config.ts';
import { agentOn, planTabOn, prCliOn } from './summary/settings.ts';
import { agentRunner, type AgentId, type AgentStatus } from './agents/index.ts';
import {
  agentIntegration,
  gitIntegration,
  lavishIntegration,
  prCliIntegration,
  type IntegrationInfo,
} from './integrations.ts';
import { prCli, type OpenPr } from './prcli/index.ts';
import { lavishSetup } from './plan/lavish.ts';
import { parseWorktrees, untrackedCommand, type Worktree } from './git.ts';
import { toPosix } from './paths.ts';
import { matchRemote } from './pr.ts';
import { SUGGESTED_THEMES, isBundledTheme, themeSwatch, type ThemeSwatch } from './render/highlight.ts';
import { plural } from './text.ts';
export type { Worktree };

// imported, so the compiled `lens` carries it
import manifest from '../../package.json' with { type: 'json' };

// `lens info`: what a picker needs to know before a review starts — is there git, is this a
// repository, what could be reviewed in it. Read-only: it fetches nothing and writes nothing.
// The desktop app reads it as JSON; all git logic stays here, under the node tests.

export interface RepoInfo {
  /** The repository's root, `/`-separated: a linked worktree's own folder, not the main one */
  root: string;
  name: string;
  /**
   * The main worktree's root, the same for every worktree of a repository: what the app groups them
   * by. The repository's own folder when it is bare.
   */
  main: string;
  /** The repository's worktrees, this one included; a bare main one isn't (it has nothing to review) */
  worktrees: Worktree[];
  /** The checked-out branch, or null on a detached HEAD */
  branch: string | null;
  /** HEAD's short SHA, or null before the first commit */
  head: string | null;
  /** Local branches, the checked-out one included */
  branches: string[];
  /** What "this branch vs" compares against: --base, else the remote's default branch, else main / master */
  base: string | null;
  /** Commits on HEAD that `base` doesn't have, or null without a base */
  ahead: number | null;
  /** Files `lens diff` would show: changed in the working tree and not staged, or new there (untracked) */
  changed: number;
  /** Files `lens diff --staged` would show */
  staged: number;
  /** The GitHub repository `lens pr <N>` would fetch from, or null without such a remote */
  github: { remote: string; owner: string; repo: string } | null;
  /** The Plan tab is on here: then a working tree with nothing in it still opens, on that tab (cli.ts) */
  planTab: boolean;
  /**
   * HEAD's last commits along first parents (COMMITS_SHOWN, or --commits), newest first: a straight line, so the
   * picker's run between two of them is one `git diff`. Empty before the first commit.
   */
  commits: CommitInfo[];
}

export interface CommitInfo {
  /** The full SHA */
  sha: string;
  /** Its first parent's full SHA, or null for a root commit */
  parent: string | null;
  subject: string;
  author: string;
  /** Committed at, in seconds since the epoch */
  date: number;
  /** No other branch, local or remote, has it; false on a detached HEAD */
  onBranch: boolean;
}

/** How many of HEAD's commits `lens info` lists unless asked for more (--commits); older ones are Custom's */
export const COMMITS_SHOWN = 20;

/** The most --commits takes: the list is one `git log`, read every few seconds while the picker is in sight */
export const COMMITS_MAX = 200;

/** `git log`'s fields, NUL-separated, one record per RS: subjects may hold anything else */
const LOG_FORMAT = '%H%x00%P%x00%s%x00%an%x00%ct%x1e';

/**
 * Commits out of a LOG_FORMAT listing, each marked on the branch when `onBranch` has its SHA. In a
 * shallow clone the oldest commit fetched shows no parent though it has one: it's left out, since
 * picking it would diff against the empty tree (the whole repository added).
 */
export function parseCommits(listing: string, onBranch: Set<string>, shallow = false): CommitInfo[] {
  const commits = listing
    .split('\x1e')
    .map((record) => record.replace(/^\n/, ''))
    .filter(Boolean)
    .map((record) => {
      const [sha, parents, subject, author, date] = record.split('\0');
      return {
        sha,
        parent: parents.split(' ')[0] || null,
        subject,
        author,
        date: Number(date),
        onBranch: onBranch.has(sha),
      };
    });
  return shallow ? commits.filter((commit) => commit.parent !== null) : commits;
}

export interface LensInfo {
  /** lens's own version */
  version: string;
  /** git's version, or null when git isn't on PATH */
  git: string | null;
  /** The repository `cwd` is in, or null outside one */
  repo: RepoInfo | null;
  /** The config's theme here (.lens.json, else the default) */
  theme: string;
  /** With --themes: the theme menu's themes and their colors */
  themes?: ThemeSwatch[];
  /** The agent lens runs itself (the `agent` config) and whether it's ready; null when none is picked, and then nothing is checked */
  agent: AgentInfo | null;
  /** With --integrations: git, and each outside tool lens uses here (integrations.ts) */
  integrations?: IntegrationInfo[];
  /**
   * With --prs: the repository's open pull requests, from the picked CLI (prcli/). Null: no CLI is
   * picked, there's no GitHub remote, or the CLI couldn't say; the picker then asks for a number.
   */
  prs?: OpenPr[] | null;
}

export interface AgentInfo extends AgentStatus {
  id: AgentId;
  name: string;
  loginCommand: string | null;
}

export interface InfoOptions {
  /** The branch or ref "this branch vs" compares against, instead of the default */
  base?: string;
  /** How many of HEAD's commits to list: COMMITS_SHOWN without it */
  commits?: number;
  themes?: boolean;
  /** --theme: this theme instead of the config's, so --themes gives its colors too */
  theme?: string;
  /** --integrations: list the outside tools lens uses here and whether each is ready */
  integrations?: boolean;
  /** --prs: the open pull requests, from the picked CLI */
  prs?: boolean;
}

const execFileAsync = promisify(execFile);

/** git's output; throws with git's reason when it fails */
async function git(args: string[], cwd?: string): Promise<string> {
  return (await execFileAsync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })).stdout;
}

/** git's answer, or null when it fails (no such ref, no commits yet, no remote). */
async function tryGit(args: string[], cwd: string, trim = true): Promise<string | null> {
  try {
    const output = await git(args, cwd);
    return trim ? output.trim() : output;
  } catch {
    return null;
  }
}

async function gitVersion(): Promise<string | null> {
  try {
    const output = await git(['--version']);
    return /\d+(\.\d+)+/.exec(output)?.[0] ?? output.trim();
  } catch {
    return null;
  }
}

/** How many paths a `--name-only -z` listing names. */
function countPaths(listing: string): number {
  return listing.split('\0').filter(Boolean).length;
}

async function listWorktrees(cwd: string): Promise<{ main: string; worktrees: Worktree[] } | null> {
  const nul = await tryGit(['worktree', 'list', '--porcelain', '-z'], cwd, false);
  if (nul !== null) return parseWorktrees(nul, true);
  const plain = await tryGit(['worktree', 'list', '--porcelain'], cwd, false);
  return plain === null ? null : parseWorktrees(plain, false);
}

/**
 * The default base for "this branch vs": the remote's default branch as a local branch when
 * there is one (what you'd type), else its remote-tracking name, else a local main / master.
 */
function defaultBase(remoteHead: string | null, branches: string[]): string | null {
  if (remoteHead) {
    const local = remoteHead.replace(/^origin\//, '');
    return branches.includes(local) ? local : remoteHead;
  }
  return ['main', 'master'].find((name) => branches.includes(name)) ?? null;
}

/**
 * `base`, or its remote copy when the local branch is only behind it: a main not pulled since the
 * branch started would claim everything merged since as the branch's own. The remote copy is its
 * upstream, else the remote's default branch.
 */
async function freshBase(base: string, remoteHead: string | null, branches: string[], cwd: string): Promise<string> {
  if (!branches.includes(base)) return base;
  const remote =
    (await tryGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', `${base}@{upstream}`], cwd)) ??
    (remoteHead?.replace(/^origin\//, '') === base ? remoteHead : null);
  if (!remote) return base;
  // "<only in base>\t<only in remote>"
  const counts = await tryGit(['rev-list', '--left-right', '--count', `${base}...${remote}`], cwd);
  const [localOnly, remoteOnly] = (counts ?? '').split(/\s+/).map(Number);
  return localOnly === 0 && remoteOnly > 0 ? remote : base;
}

/**
 * `rev-list` of the branch's own commits: those no other branch reaches, its remote copies aside.
 * Not `base..HEAD`: a branch started off another one, or a base not pulled lately, would claim
 * their commits too. A branch started off this one hides the commits they share.
 */
function ownCommitsArgs(branch: string, count: number): string[] {
  // an --exclude holds for the next --branches / --remotes only, matched without refs/heads/ or refs/remotes/
  return [
    'rev-list',
    '--first-parent',
    '-n',
    String(count),
    'HEAD',
    '--not',
    `--exclude=${branch}`,
    '--branches',
    `--exclude=*/${branch}`,
    '--remotes',
    '--',
  ];
}

// The reads run side by side, each a git process: the desktop app's picker asks every few seconds.
async function repoInfo(cwd: string, wantedBase: string | undefined, count: number): Promise<RepoInfo | null> {
  const top = await tryGit(['rev-parse', '--show-toplevel'], cwd);
  if (!top) return null;
  const root = toPosix(top);
  const untracked = untrackedCommand(top, cwd, []);
  const [refs, head, wanted, remoteHead, remotes, branch, changed, untrackedList, staged, listed, log, shallow] =
    await Promise.all([
      git(['for-each-ref', '--format=%(refname:short)', 'refs/heads'], cwd),
      tryGit(['rev-parse', '--short', 'HEAD'], cwd),
      wantedBase === undefined ? null : tryGit(['rev-parse', '--verify', '--quiet', `${wantedBase}^{commit}`], cwd),
      tryGit(['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'], cwd),
      tryGit(['config', '--get-regexp', '^remote\\..*\\.url$'], cwd),
      tryGit(['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd),
      git(['diff', '--name-only', '-z', '--no-relative'], cwd),
      git(untracked.args, untracked.dir),
      git(['diff', '--staged', '--name-only', '-z', '--no-relative'], cwd),
      listWorktrees(cwd),
      tryGit(['log', '--first-parent', '-n', String(count), '--format=' + LOG_FORMAT, 'HEAD', '--'], cwd, false),
      tryGit(['rev-parse', '--is-shallow-repository'], cwd),
    ]);
  const branches = refs.split('\n').filter(Boolean);
  if (wantedBase !== undefined && wanted === null) {
    throw new Error(`"${wantedBase}" is not a branch or commit here`);
  }
  const fallback = defaultBase(remoteHead, branches);
  const base = wantedBase ?? (fallback && (await freshBase(fallback, remoteHead, branches, cwd)));
  const [ahead, branchCommits] = await Promise.all([
    base && head ? tryGit(['rev-list', '--count', `${base}..HEAD`], cwd) : null,
    branch && head ? tryGit(ownCommitsArgs(branch, count), cwd) : null,
  ]);
  const github = matchRemote(remotes ?? '', { owner: '', repo: '', number: 0 });

  return {
    root,
    name: basename(root),
    main: listed?.main ?? root,
    // a git that can't list them still has this one
    worktrees: listed?.worktrees ?? [{ root, branch, head, missing: false }],
    branch,
    head,
    branches,
    base,
    ahead: ahead === null ? null : Number(ahead),
    changed: countPaths(changed) + countPaths(untrackedList),
    staged: countPaths(staged),
    github: github ? { remote: github.remote, owner: github.ref.owner, repo: github.ref.repo } : null,
    planTab: planTabOn(loadConfig(cwd)),
    commits: parseCommits(log ?? '', new Set((branchCommits ?? '').split('\n').filter(Boolean)), shallow === 'true'),
  };
}

export async function lensInfo(cwd: string, options: InfoOptions = {}): Promise<LensInfo> {
  const git = await gitVersion();
  const config = loadConfig(cwd);
  const theme = options.theme ?? config.theme;
  if (!isBundledTheme(theme)) {
    throw new Error(`unknown theme "${theme}" — pick a Shiki theme name (https://shiki.style/themes)`);
  }
  const runner = agentRunner(agentOn(config));
  const cli = prCli(prCliOn(config));
  const [repo, status, cliStatus] = await Promise.all([
    git === null ? null : repoInfo(cwd, options.base, options.commits ?? COMMITS_SHOWN),
    runner?.status() ?? null,
    options.integrations ? (cli?.status() ?? null) : null,
  ]);
  const info: LensInfo = {
    version: manifest.version,
    git,
    repo,
    theme,
    agent: runner && status && { id: runner.id, name: runner.name, loginCommand: runner.loginCommand, ...status },
  };
  if (options.integrations) {
    info.integrations = [gitIntegration(git)];
    if (info.agent) info.integrations.push(agentIntegration(info.agent));
    if (cli && cliStatus) info.integrations.push(prCliIntegration(cli, cliStatus));
    if (planTabOn(config)) info.integrations.push(lavishIntegration(lavishSetup(cwd)));
  }
  if (options.prs) {
    const github = repo?.github;
    info.prs = cli && github ? await cli.openPrs(github.owner, github.repo, cwd).catch(() => null) : null;
  }
  if (options.themes) {
    // the config's theme may be any Shiki theme, not one of the menu's
    const names = SUGGESTED_THEMES.includes(theme) ? SUGGESTED_THEMES : [theme, ...SUGGESTED_THEMES];
    info.themes = await Promise.all(names.map(themeSwatch));
  }
  return info;
}

const AGENT_STATE = {
  ready: 'ready',
  missing: 'not installed',
  'logged-out': 'not logged in',
  unknown: "couldn't tell whether it's logged in",
};

function describe(info: LensInfo): string {
  const lines = [`lens ${info.version} · ${info.git ? 'git ' + info.git : 'git not found'}`];
  if (info.agent) lines.push(`agent       ${info.agent.name} · ${AGENT_STATE[info.agent.problem ?? 'ready']}`);
  for (const integration of info.integrations ?? []) {
    if (integration.id === 'git' || integration.id === info.agent?.id) continue; // in the lines above
    lines.push(`${integration.id.padEnd(11)} ${integration.name} · ${integration.label ?? "couldn't tell"}`);
  }
  const { repo } = info;
  if (!repo) return lines.concat('not inside a git repository').join('\n');
  lines.push(`repository  ${repo.root}`);
  lines.push(`branch      ${repo.branch ?? `detached at ${repo.head ?? 'no commit'}`}`);
  lines.push(`changes     ${plural(repo.changed, 'file')} changed, ${repo.staged} staged`);
  if (repo.base !== null && repo.ahead !== null)
    lines.push(`ahead       ${plural(repo.ahead, 'commit')} since ${repo.base}`);
  const others = repo.worktrees.filter((worktree) => worktree.root !== repo.root);
  for (const [index, worktree] of others.entries()) {
    const what = worktree.branch ?? `detached at ${worktree.head ?? 'no commit'}`;
    lines.push(
      `${index === 0 ? 'worktrees' : '         '}   ${worktree.root} · ${what}${worktree.missing ? ' (gone)' : ''}`,
    );
  }
  if (repo.github) lines.push(`github      ${repo.github.remote} → ${repo.github.owner}/${repo.github.repo}`);
  for (const [index, pr] of (info.prs ?? []).entries()) {
    lines.push(
      `${index === 0 ? 'open prs' : '        '}    #${pr.number} ${pr.title} · ${pr.author}${pr.draft ? ' (draft)' : ''}`,
    );
  }
  return lines.join('\n');
}

/** `lens info [--json] [--themes] [--integrations] [--prs] [--base <ref>] [--commits <n>] [--theme <name>]` */
export async function runInfo(args: string[], cwd: string, json: boolean, theme: string | null): Promise<void> {
  const options: InfoOptions = theme === null ? {} : { theme };
  const rest = [...args];
  while (rest.length > 0) {
    const arg = rest.shift()!;
    if (arg === '--themes') options.themes = true;
    else if (arg === '--integrations') options.integrations = true;
    else if (arg === '--prs') options.prs = true;
    else if (arg === '--base') {
      const base = rest.shift();
      if (!base) throw new Error('--base needs a branch or commit');
      options.base = base;
    } else if (arg === '--commits') {
      const count = Number(rest.shift());
      if (!Number.isInteger(count) || count < 1 || count > COMMITS_MAX) {
        throw new Error(`--commits needs a whole number from 1 to ${COMMITS_MAX}`);
      }
      options.commits = count;
    } else throw new Error(`lens info doesn't take "${arg}" — it reads the repository you run it in`);
  }
  const info = await lensInfo(cwd, options);
  console.log(json ? JSON.stringify(info, null, 2) : describe(info));
}
