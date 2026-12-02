import { claude } from './claude.ts';
import {
  isAgentId,
  type AgentChoice,
  type AgentId,
  type AgentOptions,
  type AgentPicks,
  type AgentRunner,
} from './types.ts';

// The runners, by the config's `agent` value. The only file outside a runner's own that knows
// any of them (test/layers.test.ts): everything else goes through AgentRunner.

const RUNNERS: Record<AgentId, AgentRunner> = { claude };

/** The runner the config picks; null for the user's own agent, through the skills */
export const agentRunner = (id: AgentId | null): AgentRunner | null => (id ? RUNNERS[id] : null);

/** Every runner, for the Settings menu */
export const allRunners = (): AgentRunner[] => Object.values(RUNNERS);

/**
 * The picks in `raw` that a runner offers, and the paths of those it doesn't. Only a runner's own
 * values pass, so no text of anyone's reaches a command line.
 */
export function checkAgentOptions(raw: unknown): { options: AgentOptions; bad: string[] } {
  const options: AgentOptions = {};
  const bad: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { options, bad: ['agentOptions'] };
  for (const [id, given] of Object.entries(raw)) {
    if (!isAgentId(id) || !given || typeof given !== 'object') {
      bad.push(id);
      continue;
    }
    const picks: AgentPicks = {};
    const check = (name: keyof AgentPicks, choices: AgentChoice[]) => {
      const value = given[name];
      if (value === undefined) return;
      if (value === null || choices.some((choice) => choice.value === value)) picks[name] = value;
      else bad.push(`${id}.${name}`);
    };
    check('model', RUNNERS[id].models);
    check('effort', RUNNERS[id].efforts);
    options[id] = picks;
  }
  return { options, bad };
}

export { agentRuns, runAgent, stopAll, stopRun, STOPPED } from './run.ts';
export * from './types.ts';
