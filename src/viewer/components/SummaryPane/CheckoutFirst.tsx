import { FolderGit2, GitBranch } from 'lucide-react';
import type { SummaryView } from '../../../cli-app/summary/view.ts';
import { CopyCommand } from '../../../ui/CopyCommand.tsx';
import { Spinner } from '../../../ui/Spinner.tsx';
import { Tag } from '../../../ui/Tag.tsx';
import { TextLink } from '../../../ui/TextLink.tsx';
import { tipAttrs } from '../../../ui/Tip.tsx';
import { useLens } from '../../store.ts';
import { isBusy } from '../../model/status.ts';
import { reviewInWorktree } from '../../actions/summary.ts';

/** A diff that ends at a commit names its whole hash: shown this long, the whole in its tooltip. */
const SHORT_SHA = 12;

/**
 * What to do instead of running the summary command: this diff ends at a branch that isn't checked
 * out, and a summary is written from the code on disk (`checkoutFirst` on the server). A branch
 * another worktree has can't be checked out here: it is reviewed there (its path is the way). Otherwise lens can make
 * a worktree for it (the desktop app then opens the review in it), or the reader checks it out.
 */
export function CheckoutFirst({ checkout }: { checkout: NonNullable<SummaryView['checkout']> }) {
  const { branch, worktree } = checkout;
  const making = useLens((state) => isBusy(state, 'worktree'));
  const sha = /^[0-9a-f]{40}$/.test(branch);
  return (
    <div data-part='checkout-first' className='flex flex-col gap-3'>
      <div>
        A summary is written from the checked-out code, and this diff ends at{' '}
        <Tag mono icon={<GitBranch size={11} />} className='align-middle' {...tipAttrs(sha && branch)}>
          {sha ? branch.slice(0, SHORT_SHA) : branch}
        </Tag>
        {worktree ? (
          <>
            , which is checked out in{' '}
            {/* the app opens it in a tab (it reads the line the server prints); a browser has only the command */}
            <TextLink
              data-part='checkout-worktree'
              disabled={making}
              onClick={() => void reviewInWorktree()}
              {...tipAttrs('Review it there, in a new tab (in the desktop app)')}
            >
              <span data-part='worktree-root' className='min-w-0 font-mono text-sm wrap-anywhere'>
                {worktree.root}
              </span>
            </TextLink>
            : review it there.
          </>
        ) : (
          <>
            , which isn't checked out here:{' '}
            <TextLink
              data-part='review-worktree'
              icon={making ? <Spinner size={11} /> : <FolderGit2 size={11} />}
              disabled={making}
              onClick={() => void reviewInWorktree()}
              {...tipAttrs(
                'Makes a worktree under .lens/worktrees and reviews it there (in the desktop app, a new tab)',
              )}
            >
              review it in a new worktree
            </TextLink>
            .
          </>
        )}
      </div>
      {worktree ? (
        <>
          <div>
            <div className='text-sm text-muted'>Or run it there yourself:</div>
            <CopyCommand block wrap command={worktree.command} />
          </div>
        </>
      ) : (
        <div>
          <div className='text-sm text-muted'>Or check it out yourself:</div>
          <CopyCommand block wrap command={'git checkout ' + branch} />
        </div>
      )}
    </div>
  );
}
