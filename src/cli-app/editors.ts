import { spawn } from 'node:child_process';
import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { findBinary, installerDirs, viaShell } from './agents/run.ts';
import { EDITOR_NAMES, type EditorId } from './editorIds.ts';

// Open in editor: a hand-off of a file and line to the reader's editor, which lens never is. Only
// these editors, each through its own CLI, with an argument list (never a shell).

interface Editor {
  /** Its CLI's names: on Windows the installers' .cmd */
  bin: { unix: string; win32: string };
  /** Where its app keeps the CLI, for when it isn't on the PATH: the files, by platform */
  bundled: (platform: NodeJS.Platform, home: string) => string[];
  /** The CLI's arguments to open `file` at `line` */
  args: (file: string, line: number) => string[];
}

const macApp = (home: string, app: string, ...inside: string[]) => [
  join('/Applications', app, ...inside),
  join(home, 'Applications', app, ...inside),
];

const EDITORS: Record<EditorId, Editor> = {
  vscode: {
    bin: { unix: 'code', win32: 'code.cmd' },
    bundled: (platform, home) =>
      platform === 'darwin'
        ? macApp(home, 'Visual Studio Code.app', 'Contents', 'Resources', 'app', 'bin', 'code')
        : platform === 'win32'
          ? [join(home, 'AppData', 'Local', 'Programs', 'Microsoft VS Code', 'bin', 'code.cmd')]
          : [],
    args: (file, line) => ['--goto', file + ':' + line],
  },
  cursor: {
    bin: { unix: 'cursor', win32: 'cursor.cmd' },
    bundled: (platform, home) =>
      platform === 'darwin'
        ? macApp(home, 'Cursor.app', 'Contents', 'Resources', 'app', 'bin', 'cursor')
        : platform === 'win32'
          ? [join(home, 'AppData', 'Local', 'Programs', 'cursor', 'resources', 'app', 'bin', 'cursor.cmd')]
          : [],
    args: (file, line) => ['--goto', file + ':' + line],
  },
  zed: {
    bin: { unix: 'zed', win32: 'zed.exe' },
    bundled: (platform, home) => (platform === 'darwin' ? macApp(home, 'Zed.app', 'Contents', 'MacOS', 'cli') : []),
    args: (file, line) => [file + ':' + line],
  },
};

/** The command that opens `file` (absolute) at `line` in `id`, or null when its CLI isn't there. */
export function editorCommand(
  id: EditorId,
  file: string,
  line: number,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  home: string = homedir(),
): [string, string[]] | null {
  if (env.LENS_EDITOR) return [env.LENS_EDITOR, [id, ...EDITORS[id].args(file, line)]];
  const editor = EDITORS[id];
  const name = platform === 'win32' ? editor.bin.win32 : editor.bin.unix;
  const bin =
    findBinary([name], installerDirs(platform, home), env) ??
    editor.bundled(platform, home).find((file) => statSync(file, { throwIfNoEntry: false })?.isFile());
  return bin ? viaShell(bin, editor.args(file, line), platform) : null;
}

/** Opens `file` at `line` in `id`; rejects with what the reader can do when it can't. */
export function openInEditor(id: EditorId, file: string, line: number): Promise<void> {
  const command = editorCommand(id, file, line);
  if (!command) {
    return Promise.reject(
      new Error(`${EDITOR_NAMES[id]}'s \`${EDITORS[id].bin.unix}\` command isn't installed or on the PATH`),
    );
  }
  return new Promise((resolve, reject) => {
    const child = spawn(command[0], command[1], { stdio: 'ignore', detached: true, windowsHide: true });
    child.once('error', (error) => reject(error));
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}
