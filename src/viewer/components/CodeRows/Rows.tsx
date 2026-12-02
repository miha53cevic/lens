// The single rows of the code. They re-render only when their own props change: a fold level
// or a selection change touches a few rows, not the whole file.

import { memo } from 'react';
import clsx from 'clsx';
import { expandGap, toggleChange } from '../../actions/folds.ts';
import { ChevronsUpDown } from 'lucide-react';
import type { Change } from '../../rows.ts';
import { plural } from '../../../cli-app/text.ts';
import { tipAttrs } from '../../../ui/Tip.tsx';

const CHANGE_LABELS = { added: 'Added lines', replaced: 'Replaced lines', removed: 'Removed lines' };

interface GutterBarProps {
  path: string;
  kind: Change['kind'];
  /** The change's key; '' when there's nothing to open or close: a plain mark */
  changeKey: string;
  open: boolean;
  /** A closed removal, on the edge of the line beside it */
  edge?: 'above' | 'below';
}

/** Editor layout: a change in the gutter. A click shows the lines it removed, and again puts them away. */
function GutterBar({ path, kind, changeKey, open, edge }: GutterBarProps) {
  const className = clsx('gutter-bar', kind, edge);
  if (!changeKey) return <span data-part='gutter-bar' className={className} />;
  return (
    <button
      data-part='gutter-bar'
      className={className}
      aria-expanded={open}
      aria-label={CHANGE_LABELS[kind]}
      onClick={() => toggleChange(path, changeKey, !open)}
    />
  );
}

/** The Editor layout's props of a row: its change in pieces, so a row re-renders only when they change. */
interface EditorRowProps {
  path?: string;
  editor?: boolean;
  changeKind?: Change['kind'];
  changeKey?: string;
}

interface LineRowProps extends EditorRowProps {
  changeOpen?: boolean;
  /** The closed removal on its upper or lower edge */
  aboveKey?: string;
  belowKey?: string;
  line: number;
  /** The number shown, when it isn't `line`: side by side, an unchanged line's old-side number */
  num?: number;
  /** The highlighted line, as HTML */
  html: string;
  changed: boolean;
  /** A changed line that replaced one (word diff paired them), not a whole new one */
  replaced?: boolean;
  gutter: number;
  extraClass?: string;
}

export const LineRow = memo(function LineRow({
  line,
  num,
  html,
  changed,
  replaced,
  gutter,
  extraClass,
  path = '',
  editor,
  changeKind,
  changeKey = '',
  changeOpen = false,
  aboveKey,
  belowKey,
}: LineRowProps) {
  return (
    <div className={clsx('row', changed && 'changed', changed && replaced && 'replaced', extraClass)} data-line={line}>
      <span className='num'>{String(num ?? line).padStart(gutter)}</span>
      <span className={clsx('mark', editor ? 'editor' : changed && 'changed')}>
        {changeKind && <GutterBar path={path} kind={changeKind} changeKey={changeKey} open={changeOpen} />}
        {aboveKey && <GutterBar path={path} kind='removed' changeKey={aboveKey} open={false} edge='above' />}
        {belowKey && <GutterBar path={path} kind='removed' changeKey={belowKey} open={false} edge='below' />}
      </span>
      <span dangerouslySetInnerHTML={{ __html: html || ' ' }} />
    </div>
  );
});

interface RemovedLineRowProps extends EditorRowProps {
  /** The highlighted line, as HTML (word diff's marks in it) */
  html: string;
  /** Its old-side line: cites and the Ask rail point at it */
  oldLine: number;
  /** Side by side: the old side numbers its lines (unified marks them −) */
  numbered?: boolean;
  /** Replaced by a changed line (word diff paired them), not removed whole */
  replaced?: boolean;
  gutter: number;
  extraClass?: string;
}

export const RemovedLineRow = memo(function RemovedLineRow({
  html,
  oldLine,
  numbered,
  replaced,
  gutter,
  extraClass,
  path = '',
  editor,
  changeKind,
  changeKey = '',
}: RemovedLineRowProps) {
  return (
    <div className={clsx('row removed', replaced && 'replaced', extraClass)} data-old={oldLine}>
      <span className='num'>{(numbered ? String(oldLine) : '−').padStart(gutter)}</span>
      <span className={clsx('mark', editor && 'editor')}>
        {changeKind && <GutterBar path={path} kind={changeKind} changeKey={changeKey} open />}
      </span>
      <span dangerouslySetInnerHTML={{ __html: html || ' ' }} />
    </div>
  );
});

/** A removed line with nothing to point at (a renamed unit's old code). */
export function RemovedRow({ text, gutter }: { text: string; gutter: number }) {
  return (
    <div className='row removed'>
      <span className='num'>{'−'.padStart(gutter)}</span>
      <span className='mark' />
      <span>{text || ' '}</span>
    </div>
  );
}

/** Side by side: the side a line doesn't have (an added line has no old side, a removed one no new side). */
export function EmptyHalf({ side, gutter }: { side: 'left' | 'right'; gutter: number }) {
  return (
    <div className={clsx('row half none', side)}>
      <span className='num'>{''.padStart(gutter)}</span>
      <span className='mark' />
      <span />
    </div>
  );
}

interface GapRowProps {
  lineCount: number;
  gapKey: string;
  gutter: number;
}

/** The number column of hidden lines: the expand icon, as wide as the numbers (`gutter` characters). */
function GapNum({ gutter }: { gutter: number }) {
  return (
    <span className='num' style={{ minWidth: gutter + 'ch' }}>
      <ChevronsUpDown size={14} />
    </span>
  );
}

/** Hidden unchanged lines (hunks only), shown on a click. */
export function GapRow({ lineCount, gapKey, gutter }: GapRowProps) {
  return (
    <div className='row gap' onClick={() => expandGap(gapKey)}>
      <GapNum gutter={gutter} />
      <span className='mark' />
      <span>{plural(lineCount, 'hidden line')}</span>
    </div>
  );
}

/** "10–21", or "14" for one line */
export function lineSpan(start: number, end: number): string {
  return start === end ? String(start) : start + '–' + end;
}

interface SplitGapRowProps {
  /** Its new-side lines, and the same lines' old-side numbers */
  start: number;
  end: number;
  oldStart: number;
  oldEnd: number;
  gapKey: string;
  gutter: number;
}

/** Side by side, hidden unchanged lines: each half has the count, and its tooltip says which of its side's lines they are. */
export function SplitGapRow({ start, end, oldStart, oldEnd, gapKey, gutter }: SplitGapRowProps) {
  const label = plural(end - start + 1, 'hidden line');
  // the right half first, as in every split row
  return (
    <div className='srow gap-row' onClick={() => expandGap(gapKey)}>
      <div className='row half right gap' {...tipAttrs('lines ' + lineSpan(start, end))}>
        <GapNum gutter={gutter} />
        <span className='mark' />
        <span>{label}</span>
      </div>
      <div className='row half left gap' {...tipAttrs('lines ' + lineSpan(oldStart, oldEnd))}>
        <GapNum gutter={gutter} />
        <span className='mark' />
        <span>{label}</span>
      </div>
    </div>
  );
}

/** Where the shown code jumps (a unit's ranges break). */
export function BreakRow({ gutter }: { gutter: number }) {
  return (
    <div className='row unit-gap'>
      <span className='num'>{'⋯'.padStart(gutter)}</span>
      <span className='mark' />
      <span />
    </div>
  );
}
