import clsx from 'clsx';
import { stepCite, type AlgorithmStep, type StepPart } from '../../../model/pseudocode.ts';
import { openCited } from '../../../actions/summary.ts';
import { Tag } from '../../../../ui/Tag.tsx';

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
  /** An entry point: its block's heading */
  heading?: boolean;
  /** A heading's block is all new or all removed: a tag says so */
  whole?: 'added' | 'removed' | null;
  /** Under an entry point's heading: indented past it */
  under?: boolean;
  onOpen?: () => void;
}

/**
 * One step, with an indent guide per level it is nested in. A click opens its unit at the line it
 * cites, which shows only under the pointer.
 */
export function Step({ step, heading, whole, under, onOpen }: StepProps) {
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
      style={{
        paddingLeft: `calc(${start} + ${step.depth} * var(--space-5))`,
        // a line under the first letter of each step this one is nested in
        backgroundImage: 'repeating-linear-gradient(to right, var(--line) 0 1px, transparent 1px var(--space-5))',
        backgroundSize: `calc(${step.depth} * var(--space-5)) 100%`,
        backgroundPosition: `${start} 0`,
        backgroundRepeat: 'no-repeat',
      }}
      onClick={() => {
        onOpen?.();
        openCited(row.unit, row.line);
      }}
    >
      <span className='[overflow-wrap:anywhere]'>
        <Parts parts={step.parts} />
      </span>
      {whole && (
        <Tag className='ml-2 align-middle' color={whole === 'added' ? 'var(--add)' : 'var(--del)'}>
          {whole === 'added' ? 'new' : 'removed'}
        </Tag>
      )}
      <span
        data-part='algo-cite'
        className='cite absolute top-1 right-2 bg-raised font-normal opacity-0 shadow-1 [transition:opacity_var(--motion)] group-hover/step:opacity-100 group-focus-visible/step:opacity-100'
      >
        {stepCite(row)}
      </span>
    </button>
  );
}
