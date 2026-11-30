import { FileText } from 'lucide-react';
import { useLens } from '../../../store.ts';
import { listModel, summaryPage } from '../../../model/summaryList.ts';
import { showOverview } from '../../../actions/summary.ts';
import { Kbd } from '../../../../ui/Kbd.tsx';
import { SignalChips } from './SignalChips.tsx';
import { ListRow } from '../../../../ui/ListRow.tsx';
import { InboxRail } from './InboxRail/index.tsx';

/** The Summary tab's list: each flow (the agent's priority orders them) a section of cards, then the changes in no flow. */
export function SummaryList() {
  const { list, overview, total } = useLens((state) => ({
    list: listModel(state)!,
    // a flow's page sits over the overview, but isn't it
    overview: summaryPage(state) === 'overview',
    total: state.data.summary!.units.length,
  }));
  const isActive = (unitId: string) => !overview && unitId === list.activeId;

  return (
    <>
      <ListRow
        selected={overview}
        data-part='sum-overview-item'
        data-active={overview || undefined}
        className='group/overview mb-1 flex w-full items-center gap-2 px-2 py-1 font-medium [&_[data-part=kbd-combo]]:ml-auto'
        onClick={showOverview}
      >
        <FileText size={14} className='group-data-active/overview:text-accent' />
        Overview
        <Kbd combo='g' />
      </ListRow>
      <SignalChips counts={list.counts} signal={list.signal} />
      <InboxRail flows={list.inbox} isActive={isActive} />
      {list.shownCount === 0 && (
        <div data-part='sum-list-empty' className='no-match'>
          {emptyListText(total, list.units.length)}
        </div>
      )}
    </>
  );
}

/** Why the list is empty: the diff has no changes to summarize, hide tests hid them all, or the filter did. */
function emptyListText(total: number, afterHideTests: number): string {
  if (total === 0) return 'no changes to summarize';
  if (afterHideTests === 0) return 'every change is in a test file: Hide tests (t) hides them';
  return 'no changes match the filter';
}
