// bun run app:zip: the packed Lens.app (bun run app:dist), zipped as the release attaches it, to
// release/Lens-darwin-arm64.zip. macOS only: ditto keeps the bundle's symlinks and its ad hoc
// signature, which a plain zip breaks. install.sh and the app's updater download it by this name.

import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { APP_ASSET } from '../src/desktop/shared/release.ts';

if (process.platform !== 'darwin') throw new Error('the app is zipped on macOS (ditto)');
const release = resolve(import.meta.dirname, '..', 'release');
const app = join(release, 'Lens-darwin-arm64', 'Lens.app');
if (!existsSync(app)) throw new Error('no packed app in release/: run `bun run app:dist` first');
const zip = join(release, APP_ASSET);
rmSync(zip, { force: true });
execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', app, zip], { stdio: 'inherit' });
console.log(zip);
