import { GitPullRequest, RefreshCw } from 'lucide-react';
import type { OpenPr, RepoInfo } from '../../../shared/api.ts';
import { useApp } from '../../store.ts';
import { Field } from '../../../../ui/Field.tsx';
import { IconButton } from '../../../../ui/IconButton.tsx';
import { ListRow } from '../../../../ui/ListRow.tsx';
import { Skeleton } from '../../../../ui/Skeleton.tsx';
import { Spinner } from '../../../../ui/Spinner.tsx';
import { Tag } from '../../../../ui/Tag.tsx';
import { TextLink } from '../../../../ui/TextLink.tsx';
import { tipAttrs } from '../../../../ui/Tip.tsx';
import { NoOpenPrs } from './NoOpenPrs.tsx';
import { ago } from '../Start/util.ts';

interface PullRequestProps {
  repo: RepoInfo;
  value: string;
  onChange: (ref: string) => void;
}

// one function for every render, so the panel asks once when it shows, not on each render
const askForPrs = (panel: HTMLDivElement | null) => {
  if (panel) window.lensApp.launcher.loadPrs();
};

/** `lens pr`: a number on the repository's GitHub remote, or a PR's URL; with a PR CLI, its open PRs to pick from. */
export function PullRequest({ repo, value, onChange }: PullRequestProps) {
  const { github } = repo;
  const prs = useApp((state) => state.prs);
  // the CLI is asked once the panel shows: its list's shape until it answers, never the plain hint first
  const asking = useApp((state) => !!github && repo.prCli !== null && !state.prsAnswered);
  return (
    <div data-part='pr-panel' ref={askForPrs}>
      <Field
        size='lg'
        icon={<GitPullRequest size={16} />}
        id='picker-pr'
        aria-label='PR number or URL'
        placeholder='A number, or a GitHub PR URL'
        autoFocus
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {github && prs && <PrsHeader count={prs.length} />}
      {prs && prs.length > 0 ? (
        <ul data-part='open-prs' className='m-0 grid list-none gap-1 p-0'>
          {prs.map((pr) => (
            <li key={pr.number}>
              <OpenPrRow pr={pr} selected={value === String(pr.number)} onPick={() => onChange(String(pr.number))} />
            </li>
          ))}
        </ul>
      ) : asking ? (
        <PrsSkeleton />
      ) : github && prs ? (
        <NoOpenPrs github={github} />
      ) : (
        <p data-part='hint' className='mx-2 mt-2 mb-0 text-sm/[1.5] text-muted'>
          {github ? (
            <>
              On <b>{github.remote}</b> →{' '}
              <TextLink data-part='repo-link' onClick={() => window.lensApp.launcher.openRepo()}>
                github.com/{github.owner}/{github.repo}
              </TextLink>
              . Fetched with plain git, so it uses your normal git auth: no token, no GitHub API.
            </>
          ) : (
            <>No remote here points at GitHub, so lens has nowhere to fetch a pull request from.</>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * Above what the PR CLI answered, a list or none: nothing asks it again in the background (a network
 * call), so this does. What's shown stays while it asks.
 */
function PrsHeader({ count }: { count: number }) {
  const asking = useApp((state) => state.prsAsking);
  return (
    <div data-part='prs-header' className='mt-3 mb-1 flex items-center justify-between px-2'>
      <span className='eyebrow'>Open pull requests{count > 0 && ` · ${count}`}</span>
      <IconButton
        id='prs-refresh'
        type='button'
        size='sm'
        label='Check again'
        {...tipAttrs('Check again')}
        disabled={asking}
        data-checking={asking || undefined}
        onClick={() => window.lensApp.launcher.loadPrs()}
      >
        {asking ? <Spinner size={12} /> : <RefreshCw size={12} />}
      </IconButton>
    </div>
  );
}

/** The list on its way, row for row as OpenPrRow draws it; hidden for the first 150 ms, so a quick answer shows none. */
function PrsSkeleton() {
  return (
    <div data-part='prs-loading' aria-busy='true' className='mt-2 grid animate-[wait-hidden_150ms] gap-1'>
      {['60%', '45%', '52%'].map((width) => (
        <div key={width} className='grid grid-cols-[20px_48px_minmax(0,1fr)_auto] items-center gap-2 px-2 py-2'>
          <Skeleton size='icon' round className='size-5' />
          <Skeleton width='4ch' />
          <Skeleton width={width} />
          <Skeleton width='9ch' />
        </div>
      ))}
    </div>
  );
}

function OpenPrRow({ pr, selected, onPick }: { pr: OpenPr; selected: boolean; onPick: () => void }) {
  const updated = Date.parse(pr.updatedAt);
  return (
    <ListRow
      type='button'
      selected={selected}
      data-number={pr.number}
      className='grid w-full grid-cols-[20px_48px_minmax(0,1fr)_auto] items-center gap-2 px-2 py-2 text-md'
      onClick={onPick}
    >
      {/* the author's initial: no avatars, so the page loads nothing from outside */}
      <span
        aria-hidden
        className='grid size-5 place-items-center rounded-full border border-line-strong bg-raised text-2xs font-semibold text-muted'
      >
        {pr.author.slice(0, 1).toUpperCase()}
      </span>
      <span className='font-mono text-sm text-muted'>#{pr.number}</span>
      <span className='flex min-w-0 items-center gap-2'>
        <span className='overflow-hidden text-ellipsis whitespace-nowrap text-text'>{pr.title}</span>
        {pr.draft && <Tag>Draft</Tag>}
      </span>
      <span className='text-xs whitespace-nowrap text-faint'>
        {[pr.author, Number.isNaN(updated) ? null : ago(updated, Date.now())].filter(Boolean).join(' · ')}
      </span>
    </ListRow>
  );
}
