// The outside tools lens works with, as the app's App page lists them: git always, the picked
// agent, and Lavish while the Plan tab is on. One lens doesn't use isn't listed, so the app has
// nothing to filter. Each one's words are here, so the app knows no integration by name.

import type { AgentInfo } from './info.ts';
import type { AgentId } from './agents/index.ts';
import type { LavishSetup } from './api/contract.ts';

export interface IntegrationInfo {
  id: 'git' | 'lavish' | AgentId;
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

const AGENT_SAYS = {
  ready: (name: string) => `lens runs ${name} as its agent.`,
  missing: (name: string) => `Install ${name} to use it as lens's agent.`,
  'logged-out': () => 'Installed, but not logged in. Log in once in a terminal:',
  unknown: (name: string) => `lens couldn't tell whether ${name} is logged in.`,
};
const AGENT_LABEL = { ready: 'Ready', missing: 'Not installed', 'logged-out': 'Not logged in', unknown: null };

export function agentIntegration(agent: AgentInfo): IntegrationInfo {
  const state = agent.problem ?? 'ready';
  return {
    id: agent.id,
    name: agent.name,
    required: false,
    state,
    says: AGENT_SAYS[state](agent.name),
    label: AGENT_LABEL[state],
    found: [agent.path, agent.version].filter(Boolean).join(' · ') || null,
    loginCommand: state === 'logged-out' ? agent.loginCommand : null,
  };
}

const major = (version: string) => Number(version.split('.')[0]);

/** In the order Lavish needs them: node runs its CLI, and the skill is what the agent loads. */
export function lavishIntegration(setup: LavishSetup): IntegrationInfo {
  const node = setup.node ? 'node ' + setup.node : null;
  const base = { id: 'lavish' as const, name: 'Lavish', required: false, loginCommand: null };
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
