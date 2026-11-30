import clsx from 'clsx';
import { useState, type CSSProperties } from 'react';
import type { PseudocodeRow } from '../../../cli-app/summary/store.ts';
import type { PseudocodeView } from '../../../cli-app/summary/view.ts';
import {
  algorithmBlocks,
  algorithmCounts,
  oneSide,
  type AlgorithmStep,
  type StepPart,
} from '../../model/pseudocode.ts';
import { openCited } from '../../actions/summary.ts';
import { baseName } from '../../shared.ts';
import { Tag } from '../../../ui/Tag.tsx';
import { BeforeNow, type Moment } from './Drawings/BeforeNow.tsx';
import { DrawingDialog, ExpandButton } from './Drawings/DrawingDialog.tsx';

/** A step's text: control words in the accent, names as code. */
function Parts({ parts }: { parts: StepPart[] }) {
  return parts.map((part, at) => (
    <span
      key={at}
      className={clsx(
        part.keyword && 'font-semibold text-accent',
        part.name && 'rounded-xs bg-surface-2 px-1 font-code text-code',
      )}
    >
      {part.text}
    </span>
  ));
}

interface StepProps {
  step: AlgorithmStep;
  /** An entry point: its block's heading, with a tag when the whole block is new or removed */
  heading?: { whole: 'added' | 'removed' | null };
  /** Under an entry point's heading: indented past it */
  under?: boolean;
  onOpen?: () => void;
}

/**
 * One step, with an indent guide per level it is nested in. A click opens its unit at the line it
 * cites, which shows only under the pointer.
 */
function Step({ step, heading, under, onOpen }: StepProps) {
  const { row } = step;
  // where depth 0 starts: a heading's steps sit a step's indent past it
  const start = under ? 'calc(var(--space-4) + var(--space-6))' : 'var(--space-4)';
  return (
    <button
      type='button'
      data-part={heading ? 'algo-trigger' : 'algo-row'}
      data-mark={step.mark}
      className={clsx(
        'group/step relative block w-full cursor-pointer pr-4 text-left text-text hover:bg-hover-bg',
        heading ? 'py-1 font-semibold' : 'leading-[26px]',
      )}
      style={
        {
          paddingLeft: `calc(${start} + ${step.depth} * var(--space-5))`,
          // a line under the first letter of each step this one is nested in
          backgroundImage: 'repeating-linear-gradient(to right, var(--line) 0 1px, transparent 1px var(--space-5))',
          backgroundSize: `calc(${step.depth} * var(--space-5)) 100%`,
          backgroundPosition: `${start} 0`,
          backgroundRepeat: 'no-repeat',
        } as CSSProperties
      }
      onClick={() => {
        onOpen?.();
        openCited(row.unit, row.line);
      }}
    >
      <span className='[overflow-wrap:anywhere]'>
        <Parts parts={step.parts} />
      </span>
      {heading?.whole && (
        <Tag className='ml-2 align-middle' color={heading.whole === 'added' ? 'var(--add)' : 'var(--del)'}>
          {heading.whole === 'added' ? 'new' : 'removed'}
        </Tag>
      )}
      <span
        data-part='algo-cite'
        className='cite absolute top-1 right-2 bg-raised font-normal opacity-0 shadow-1 [transition:opacity_var(--motion)] group-hover/step:opacity-100 group-focus-visible/step:opacity-100'
      >
        {baseName(row.unit.split('#')[0]).replace(/\.[^.]+$/, '') + ' ' + row.line}
      </span>
    </button>
  );
}

/** The steps at a moment, a block per entry point; a step opens its line, after `onOpen` (the dialog closing first). */
function Steps({ rows, moment, onOpen }: { rows: PseudocodeRow[]; moment: Moment; onOpen?: () => void }) {
  return (
    <div data-part='algo-steps' data-moment={moment} className='pt-2 pb-3 text-base'>
      {algorithmBlocks(rows, moment).map((block) => (
        <div
          key={(block.trigger ?? block.steps[0]).index}
          data-part='algo-block'
          className='border-line py-1 [&+&]:mt-1 [&+&]:border-t [&+&]:pt-2'
        >
          {block.trigger && <Step step={block.trigger} heading={{ whole: block.whole }} onOpen={onOpen} />}
          {block.steps.map((step) => (
            <Step key={step.index} step={step} under={!!block.trigger} onOpen={onOpen} />
          ))}
        </div>
      ))}
    </div>
  );
}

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
