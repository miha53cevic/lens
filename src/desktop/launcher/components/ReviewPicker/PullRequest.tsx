import { GitPullRequest } from 'lucide-react';
import type { OpenPr, RepoInfo } from '../../../shared/api.ts';
import { useApp } from '../../store.ts';
import { Field } from '../../../../ui/Field.tsx';
import { ListRow } from '../../../../ui/ListRow.tsx';
import { Tag } from '../../../../ui/Tag.tsx';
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
      {prs && prs.length > 0 ? (
        <ul data-part='open-prs' className='m-0 mt-2 grid list-none gap-1 p-0'>
          {prs.map((pr) => (
            <li key={pr.number}>
              <OpenPrRow pr={pr} selected={value === String(pr.number)} onPick={() => onChange(String(pr.number))} />
            </li>
          ))}
        </ul>
      ) : (
        <p data-part='hint' className='mx-2 mt-2 mb-0 text-sm/[1.5] text-muted'>
          {github ? (
            <>
              On <b>{github.remote}</b> → github.com/{github.owner}/{github.repo}. Fetched with plain git, so it uses
              your normal git auth: no token, no GitHub API.
            </>
          ) : (
            <>No remote here points at GitHub, so lens has nowhere to fetch a pull request from.</>
          )}
        </p>
      )}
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
