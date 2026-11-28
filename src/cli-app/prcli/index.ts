import { gh } from './gh.ts';
import type { PrCli, PrCliId } from './types.ts';

// The pull request CLIs, by the config's `prCli` value. The only file outside a CLI's own that
// knows any of them (test/layers.test.ts): everything else goes through PrCli.

const CLIS: Record<PrCliId, PrCli> = { gh };

/** The CLI the config picks; null for git alone */
export const prCli = (id: PrCliId | null): PrCli | null => (id ? CLIS[id] : null);

/** Every CLI, for the Settings menu */
export const allPrClis = (): PrCli[] => Object.values(CLIS);

export * from './types.ts';
