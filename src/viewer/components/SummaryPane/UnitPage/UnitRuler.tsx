import { useMemo } from 'react';
import { useLens } from '../../../store.ts';
import { openConcernLines, type Unit } from '../../../model/signals.ts';
import { changeRows } from '../../../rows.ts';
import { isEditor, unitPlan } from '../../../model/plans.ts';
import { fileNotes } from '../../../model/notes.ts';
import { OverviewRuler } from '../../OverviewRuler.tsx';
import { useShownChanges } from './hooks.ts';

/** The unit's code's overview ruler: its changes and removed lines, its open concerns and the reader's notes for the agent. */
export function UnitRuler({ unit }: { unit: Unit }) {
  const { plan, concerns, notes } = useLens((state) => {
    const plan = unitPlan(state, unit);
    return {
      plan,
      concerns: openConcernLines(state.concernMarks, unit),
      notes: plan.file ? fileNotes(state.notes, plan.file).flagged : null,
    };
  });
  const flagged = useMemo(() => (notes?.size ? new Map([...notes, ...concerns]) : concerns), [notes, concerns]);
  const changedLines = useShownChanges(plan);
  const { editor, openRemoved } = useLens((state) => ({ editor: isEditor(state), openRemoved: state.openRemoved }));
  const items = useMemo(
    () =>
      editor
        ? changeRows(plan.items, changedLines, unit.displayFile, openRemoved, new Set(flagged.keys()))
        : plan.items,
    [editor, plan, changedLines, unit, openRemoved, flagged],
  );
  return <OverviewRuler path={unit.displayFile} items={items} changedLines={changedLines} flagged={flagged} />;
}
