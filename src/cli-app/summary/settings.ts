import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { LensConfig } from '../model.ts';
import {
  checkAgentOptions,
  INSTRUCTIONS_MAX,
  isAgentId,
  type AgentId,
  type AgentOptions,
  type AgentPicks,
} from '../agents/index.ts';
import { isPrCliId, type PrCliId } from '../prcli/types.ts';
import { isEditorId } from '../editorIds.ts';
import type { ViewSettings } from '../api/contract.ts';
import { writeAtomic } from './store.ts';

// The reader's own switches, set from the viewer: ~/.lens/settings.json, the same in every
// repository (what is a repository's own stays in its .lens/: summaries, marks, notes; timings are the machine's, timings.ts).
// A switch here never edits a checked-in .lens.json; it wins over it. `view` is how the reader
// left the viewer (its view settings, its panels): the browser keeps none of it.

export interface LocalSettings {
  buildPreviews?: boolean;
  pseudocode?: boolean;
  typescriptLsp?: boolean;
  timings?: boolean;
  /** The reader's pick, over the config's: null picks their own agent even where the config names one */
  agent?: AgentId | null;
  /** The reader's pick, over the config's: null is git alone even where the config names a CLI */
  prCli?: PrCliId | null;
  /** Each runner's model and effort (agents/) */
  agentOptions?: AgentOptions;
  /** What the reader tells the agent in every summary and answer, whoever runs it */
  instructions?: string;
  view?: ViewSettings;
}

const VIEW_SWITCHES = [
  'hideTests',
  'hunksOnly',
  'fullUnits',
  'wordDiff',
  'ignoreWhitespace',
  'sideBySide',
  'editorLayout',
  'inEditor',
  'wrapLines',
  'navCollapsed',
  'askOpen',
] as const;
const VIEW_WIDTHS = ['navWidth', 'askWidth'] as const;
/** px: past these a width is no panel's */
const WIDTH_MIN = 100;
const WIDTH_MAX = 2000;

const isLevel = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= -1;

/** The view settings in `raw` that check, and the names of those that don't. */
export function checkView(raw: unknown): { view: ViewSettings; bad: string[] } {
  const given = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const view: ViewSettings = {};
  const bad: string[] = [];
  for (const name of VIEW_SWITCHES) {
    if (given[name] === undefined) continue;
    if (typeof given[name] === 'boolean') view[name] = given[name];
    else bad.push(name);
  }
  for (const name of VIEW_WIDTHS) {
    const width = given[name];
    if (width === undefined) continue;
    if (Number.isInteger(width) && (width as number) >= WIDTH_MIN && (width as number) <= WIDTH_MAX)
      view[name] = width as number;
    else bad.push(name);
  }
  if (given.editor === null || isEditorId(given.editor)) view.editor = given.editor;
  else if (given.editor !== undefined) bad.push('editor');
  const foldLevel = given.foldLevel as { level?: unknown; base?: unknown } | null | undefined;
  if (foldLevel === null) view.foldLevel = null;
  else if (foldLevel !== undefined) {
    if (typeof foldLevel === 'object' && isLevel(foldLevel.level) && isLevel(foldLevel.base))
      view.foldLevel = { level: foldLevel.level, base: foldLevel.base };
    else bad.push('foldLevel');
  }
  return { view, bad };
}

/** The reader's own folder: ~/.lens (%USERPROFILE%\\.lens on Windows), or LENS_HOME (the tests' own) */
export function lensHome(): string {
  return process.env.LENS_HOME || join(homedir(), '.lens');
}

export function settingsPath(): string {
  return join(lensHome(), 'settings.json');
}

/** What shows the file selected in the system's file manager: Finder, Explorer, else its folder opened. */
export function revealCommand(path: string, platform: NodeJS.Platform): [string, string[]] {
  if (platform === 'darwin') return ['open', ['-R', path]];
  // one argument: Explorer reads `/select,` and the path as one
  if (platform === 'win32') return ['explorer.exe', ['/select,' + path]];
  return ['xdg-open', [dirname(path)]];
}

/**
 * Settings' footer: the settings file shown in Finder or Explorer, made first when nothing was set
 * yet (an empty one, as reading finds no file). The page never names the path: it's always this one.
 */
export function revealSettings(): void {
  const path = settingsPath();
  if (!existsSync(path)) {
    mkdirSync(lensHome(), { recursive: true });
    writeFileSync(path, '{}\n');
  }
  revealFile(path);
}

