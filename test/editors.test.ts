import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { editorCommand, openInEditor } from '../src/cli-app/editors.ts';
import { checkView } from '../src/cli-app/summary/settings.ts';

const temp = () => realpathSync(mkdtempSync(join(tmpdir(), 'lens-editors-')));
const executable = (file: string, text = '#!/bin/sh\n') => {
  writeFileSync(file, text);
  chmodSync(file, 0o755);
};

test("editorCommand: the editor's CLI from the PATH, opening the file at the line", () => {
  const dir = temp();
  executable(join(dir, 'code'));
  executable(join(dir, 'zed'));
  const env = { PATH: dir };
  assert.deepEqual(editorCommand('vscode', '/r/a.ts', 3, env, 'linux', dir), [
    join(dir, 'code'),
    ['--goto', '/r/a.ts:3'],
  ]);
  assert.deepEqual(editorCommand('zed', '/r/a.ts', 3, env, 'linux', dir), [join(dir, 'zed'), ['/r/a.ts:3']]);
  // Windows looks nowhere outside the home folder: nothing on this machine is found by chance
  assert.equal(
    editorCommand('cursor', 'C:\\r\\a.ts', 3, { Path: dir }, 'win32', dir),
    null,
    'not installed: nothing to run',
  );
});

test("editorCommand: a .cmd runs through cmd; when the CLI isn't on the PATH, the one inside the app", () => {
  const dir = temp();
  writeFileSync(join(dir, 'code.cmd'), '');
  assert.deepEqual(editorCommand('vscode', 'C:\\r\\a.ts', 2, { Path: dir }, 'win32', temp()), [
    'cmd.exe',
    ['/d', '/c', join(dir, 'code.cmd'), '--goto', 'C:\\r\\a.ts:2'],
  ]);
  const home = temp();
  const bin = join(home, 'AppData', 'Local', 'Programs', 'Microsoft VS Code', 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'code.cmd'), '');
  assert.deepEqual(editorCommand('vscode', 'C:\\r\\a.ts', 1, { Path: '' }, 'win32', home)?.[1], [
    '/d',
    '/c',
    join(bin, 'code.cmd'),
    '--goto',
    'C:\\r\\a.ts:1',
  ]);
});

test('openInEditor: runs the CLI with the file and line; one that is missing says so', async () => {
  const dir = temp();
  const log = join(dir, 'args');
  executable(join(dir, 'fake-editor'), `#!/bin/sh\necho "$@" > '${log}'\n`);
  const saved = process.env.LENS_EDITOR;
  try {
    process.env.LENS_EDITOR = join(dir, 'fake-editor');
    await openInEditor('vscode', '/r/a.ts', 7);
    for (let tries = 0; tries < 50 && !readFileSync(log, { flag: 'a+' }).length; tries++) await Bun.sleep(20);
    assert.equal(readFileSync(log, 'utf8').trim(), 'vscode --goto /r/a.ts:7');
    process.env.LENS_EDITOR = join(dir, 'missing');
    await assert.rejects(openInEditor('zed', '/r/a.ts', 1));
  } finally {
    if (saved === undefined) delete process.env.LENS_EDITOR;
    else process.env.LENS_EDITOR = saved;
  }
});

test('the editor view setting: one lens knows, or null; anything else is bad', () => {
  assert.deepEqual(checkView({ editor: 'cursor' }), { view: { editor: 'cursor' }, bad: [] });
  assert.deepEqual(checkView({ editor: null }), { view: { editor: null }, bad: [] });
  assert.deepEqual(checkView({ editor: 'vim' }), { view: {}, bad: ['editor'] });
});
