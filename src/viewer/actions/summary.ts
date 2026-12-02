// The Summary tab: the open unit, the list's filters, the reader's verdicts.

import { commit, type ConcernMark, getState, type SignalFilter, update } from '../store.ts';
import type { Unit } from '../model/signals.ts';
import { currentUnit, listModel } from '../model/summaryList.ts';
import { jumpToLine, landOn, stampWatcher } from './views.ts';
import { openRemovedRow } from './folds.ts';
import { saveMark } from './marks.ts';
import { openInInbox, revealMatches } from './inbox.ts';
import { api, tracked } from './status.ts';
import { check } from '../../ui/poll.ts';

export function openSummaryUnit(unitId: string): void {
  if (!openInInbox(unitId)) update({ summaryUnit: unitId, summaryFlow: null });
}

/** The picked agent starts writing the summary; the stamp poll follows the run from there. */
export function runAgentSummary(): Promise<boolean> {
  return tracked(
    { id: 'agent-summary', label: 'Starting the agent…', failed: "Couldn't start the agent" },
    async () => {
      await api('POST /api/agent/summary');
      update({ agentRun: { running: true, error: null } });
      void check(stampWatcher.id);
    },
  );
}

/**
 * A worktree with the review's end checked out (the summary's `checkout`), made by lens or found: the
 * summary can be written there. The desktop app opens the review in it, in a tab of its own.
 */
export function reviewInWorktree(): Promise<boolean> {
  return tracked({ id: 'worktree', label: 'Making the worktree…', failed: "Couldn't make the worktree" }, async () => {
    const { summary } = await api('POST /api/worktree');
    update((state) => ({ data: { ...state.data, summary } }));
  });
}

export function showOverview(): void {
  update({ summaryUnit: null, summaryFlow: null });
}

/** A flow's page: its algorithm, over the overview (summaryPage shows it only while it has one). */
export function openSummaryFlow(flow: string): void {
  update({ summaryUnit: null, summaryFlow: flow });
}

/** A step of a flow's algorithm: its unit open, and the cited line landed on as a cite in the unit is. */
export function openCited(unitId: string, label: string): void {
  openSummaryUnit(unitId);
  // the unit's rows must be drawn before the line can be found in them
  commit({});
  flashCited(label);
}

export function stepSummary(direction: number): void {
  const state = getState();
  const list = listModel(state);
  if (!list || list.order.length === 0) return;
  // from the overview, j starts at the top of the list and k at the bottom
  const position = state.summaryUnit === null ? -1 : list.order.indexOf(list.activeId ?? '');
  // stops at the first and the last change: no wrapping around
  const target = position === -1 ? (direction > 0 ? 0 : list.order.length - 1) : position + direction;
  const unitId = list.order[target];
  if (unitId) openSummaryUnit(unitId);
}

export function openUnitInCode(unit: Unit | null): void {
  if (!unit) return;
  const fileIndex = getState().data.files.findIndex((file) => file.file === unit.displayFile);
  if (fileIndex < 0 || unit.ranges.length === 0) return;
  jumpToLine(fileIndex, unit.changedLines[0] ?? unit.ranges[0].start);
}

export function setSignalFilter(signal: SignalFilter): void {
  update((state) => {
    const sumSignal = listModel(state)?.signal === signal ? null : signal;
    // a match folded away under its flow or in Read is one the filter didn't find for the reader
    return sumSignal === null ? { sumSignal } : { sumSignal, ...revealMatches({ ...state, sumSignal }) };
  });
}

// The agent's findings are suspicions; the reader decides: "real" or "dismissed", kept for the
// review by the server. The same mark again takes it back. `key` is the finding's (`findings` in
// model/signals.ts).
export function setMark(key: string, mark: ConcernMark): void {
  const marks = new Map(getState().concernMarks);
  const taken = marks.get(key) === mark;
  marks.delete(key);
  if (!taken) marks.set(key, mark); // re-insert: the oldest marks drop first
  update({ concernMarks: marks });
  void saveMark({ list: 'concerns', key, mark: taken ? null : mark });
}

/** The row a label ("N31" / "O16") points at, in the open unit's code. */
function citedRow(label: string): HTMLElement | null {
  const selector = label.startsWith('O')
    ? '.row[data-old="' + label.slice(1) + '"]'
    : '.row[data-line="' + label.slice(1) + '"]';
  return document.querySelector<HTMLElement>('[data-part="summary-pane"] [data-part="unit-code"] ' + selector);
}

/** A cite: the line in the unit's code, its fold opened, scrolled to and flashed. */
export function flashCited(label: string): boolean {
  const unit = currentUnit(getState());
  if (unit) openRemovedRow(unit.displayFile, label);
  const row = citedRow(label);
  if (!row || !unit) return false;
  landOn(row, unit.displayFile, label, true);
  return true;
}
