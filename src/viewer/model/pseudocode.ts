// A flow's algorithm as the reader sees it: what each row did to the step, its entry points as
// blocks, and each step's control words and names.

import type { PseudocodeRow } from '../../cli-app/summary/store.ts';
import { PSEUDO_CONTROL, PSEUDO_ENTRIES } from '../../cli-app/summary/pseudocode.ts';

/** What happened to a step; the agent never writes it, the row's sides say it. */
export type RowMark = 'added' | 'removed' | 'changed' | 'same';

export function rowMark(row: Pick<PseudocodeRow, 'before' | 'now'>): RowMark {
  if (row.before === null) return 'added';
  if (row.now === null) return 'removed';
  return row.before === row.now ? 'same' : 'changed';
}

/** The rows with a step at a moment, each with its index in the algorithm (a stable key across moments) */
export function momentRows<Row extends Pick<PseudocodeRow, 'before' | 'now'>>(
  rows: Row[],
  moment: 'before' | 'now',
): { row: Row; index: number }[] {
  return rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => (moment === 'now' ? row.now : row.before) !== null);
}

/** A flow that is new (every step added) or gone (every step removed) has one side only: one column. */
export function oneSide(rows: Pick<PseudocodeRow, 'before' | 'now'>[]): 'new' | 'removed' | null {
  if (rows.every((row) => row.before === null)) return 'new';
  if (rows.every((row) => row.now === null)) return 'removed';
  return null;
}

/** "12 steps, 7 changed", and "new flow" / "removed flow" before it when it has one side */
export function algorithmCounts(rows: Pick<PseudocodeRow, 'before' | 'now'>[]): string {
  const side = oneSide(rows);
  const changed = rows.filter((row) => rowMark(row) !== 'same').length;
  const steps = rows.length + (rows.length === 1 ? ' step' : ' steps');
  if (side) return (side === 'new' ? 'new flow · ' : 'removed flow · ') + steps;
  return steps + ', ' + changed + ' changed';
}

// Control words read as control flow wherever they stand (longest first: "else if" before "else");
// an entry's word only at a step's start ("click on a step" isn't one).
const ANYWHERE = [...PSEUDO_CONTROL, 'return', 'stop', 'skip'];
const KEYWORD = new RegExp(`\\b(${ANYWHERE.join('|')})\\b|^(${PSEUDO_ENTRIES.join('|')})\\b`, 'gi');
/** A depth-0 step that starts a run: the algorithm's blocks start at each (a schedule's `every` / `once` doesn't) */
const TRIGGER = /^(on|when)\b/i;

/** A stretch of a step's text: a control word, a name (in backticks), or neither */
export interface StepPart {
  text: string;
  keyword?: true;
  name?: true;
}

/** A step's text in parts, its backticks dropped. */
export function stepParts(text: string): StepPart[] {
  const flags = Array.from(text, () => ({ keyword: false, name: false, tick: false }));
  let inName = false;
  for (let at = 0; at < text.length; at++) {
    if (text[at] === '`') {
      flags[at].tick = true;
      inName = !inName;
    } else flags[at].name = inName;
  }
  for (const match of text.matchAll(KEYWORD)) {
    const span = flags.slice(match.index, match.index + match[0].length);
    if (span.some((flag) => flag.name || flag.tick)) continue;
    for (const flag of span) flag.keyword = true;
  }
  const parts: StepPart[] = [];
  flags.forEach((flag, at) => {
    if (flag.tick) return;
    const last = parts[parts.length - 1];
    const same = last && !!last.keyword === flag.keyword && !!last.name === flag.name;
    if (same) last.text += text[at];
    else
      parts.push({
        text: text[at],
        ...(flag.keyword ? { keyword: true } : {}),
        ...(flag.name ? { name: true } : {}),
      });
  });
  return parts;
}

/** One step as the reader sees it at a moment */
export interface AlgorithmStep {
  row: PseudocodeRow;
  /** Its index in the algorithm's rows: a key that holds across moments */
  index: number;
  /** Its depth inside its block (an entry point's steps start at 0) */
  depth: number;
  mark: RowMark;
  parts: StepPart[];
}

/** An entry point and the steps it runs; `trigger` is null for steps before any entry point */
export interface AlgorithmBlock {
  trigger: AlgorithmStep | null;
  steps: AlgorithmStep[];
  /** Every step of it is new (Now) or removed (Before), while the flow as a whole isn't */
  whole: 'added' | 'removed' | null;
}

/** The algorithm at a moment, in blocks: one per depth-0 `on …:` / `when …:` step, its steps under it. */
export function algorithmBlocks(rows: PseudocodeRow[], moment: 'before' | 'now'): AlgorithmBlock[] {
  const side = oneSide(rows);
  const blocks: AlgorithmBlock[] = [];
  let open: AlgorithmBlock | null = null;
  for (const { row, index } of momentRows(rows, moment)) {
    const text = (moment === 'now' ? row.now : row.before)!;
    const mark = rowMark(row);
    const step = (depth: number): AlgorithmStep => ({
      row,
      index,
      depth,
      mark,
      parts: stepParts(text),
    });
    if (row.depth === 0 && TRIGGER.test(text)) {
      open = { trigger: step(0), steps: [], whole: null };
      blocks.push(open);
      continue;
    }
    if (!open) {
      open = { trigger: null, steps: [], whole: null };
      blocks.push(open);
    }
    open.steps.push(step(open.trigger ? Math.max(0, row.depth - 1) : row.depth));
  }
  if (!side)
    for (const block of blocks) {
      const all = [...(block.trigger ? [block.trigger] : []), ...block.steps];
      const whole = moment === 'now' ? 'added' : 'removed';
      if (all.every((step) => step.mark === whole)) block.whole = whole;
    }
  return blocks;
}

/** Where a step points, as its hover shows it: the cited file's name without extension, and the line ("orders N10") */
export function stepCite(row: Pick<PseudocodeRow, 'unit' | 'line'>): string {
  return (
    row.unit
      .split('#')[0]
      .split('/')
      .pop()!
      .replace(/\.[^.]+$/, '') +
    ' ' +
    row.line
  );
}
