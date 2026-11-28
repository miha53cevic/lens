// The outside tools lens works with, as the app's App page lists them: git always, the picked
// agent, the picked pull request CLI, and Lavish while the Plan tab is on. One lens doesn't use isn't listed, so the app has
// nothing to filter. Each one's words are here, so the app knows no integration by name.

import type { AgentInfo } from './info.ts';
import type { AgentId, AgentStatus } from './agents/index.ts';
import type { PrCliId } from './prcli/index.ts';
import type { LavishSetup } from './api/contract.ts';

export interface IntegrationInfo {
  id: 'git' | 'lavish' | AgentId | PrCliId;
  /** What lens uses it for: the app's icon follows it, so the app names no integration */
  kind: 'git' | 'agent' | 'plans' | 'prs';
  name: string;
  /** lens can't work without it (git): missing is an error, not a warning */
  required: boolean;
  /** missing: it, or a part it needs, isn't there · unknown: lens couldn't tell, which is never a warning */
  state: 'ready' | 'missing' | 'logged-out' | 'unknown';
  /** One sentence for its state: what lens does with it when ready, else what to get */
  says: string;
  /** The row's state words ("Ready", "Not installed", git's version); null when lens couldn't tell */
  label: string | null;
  /** Where it was found and its version, as small print; null: nothing to show */
  found: string | null;
  /** Logged out: the command that logs it in */
  loginCommand: string | null;
}

export function gitIntegration(version: string | null): IntegrationInfo {
  return {
    id: 'git',
    kind: 'git',
    name: 'git',
    required: true,
    state: version ? 'ready' : 'missing',
    says: version
      ? 'lens reads changes and pull requests through it.'
      : "Install git: lens can't read changes or pull requests without it.",
    label: version ?? 'Not found',
    found: null,
    loginCommand: null,
  };
}

/** A CLI that is installed and logged in, or not: the agent, a pull request CLI */
function cliIntegration(
  kind: 'agent' | 'prs',
  cli: { id: AgentId | PrCliId; name: string; loginCommand: string | null },
  status: AgentStatus,
  readySays: string,
  missingSays: string,
): IntegrationInfo {
  const state = status.problem ?? 'ready';
  const says = {
    ready: readySays,
    missing: missingSays,
    'logged-out': 'Installed, but not logged in. Log in once in a terminal:',
    unknown: `lens couldn't tell whether ${cli.name} is logged in.`,
  };
  const label = { ready: 'Ready', missing: 'Not installed', 'logged-out': 'Not logged in', unknown: null };
  return {
    id: cli.id,
    kind,
    name: cli.name,
    required: false,
    state,
    says: says[state],
    label: label[state],
    found: [status.path, status.version].filter(Boolean).join(' · ') || null,
    loginCommand: state === 'logged-out' ? cli.loginCommand : null,
  };
}

export const agentIntegration = (agent: AgentInfo): IntegrationInfo =>
  cliIntegration(
    'agent',
    agent,
    agent,
    `lens runs ${agent.name} as its agent.`,
    `Install ${agent.name} to use it as lens's agent.`,
  );

export const prCliIntegration = (
  cli: { id: PrCliId; name: string; loginCommand: string },
  status: AgentStatus,
): IntegrationInfo =>
  cliIntegration(
    'prs',
    cli,
    status,
    `lens asks ${cli.name} about pull requests.`,
    `Install ${cli.name} to use it for pull requests.`,
  );

const major = (version: string) => Number(version.split('.')[0]);

/** In the order Lavish needs them: node runs its CLI, and the skill is what the agent loads. */
export function lavishIntegration(setup: LavishSetup): IntegrationInfo {
  const node = setup.node ? 'node ' + setup.node : null;
  const base = { id: 'lavish' as const, kind: 'plans' as const, name: 'Lavish', required: false, loginCommand: null };
  const missing = (says: string, label: string, found: (string | null)[]): IntegrationInfo => ({
    ...base,
    state: 'missing',
    says,
    label,
    found: found.filter(Boolean).join(' · ') || null,
  });
  if (!setup.node)
    return missing(`Install node ${setup.nodeNeeded} or newer to use Lavish.`, 'Not installed', [setup.skill]);
  if (major(setup.node) < setup.nodeNeeded) {
    return missing(
      `Lavish needs node ${setup.nodeNeeded} or newer; this machine has node ${setup.node}.`,
      `Needs node ${setup.nodeNeeded}`,
      [setup.skill, node],
    );
  }
  if (!setup.cli)
    return missing("Install Lavish's CLI, or npm's npx, to use Lavish.", 'Not installed', [setup.skill, node]);
  if (!setup.skill) {
    return missing("Install the Lavish skill to see your agent's plans in the Plan tab.", 'Not installed', [
      node,
      setup.cli,
    ]);
  }
  return {
    ...base,
    state: 'ready',
    says: "lens shows your agent's Lavish plans in the Plan tab.",
    label: 'Ready',
    found: [setup.skill, node, setup.cli].join(' · '),
  };
}
