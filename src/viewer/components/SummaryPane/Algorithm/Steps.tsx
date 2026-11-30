import type { PseudocodeRow } from '../../../../cli-app/summary/store.ts';
import { algorithmBlocks } from '../../../model/pseudocode.ts';
import type { Moment } from '../Drawings/BeforeNow.tsx';
import { Step } from './Step.tsx';

/** The steps at a moment, a block per entry point; a step opens its line, after `onOpen` (the dialog closing first). */
export function Steps({ rows, moment, onOpen }: { rows: PseudocodeRow[]; moment: Moment; onOpen?: () => void }) {
  return (
    <div data-part='algo-steps' data-moment={moment} className='pt-2 pb-3 text-base'>
      {algorithmBlocks(rows, moment).map((block) => (
        <div
          key={(block.trigger ?? block.steps[0]).index}
          data-part='algo-block'
          className='border-line py-1 [&+&]:mt-1 [&+&]:border-t [&+&]:pt-2'
        >
          {block.trigger && <Step step={block.trigger} heading whole={block.whole} onOpen={onOpen} />}
          {block.steps.map((step) => (
            <Step key={step.index} step={step} under={!!block.trigger} onOpen={onOpen} />
          ))}
        </div>
      ))}
    </div>
  );
}
