/**
 * Built-in categories: import, comment, guard, logging, telemetry,
 * error-boilerplate, accessor, barrel, data. Custom callPatterns in
 * .lens.json may introduce their own names, so regions carry plain strings.
 */
import type { AgentId } from './agents/types.ts';
import type { PrCliId } from './prcli/types.ts';

export type FoldCategory = string;

export type LanguageId = 'typescript' | 'tsx' | 'javascript';

export type DiffStatus = 'added' | 'modified';

export interface FoldRegion {
  /** 1-based, inclusive */
  startLine: number;
  /** 1-based, inclusive */
  endLine: number;
  category: FoldCategory;
  /** 0-3; a region folds when score <= foldLevel. 4 = never folds (keep markers/directive). */
  score: number;
  /** Honest one-line pill text shown in place of the folded lines */
  summary: string;
}

export interface FileFoldModel {
  file: string;
  /** null = shown but not classified (diff mode includes unsupported file types) */
  language: LanguageId | null;
  lineCount: number;
  /** Sorted by startLine, non-overlapping */
  regions: FoldRegion[];
  /** The file has syntax errors — folding is disabled so nothing is misclassified */
  parseError?: boolean;
  /** Diff mode: new-side line numbers touched by the diff */
  changedLines?: number[];
  /** Diff mode: how the diff produced this file. A deleted file has no lines: all of it is one removed block. */
  status?: DiffStatus | 'deleted';
  /** Diff mode: old-side lines the diff removed, anchored to new-side positions */
  removals?: RemovedBlock[];
  /** The names the file declares (parse/declarations.ts): the viewer's "defined at" */
  declarations?: Declaration[];
}

export type DeclarationKind = 'function' | 'class' | 'method' | 'property' | 'variable' | 'type' | 'enum' | 'namespace';

export interface Declaration {
  name: string;
  line: number;
  kind: DeclarationKind;
}

export interface RemovedBlock {
  /** New-side line number this block sits after (0 = before the first line) */
  afterLine: number;
  /** Old-side line number of the first removed line */
  oldStart: number;
  lines: string[];
}

/**
 * One fire-and-forget call rule: expression statements calling
 * `<receiver>.<method>(...)` fold under `category`. Receivers are glob-ish
 * names matched against the call receiver's trailing segment (`*` = any
 * identifier characters, so "*Logger" matches `requestLogger` via
 * `this.requestLogger.info(...)`).
 */
export interface CallPattern {
  category: FoldCategory;
  receivers: string[];
  /** Omitted = any method name */
  methods?: string[];
  /** Region score; defaults to its category's in folds */
  score?: number;
}

/**
 * The full rule set. lens ships its own rules as lens.defaults.json in this
 * same shape — the base rules are just a config file a project's .lens.json
 * merges over (or replaces entirely with "base": false).
 */
export interface LensConfig {
  /** Regions with score <= foldLevel fold; -1 folds nothing. */
  foldLevel: number;
  /** Shiki theme for the web viewer */
  theme: string;
  /** Each category's score (0-3), or false: never folds. A category not named scores 1. */
  folds: Record<FoldCategory, number | false>;
  callPatterns: CallPattern[];
  /** Comment keywords that keep a comment visible (scored above any fold level) */
  keepCommentMarkers: string[];
  /** A directive string; regions containing it (or starting right below it) never fold */
  keepDirective: string;
  /** Glob-ish path patterns the viewer's "hide tests" toggle matches against */
  testFilePatterns: string[];
  /** Glob-ish path patterns never read or tokenized in diff mode (lockfiles, minified) */
  exclude: string[];
  /** Summary mode asks the agent for previews of changed screens and sequence diagrams */
  buildPreviews: boolean;
  selfChecks: boolean;
  /** Summary mode asks for each flow as pseudocode, before and now, shown on its flow's page: an experiment, off until it's turned on */
  pseudocode: boolean;
  /** The viewer asks TypeScript's language server about the code under the pointer (lsp/): off until it's turned on */
  typescriptLsp: boolean;
  /** lens records how long its steps take, for `lens timings` (timings.ts): off until it's turned on */
  timings: boolean;
  /** The agent lens runs itself to write the summary and answer Ask questions (agents/); null: the user's own, through the skills */
  agent: AgentId | null;
  /** The CLI lens asks about a pull request's base, title and the open ones (prcli/); null: git alone */
  prCli: PrCliId | null;
}
