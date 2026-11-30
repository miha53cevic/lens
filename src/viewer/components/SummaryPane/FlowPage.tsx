import { useLens } from '../../store.ts';
import { flowAlgorithm } from '../../model/summaryList.ts';
import { algorithmCounts } from '../../model/pseudocode.ts';
import { plural } from '../../shared.ts';
import { AgentText } from '../AgentText.tsx';
import { Algorithm } from './Algorithm.tsx';
import { SUMMARY_COLUMN } from './const.ts';

/** A flow's own page: why it matters, its reading path, and the flow as an algorithm. */
export function FlowPage({ flow: title }: { flow: string }) {
  const { flow, algorithm } = useLens((state) => ({
    flow: state.data.summary?.flows.find((flow) => flow.title === title) ?? null,
    algorithm: flowAlgorithm(state, title),
  }));
  if (!flow || !algorithm) return null;
  return (
    <div data-part='flow-page' className={SUMMARY_COLUMN}>
      <div data-part='kicker' className='-mb-3 flex flex-wrap items-baseline gap-2 text-md text-muted'>
        {'Flow · ' + plural(Object.keys(flow.units).length, 'change')}
        {flow.path && <span className='font-mono text-xs text-faint'>{flow.path}</span>}
      </div>
      <h1
        data-part='flow-title'
        className='m-0 font-serif text-2xl/[1.22] font-bold tracking-[-0.015em] text-balance text-text'
      >
        {flow.title}
      </h1>
      {flow.why && (
        <p className='m-0 text-lg/[1.65] text-muted'>
          <AgentText text={flow.why} />
        </p>
      )}
      <div className='flex flex-col gap-2'>
        <div className='flex flex-wrap items-baseline gap-3'>
          <span className='eyebrow text-accent'>Algorithm</span>
          <span className='text-xs text-faint'>{algorithmCounts(algorithm.rows) + ' · a step opens its line'}</span>
        </div>
        {algorithm.stale && (
          <div data-part='algo-stale' className='text-md text-mod'>
            The code changed since this was written: some steps may no longer hold.
          </div>
        )}
        <Algorithm algorithm={algorithm} />
      </div>
    </div>
  );
}
