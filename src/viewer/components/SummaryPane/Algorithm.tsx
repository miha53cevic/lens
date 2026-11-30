import clsx from 'clsx';
import type { CSSProperties } from 'react';
import type { PseudocodeRow } from '../../../cli-app/summary/store.ts';
import type { PseudocodeView } from '../../../cli-app/summary/view.ts';
import { oneSide, rowMark, splitKeyword, type RowMark } from '../../model/pseudocode.ts';
import { openCited } from '../../actions/summary.ts';
import { baseName } from '../../shared.ts';

// the mark, then Before and Now; a flow with one side has one column for it
const TWO_SIDES = 'grid-cols-[16px_minmax(0,1fr)_minmax(0,1fr)]';
const ONE_SIDE = 'grid-cols-[16px_minmax(0,1fr)]';
const MARK_TEXT: Record<RowMark, string> = { added: '+', removed: '−', changed: '~', same: '' };
const MARK_COLOR: Record<RowMark, string> = { added: 'text-add', removed: 'text-del', changed: 'text-mod', same: '' };
// a side with no step: hatched, so the other side's step reads as added or removed
const NO_STEP = 'bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--hover-bg)_6px_7px)]';

/** One side of a step: its leading keyword bold, indented by its depth. */
function Step({ text, depth, className }: { text: string | null; depth: number; className?: string }) {
  const { keyword, rest } = splitKeyword(text ?? '');
  return (
    <span
      className={clsx(
        'min-w-0 py-1 pr-2 pl-[calc(var(--space-2)+var(--depth)*var(--space-4))] leading-[1.5] [overflow-wrap:anywhere]',
        text === null && NO_STEP,
        className,
      )}
      style={{ '--depth': depth } as CSSProperties}
    >
      {keyword && <b className='font-bold text-text'>{keyword}</b>}
      {rest}
    </span>
  );
}

/** A step: a click opens its unit at the line it cites, which shows only under the pointer. */
function Row({ row, side }: { row: PseudocodeRow; side: 'new' | 'removed' | null }) {
  const mark = side ? 'same' : rowMark(row);
  const quiet = mark === 'same' && !side;
  return (
    <button
      type='button'
      data-part='algo-row'
      data-mark={side === 'new' ? 'added' : side === 'removed' ? 'removed' : mark}
      className={clsx(
        'group/step relative grid w-full cursor-pointer text-left hover:bg-hover-bg',
        side ? ONE_SIDE : TWO_SIDES,
        quiet ? 'text-muted' : 'text-text',
      )}
      onClick={() => openCited(row.unit, row.line)}
    >
      <span className={clsx('py-1 text-center font-bold', MARK_COLOR[mark])}>{MARK_TEXT[mark]}</span>
      {side ? (
        <Step text={side === 'new' ? row.now : row.before} depth={row.depth} />
      ) : (
        <>
          <Step
            text={row.before}
            depth={row.depth}
            className={clsx('border-r border-line', (mark === 'changed' || mark === 'removed') && 'bg-del-bg')}
          />
          <Step
            text={row.now}
            depth={row.depth}
            className={clsx((mark === 'changed' || mark === 'added') && 'bg-add-bg')}
          />
        </>
      )}
      <span
        data-part='algo-cite'
        className='cite absolute top-1 right-2 bg-raised opacity-0 shadow-1 [transition:opacity_var(--motion)] group-hover/step:opacity-100 group-focus-visible/step:opacity-100'
      >
        {baseName(row.unit.split('#')[0]).replace(/\.[^.]+$/, '') + ' ' + row.line}
      </span>
    </button>
  );
}

/** A flow as an algorithm: Before and Now side by side, a step per row; one column for a new or removed flow. */
export function Algorithm({ algorithm }: { algorithm: PseudocodeView }) {
  const side = oneSide(algorithm.rows);
  return (
    <div
      data-part='algorithm'
      data-side={side ?? undefined}
      className='overflow-hidden rounded-md border border-line bg-surface font-code text-code'
    >
      <div className={clsx('grid border-b border-line font-sans', side ? ONE_SIDE : TWO_SIDES)}>
        <span />
        {side ? (
          <span className='eyebrow px-2 py-1'>{side === 'new' ? 'Now' : 'Before'}</span>
        ) : (
          <>
            <span className='eyebrow px-2 py-1'>Before</span>
            <span className='eyebrow px-2 py-1'>Now</span>
          </>
        )}
      </div>
      {algorithm.rows.map((row, rowIndex) => (
        <Row key={rowIndex} row={row} side={side} />
      ))}
    </div>
  );
}
