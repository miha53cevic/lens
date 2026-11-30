import { useLens } from '../../store.ts';
import { flowAlgorithm } from '../../model/summaryList.ts';
import { plural } from '../../shared.ts';
import { AgentText } from '../AgentText.tsx';
import { Algorithm } from './Algorithm/index.tsx';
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
      <div data-part='algorithm-section'>
        <Algorithm algorithm={algorithm} />
      </div>
    </div>
  );
}
