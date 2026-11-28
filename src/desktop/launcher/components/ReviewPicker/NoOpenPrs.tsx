import clsx from 'clsx';
import { ExternalLink } from 'lucide-react';
import type { RepoInfo } from '../../../shared/api.ts';
import { Button } from '../../../../ui/Button.tsx';

// the rows the list would show, outlined and fading: how much of each row its title takes
const GHOST_ROWS = [
  ['w-4/5', 'opacity-100'],
  ['w-3/5', 'opacity-60'],
  ['w-2/3', 'opacity-30'],
] as const;

/**
 * The PR CLI answered, and there is nothing open: said as that, not as a CLI that isn't there.
 * A closed or merged pull request still opens by its number.
 */
export function NoOpenPrs({ github }: { github: NonNullable<RepoInfo['github']> }) {
  return (
    <div
      data-part='no-open-prs'
      className='mt-3 grid justify-items-center gap-2 rounded-lg border border-dashed border-line-strong px-4 py-6 text-center'
    >
      <div aria-hidden className='mb-1 grid w-[220px] gap-1'>
        {GHOST_ROWS.map(([width, opacity]) => (
          <div
            key={width}
            className={clsx(
              'grid h-control-xs grid-cols-[12px_28px_minmax(0,1fr)] items-center gap-2 rounded-md border border-line px-2',
              opacity,
            )}
          >
            <span className='size-3 rounded-full bg-skeleton' />
            <span className='h-2 rounded-full bg-skeleton' />
            <span className={clsx('h-2 rounded-full bg-skeleton', width)} />
          </div>
        ))}
      </div>
      <div className='text-md font-semibold text-text'>No open pull requests</div>
      <div className='max-w-[400px] text-sm/[1.5] text-muted'>
        None are open on GitHub. A closed or merged one still opens: type its number above.
      </div>
      {/* in the picker's form: a plain button, or it would open the review */}
      <Button type='button' size='sm' className='font-mono' onClick={() => window.lensApp.launcher.openRepo()}>
        <ExternalLink size={13} />
        github.com/{github.owner}/{github.repo}
      </Button>
    </div>
  );
}