/** A file lens picked, shown in Finder or Explorer. LENS_NO_REVEAL (the tests') leaves the file manager closed. */
export function revealFile(path: string): void {
  if (process.env.LENS_NO_REVEAL) return;
  const [command, args] = revealCommand(path, process.platform);
  const child = spawn(command, args, { stdio: 'ignore', detached: true, windowsHide: true });
  child.on('error', () => console.log(`lens: couldn't show ${path} — it is there to open yourself`));
  child.unref();
}

export function readSettings(): LocalSettings {
  const path = settingsPath();
  if (!existsSync(path)) return {};
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    return {
      ...(typeof raw?.buildPreviews === 'boolean' ? { buildPreviews: raw.buildPreviews } : {}),
      ...(typeof raw?.pseudocode === 'boolean' ? { pseudocode: raw.pseudocode } : {}),
      ...(typeof raw?.typescriptLsp === 'boolean' ? { typescriptLsp: raw.typescriptLsp } : {}),
      ...(typeof raw?.timings === 'boolean' ? { timings: raw.timings } : {}),
      ...(raw?.agent === null || isAgentId(raw?.agent) ? { agent: raw.agent } : {}),
      ...(raw?.prCli === null || isPrCliId(raw?.prCli) ? { prCli: raw.prCli } : {}),
      ...(raw?.agentOptions ? { agentOptions: checkAgentOptions(raw.agentOptions).options } : {}),
      ...(typeof raw?.instructions === 'string' ? { instructions: raw.instructions.slice(0, INSTRUCTIONS_MAX) } : {}),
      // a hand-edited value that doesn't check is skipped, as the config's are
      ...(raw?.view ? { view: checkView(raw.view).view } : {}),
    };
  } catch {
    return {};
  }
}

export function writeSettings(patch: LocalSettings): LocalSettings {
  const saved = readSettings();
  const next = { ...saved, ...patch };
  if (patch.view) {
    // the view's settings change one at a time, and a null is one forgotten
    const view: Record<string, unknown> = { ...saved.view, ...patch.view };
    for (const [name, value] of Object.entries(view)) if (value === null) delete view[name];
    next.view = view as ViewSettings;
  }
  if (patch.agentOptions) {
    // as the view's: one pick changes at a time, beside the runner's other and the other runners'
    const options: AgentOptions = { ...saved.agentOptions };
    for (const [id, picks] of Object.entries(patch.agentOptions))
      options[id as AgentId] = { ...options[id as AgentId], ...picks };
    next.agentOptions = options;
  }
  mkdirSync(lensHome(), { recursive: true });
  writeAtomic(settingsPath(), JSON.stringify(next, null, 2) + '\n');
  return next;
}

/** Whether summary mode asks for previews and sequences: the reader's switch, else the config's. */
export function buildPreviewsOn(config: LensConfig): boolean {
  return readSettings().buildPreviews ?? config.buildPreviews;
}

/** Whether summary mode asks for each flow as pseudocode (and the viewer shows flow pages): off unless they turn it on. */
export function pseudocodeOn(config: LensConfig): boolean {
  return readSettings().pseudocode ?? config.pseudocode;
}

/** Whether the viewer asks TypeScript about the code under the pointer: the reader's switch, else the config's (off). */
export function typescriptLspOn(config: LensConfig): boolean {
  return readSettings().typescriptLsp ?? config.typescriptLsp;
}

/** Whether lens records how long its steps take (timings.ts): the reader's switch, else the config's (off). */
export function timingsOn(config: LensConfig): boolean {
  return readSettings().timings ?? config.timings;
}

/** The agent lens runs itself for the summary and Ask (agents/): the reader's pick, else the config's (none). */
export function agentOn(config: LensConfig): AgentId | null {
  const settings = readSettings();
  return 'agent' in settings ? (settings.agent ?? null) : config.agent;
}

/** Every runner's picks, for the Settings menus */
export function agentOptions(): AgentOptions {
  return readSettings().agentOptions ?? {};
}

/** The model and effort a run of this agent takes, read as it starts */
export function agentPicks(id: AgentId): AgentPicks {
  return agentOptions()[id] ?? {};
}

/** What the reader tells the agent in every summary and answer; '' for nothing */
export function readerInstructions(): string {
  return (readSettings().instructions ?? '').trim();
}

/** The pull request CLI lens asks (prcli/): the reader's pick, else the config's; null: git alone */
export function prCliOn(config: LensConfig): PrCliId | null {
  const settings = readSettings();
  return 'prCli' in settings ? (settings.prCli ?? null) : config.prCli;
}

/** How the reader left the viewer; nothing for what they never set. */
export function viewSettings(): ViewSettings {
  return readSettings().view ?? {};
}
