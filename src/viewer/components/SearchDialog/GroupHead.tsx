import type { ReactNode } from 'react';
import { Tag } from '../../../ui/Tag.tsx';

/**
 * A row of the palette's list: the line number (or the status letter) in a fixed column, then the
 * rest. Each scrolls into sight below the sticky head (scroll-mt), not under it.
 */
export const HIT_ROW =
  'mx-2 grid scroll-mt-8 cursor-pointer grid-cols-[4ch_minmax(0,1fr)] items-baseline gap-3 py-1 pr-3 pl-2';

/** A group's head, sticky while its rows scroll under it: a file (or "Defined at") and how many hits it has. */
export function GroupHead({ count, defined, children }: { count: number; defined?: boolean; children: ReactNode }) {
  return (
    <div
      data-part='search-file'
      data-defined={defined ? '' : undefined}
      className='sticky top-0 z-(--z-sticky) flex min-w-0 items-center gap-2 bg-raised px-4 pt-2 pb-1 text-sm'
    >
      {children}
      {defined && <span className='flex-1' />}
      <Tag>{count}</Tag>
    </div>
  );
}
