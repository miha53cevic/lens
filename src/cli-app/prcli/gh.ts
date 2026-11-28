import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { toPosix } from '../paths.ts';
import { findBinary, installerDirs, viaShell } from '../agents/run.ts';
import type { AgentStatus } from '../agents/types.ts';
import type { OpenPr, PrCli } from './types.ts';

// GitHub's CLI. lens only reads with it (`gh pr view`, `gh pr list`, `gh auth status`), always
// naming the repository (--repo) so a fork's remote can't change which one is asked.

/** How long one call may take: a slow one must not hold a review or `lens info` up */
const TIMEOUT_MS = 8000;
/** How many open pull requests the picker lists */
const LISTED = 30;

const execFileAsync = promisify(execFile);

/** The `gh` to run: LENS_GH (the tests' fake), else the PATH's, else where its installers put it. */
export function findGh(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.LENS_GH) return env.LENS_GH;
  return findBinary(process.platform === 'win32' ? ['gh.exe'] : ['gh'], installerDirs(process.platform), env);
}

/** gh's output and exit code; code null: it didn't run or answer in time */
async function run(args: string[], cwd?: string): Promise<{ stdout: string; code: number | null }> {
  const path = findGh();
  if (!path) return { stdout: '', code: null };
  try {
    const [file, argv] = viaShell(path, args);
    const { stdout } = await execFileAsync(file, argv, {
      cwd,
      timeout: TIMEOUT_MS,
      windowsHide: true,
      // no prompts, no pager, no colors: lens reads the answer
      env: { ...process.env, GH_PROMPT_DISABLED: '1', GH_PAGER: '', NO_COLOR: '1' },
    });
    return { stdout, code: 0 };
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    return { stdout: '', code: typeof code === 'number' ? code : null };
  }
}

async function json(args: string[], cwd: string): Promise<unknown> {
  const { stdout, code } = await run(args, cwd);
  if (code !== 0) return null;
  try {
    return JSON.parse(stdout);
  } catch {
    return null;
  }
}

const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

export function parseOpenPrs(raw: unknown): OpenPr[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((entry: Record<string, unknown>) => {
    const author = (entry?.author ?? {}) as Record<string, unknown>;
    if (!Number.isInteger(entry?.number) || !text(entry.title)) return [];
    return [
      {
        number: entry.number as number,
        title: entry.title as string,
        author: text(author.login) ?? 'unknown',
        draft: entry.isDraft === true,
        updatedAt: text(entry.updatedAt) ?? '',
      },
    ];
  });
}

export const gh: PrCli = {
  id: 'gh',
  name: 'GitHub CLI',
  loginCommand: 'gh auth login',

  async status(): Promise<AgentStatus> {
    const path = findGh();
    if (!path) return { path: null, version: null, problem: 'missing' };
    const [version, auth] = await Promise.all([run(['--version']), run(['auth', 'status'])]);
    return {
      path: toPosix(path),
      version: /\d+\.\d+\.\d+/.exec(version.stdout)?.[0] ?? null,
      // `gh auth status` exits 1 when no host is logged in; anything else lens can't read
      problem: auth.code === 0 ? null : auth.code === 1 ? 'logged-out' : 'unknown',
    };
  },

  async pr({ owner, repo, number }, cwd) {
    const raw = (await json(
      ['pr', 'view', String(number), '--repo', `${owner}/${repo}`, '--json', 'baseRefName,title,url'],
      cwd,
    )) as Record<string, unknown> | null;
    const base = text(raw?.baseRefName);
    if (!raw || !base) return null;
    return { base, title: text(raw.title) ?? '', url: text(raw.url) ?? '' };
  },

  async openPrs(owner, repo, cwd) {
    return parseOpenPrs(
      await json(
        [
          'pr',
          'list',
          '--repo',
          `${owner}/${repo}`,
          '--state',
          'open',
          '--limit',
          String(LISTED),
          '--json',
          'number,title,author,isDraft,updatedAt',
        ],
        cwd,
      ),
    );
  },
};
