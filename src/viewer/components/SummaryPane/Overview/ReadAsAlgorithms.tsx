import { ChevronRight } from 'lucide-react';
import { useLens } from '../../../store.ts';
import { openSummaryFlow } from '../../../actions/summary.ts';
import { algorithmCounts } from '../../../model/pseudocode.ts';
import { ListRow } from '../../../../ui/ListRow.tsx';
import { AgentText } from '../../AgentText.tsx';

/** The flows the agent wrote as algorithms, in the flows' order: each opens its flow's page. */
export function ReadAsAlgorithms() {
  const { on, algorithms, flows } = useLens((state) => ({
    on: state.data.pseudocode,
    algorithms: state.data.summary?.pseudocode,
    flows: state.data.summary?.flows,
  }));
  if (!on || !algorithms || algorithms.length === 0 || !flows) return null;
  return (
    <div data-part='read-as-algorithms' className='flex flex-col gap-2'>
      <div className='eyebrow text-accent'>Read as algorithms</div>
      <div className='flex flex-col'>
        {algorithms.map((algorithm) => {
          const why = flows.find((flow) => flow.title === algorithm.flow)?.why;
          return (
            <ListRow
              key={algorithm.flow}
              data-part='algo-open'
              data-flow={algorithm.flow}
              className='group/open grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 px-3 py-2'
              onClick={() => openSummaryFlow(algorithm.flow)}
            >
              <span className='min-w-0 font-serif text-lg font-bold text-text group-hover/open:text-accent'>
                {algorithm.flow}
              </span>
              <span className='text-xs whitespace-nowrap text-faint'>{algorithmCounts(algorithm.rows)}</span>
              <ChevronRight size={14} className='text-muted group-hover/open:text-accent' />
              {why && (
                <span className='col-[1/-1] text-sm text-muted'>
                  <AgentText text={why} />
                </span>
              )}
            </ListRow>
          );
        })}
      </div>
    </div>
  );
}
