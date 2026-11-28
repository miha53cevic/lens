// A pull request CLI: a host's own command that lens asks about a pull request's facts (behind
// the `prCli` config). The code still comes from git (pr.ts); a CLI only adds what git can't say,
// and one that can't answer leaves lens doing what it does without it.

import type { AgentStatus } from '../agents/types.ts';

/** The config's `prCli` values: one per CLI in index.ts */
export const PR_CLI_IDS = ['gh'] as const;
export type PrCliId = (typeof PR_CLI_IDS)[number];

export const isPrCliId = (value: unknown): value is PrCliId => PR_CLI_IDS.includes(value as PrCliId);

/** owner/repo and the number, as pr.ts parsed them */
export interface PrTarget {
  owner: string;
  repo: string;
  number: number;
}

/** What a CLI says of one pull request */
export interface PrFacts {
  /** The branch it targets, as the host names it ("main") */
  base: string;
  title: string;
  url: string;
}

/** An open pull request, as the app's picker lists it */
export interface OpenPr {
  number: number;
  title: string;
  /** The author's login */
  author: string;
  draft: boolean;
  /** ISO time of its last update */
  updatedAt: string;
}

export interface PrCli {
  id: PrCliId;
  /** Only where it's picked or checked (Settings, the App page) */
  name: string;
  /** What the App page says to run when it's logged out */
  loginCommand: string;
  /** Installed, logged in: the same shape as an agent's */
  status(): Promise<AgentStatus>;
  /** One pull request's facts; null when the CLI can't say (not installed, logged out, no access, slow) */
  pr(target: PrTarget, cwd: string): Promise<PrFacts | null>;
  /** The repository's open pull requests, newest first; null when the CLI can't say */
  openPrs(owner: string, repo: string, cwd: string): Promise<OpenPr[] | null>;
}
