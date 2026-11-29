import { useMemo } from 'react';
import type { UnitPlan } from '../../../model/plans.ts';

/** The lines the unit's code marks as changed: its own as drawn, or with Full units every change in its file. */
export function useShownChanges(plan: UnitPlan): ReadonlySet<number> {
  const changed = plan.full ? plan.file?.changedLines : undefined;
  const own = plan.unit.changedLines;
  return useMemo(() => new Set(changed ?? own), [own, changed]);
}
