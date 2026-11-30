// A flow's algorithm as the reader sees it: what each row did to the step, and its leading keyword.

import type { PseudocodeRow } from '../../cli-app/summary/store.ts';

/** What happened to a step; the agent never writes it, the row's sides say it. */
export type RowMark = 'added' | 'removed' | 'changed' | 'same';

export function rowMark(row: Pick<PseudocodeRow, 'before' | 'now'>): RowMark {
  if (row.before === null) return 'added';
  if (row.now === null) return 'removed';
  return row.before === row.now ? 'same' : 'changed';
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

// longest first: "else if" before "else", "for each" before a bare word
const KEYWORDS = [
  'else if',
  'for each',
  'if',
  'else',
  'while',
  'return',
  'stop',
  'skip',
  'on',
  'when',
  'every',
  'once',
];
const LEADING = new RegExp(`^(${KEYWORDS.join('|')})(?=[\\s:;,]|$)`, 'i');

/** A step's text split at its leading keyword, which the viewer bolds; '' when it starts with none. */
export function splitKeyword(text: string): { keyword: string; rest: string } {
  const match = LEADING.exec(text);
  return match ? { keyword: match[0], rest: text.slice(match[0].length) } : { keyword: '', rest: text };
}
