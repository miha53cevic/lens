import { useState } from 'react';
import type { PseudocodeView } from '../../../../cli-app/summary/view.ts';
import { algorithmCounts, oneSide } from '../../../model/pseudocode.ts';
import { BeforeNow, type Moment } from '../Drawings/BeforeNow.tsx';
import { DrawingDialog, ExpandButton } from '../Drawings/DrawingDialog.tsx';
import { Steps } from './Steps.tsx';

/**
 * A flow as an algorithm, a step per row, Now or Before as picked (a new or removed flow has its one
 * side). Its head is a drawing card's: Before / Now and Expand on the right; expanded, it fills a dialog.
 */
export function Algorithm({ algorithm }: { algorithm: PseudocodeView }) {
  const side = oneSide(algorithm.rows);
  const [picked, setPicked] = useState<Moment>('now');
  const [expanded, setExpanded] = useState(false);
  const moment: Moment = side === 'new' ? 'now' : side === 'removed' ? 'before' : picked;
  const controls = side ? (
    <span className='eyebrow'>{side === 'new' ? 'Now' : 'Before'}</span>
  ) : (
    <BeforeNow value={picked} onChange={setPicked} />
  );
  const footer = <span className='ml-auto text-xs text-faint'>Click a step to open its line</span>;
  return (
    <section
      data-part='algorithm'
      data-side={side ?? undefined}
      data-moment={moment}
      className='flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-1'
    >
      <header className='flex min-h-control-lg items-center gap-2 border-b border-line px-4 py-2 text-sm text-muted'>
        <span className='font-semibold whitespace-nowrap text-text'>Algorithm</span>
        <span className='overflow-hidden text-xs text-ellipsis whitespace-nowrap text-faint'>
          {algorithmCounts(algorithm.rows)}
        </span>
        {algorithm.stale && (
          <span data-part='algo-stale' className='whitespace-nowrap text-mod'>
            code changed since
          </span>
        )}
        <span className='flex-1' />
        {controls}
        <ExpandButton onExpand={() => setExpanded(true)} />
      </header>
      <Steps rows={algorithm.rows} moment={moment} />
      {expanded && (
        <DrawingDialog
          title='Algorithm'
          stale={algorithm.stale}
          controls={controls}
          footer={footer}
          onClose={() => setExpanded(false)}
        >
          <div className='min-h-0 flex-1 overflow-auto rounded-lg border border-line bg-surface'>
            <Steps rows={algorithm.rows} moment={moment} onOpen={() => setExpanded(false)} />
          </div>
        </DrawingDialog>
      )}
    </section>
  );
}
