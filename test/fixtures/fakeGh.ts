// A stand-in for GitHub's `gh`, run through LENS_GH. `--version` and `auth status` answer as gh
// does (logged in unless FAKE_GH_AUTH says `out`); `pr view` and `pr list` print FAKE_GH_PR and
// FAKE_GH_PRS, or fail as gh does without access when they aren't set. Each run's arguments go
// to FAKE_GH_LOG, one JSON line each.

import { appendFileSync } from 'node:fs';

const argv = process.argv.slice(2);
if (process.env.FAKE_GH_LOG) appendFileSync(process.env.FAKE_GH_LOG, JSON.stringify(argv) + '\n');

const answer = (text: string | undefined) => {
  if (text === undefined) {
    process.stderr.write('GraphQL: Could not resolve to a Repository\n');
    process.exit(1);
  }
  process.stdout.write(text);
  process.exit(0);
};

if (argv[0] === '--version')
  answer('gh version 2.106.0 (2026-11-25)\nhttps://github.com/cli/cli/releases/tag/v2.106.0\n');
if (argv[0] === 'auth') {
  if (process.env.FAKE_GH_AUTH === 'out') {
    process.stderr.write('You are not logged into any GitHub hosts. To log in, run: gh auth login\n');
    process.exit(1);
  }
  answer('github.com\n  ✓ Logged in to github.com account someone\n');
}
if (argv[0] === 'pr' && argv[1] === 'view') answer(process.env.FAKE_GH_PR);
if (argv[0] === 'pr' && argv[1] === 'list') answer(process.env.FAKE_GH_PRS);
process.exit(2);
