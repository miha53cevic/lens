import { useMemo } from 'react';
import { unitChanges, type UnitPlan } from '../../../model/plans.ts';

/** The lines the unit's code marks as changed (unitChanges). */
export function useShownChanges(plan: UnitPlan): ReadonlySet<number> {
  const changed = unitChanges(plan);
  return useMemo(() => new Set(changed), [changed]);
}
