// The rows of a code plan (rows.ts): the Code view's file and a summary unit's code alike.

import type { ReactNode } from 'react';
import type { CodeItem } from '../../rows.ts';
import { BreakRow, GapRow, LineRow, RemovedLineRow } from './Rows.tsx';
import { Region } from './Region.tsx';
import { Context } from './Context.tsx';
import type { RowContext } from './types.ts';
import { escapeHtml } from '../../shared.ts';
import './style.css';

export { RemovedRow } from './Rows.tsx';
export { SplitRows, holdSelectionSide } from './Split.tsx';

interface CodeRowsProps extends RowContext {
  items: CodeItem[];
}

export function CodeRows({ items, ...context }: CodeRowsProps) {
  return <>{planRows(items, context)}</>;
}

/** The rows for plan items, each followed by the notes on it. */
export function planRows(items: CodeItem[], context: RowContext): ReactNode[] {
  return items.flatMap((item, itemIndex) => itemRows(item, itemIndex, context));
}

function itemRows(item: CodeItem, itemIndex: number, context: RowContext): ReactNode[] {
  const { path, lines, plainLines, changedLines, removed, replaced, gutter, marks } = context;
  const withNotes = (label: string, row: ReactNode) => [row, ...(marks?.notes?.get(label) ?? [])];
  switch (item.kind) {
    case 'line': {
      const label = 'N' + item.line;
      const { change } = item;
      // a closed change reads as the code it is now
      const closed = change !== undefined && !change.open;
      return withNotes(
        label,
        <LineRow
          key={label}
          line={item.line}
          html={(closed && plainLines ? plainLines : lines)[item.line - 1] ?? ''}
          changed={changedLines.has(item.line) && !closed}
          replaced={replaced?.lines.has(item.line)}
          path={path}
          editor={plainLines !== undefined}
          changeKind={change?.kind}
          changeKey={change?.key}
          changeOpen={change?.open}
          aboveKey={item.above?.key}
          belowKey={item.below?.key}
          gutter={gutter}
          extraClass={marks?.classes?.get(label)}
        />,
      );
    }
    case 'removed': {
      const label = 'O' + item.old;
      return withNotes(
        label,
        <RemovedLineRow
          key={label}
          html={removed.get(item.old) ?? escapeHtml(item.text)}
          oldLine={item.old}
          replaced={replaced?.old.has(item.old)}
          path={path}
          editor={plainLines !== undefined}
          changeKind={item.change?.kind}
          changeKey={item.change?.key}
          gutter={gutter}
          extraClass={marks?.classes?.get(label)}
        />,
      );
    }
    case 'gap':
      return [<GapRow key={item.key} lineCount={item.end - item.start + 1} gapKey={item.key} gutter={gutter} />];
    case 'break':
      return [<BreakRow key={'break' + itemIndex} gutter={gutter} />];
    case 'region':
      return [
        <Region
          key={'R' + item.region.startLine}
          region={item.region}
          labels={bodyLabels(item.body)}
          hidesRemoval={hidesRemoval(item.body)}
          context={context}
        >
          {planRows(item.body, context)}
        </Region>,
      ];
    case 'context':
      return [
        <Context key={item.key} item={item} context={context}>
          {planRows(item.body, context)}
        </Context>,
      ];
  }
}

/** Editor layout: a closed removal's mark is on one of the fold's lines. */
function hidesRemoval(body: CodeItem[]): boolean {
  return body.some((item) => item.kind === 'line' && (item.above || item.below));
}

function bodyLabels(body: CodeItem[]): string[] {
  return body.flatMap((item) =>
    item.kind === 'line' ? ['N' + item.line] : item.kind === 'removed' ? ['O' + item.old] : [],
  );
}
