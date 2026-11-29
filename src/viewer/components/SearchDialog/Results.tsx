import type { ReactNode } from 'react';
import { useLens } from '../../store.ts';
import { jumpToHit } from '../../actions/dialogs.ts';
import { listRow } from '../../../ui/ListRow.tsx';
import { fileStatus, StatusLetter } from '../../../ui/FileStatus.tsx';
import { tipAttrs } from '../../../ui/Tip.tsx';
import { hitHtml, SEARCH_LIMIT, type SearchHit } from './util.ts';
import { GroupHead, HIT_ROW } from './GroupHead.tsx';

interface ResultsProps {
  query: string;
  hits: SearchHit[];
  selected: number;
}

/** The definitions first, then the usages grouped by file under a sticky head: the line number and the line around the match. */
export function Results({ query, hits, selected }: ResultsProps) {
  const files = useLens((state) => state.data.files);
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return (
      <div className='no-match'>
        {trimmed ? 'keep typing — at least 2 characters' : 'search across all ' + files.length + ' loaded files'}
      </div>
    );
  }
  if (hits.length === 0) return <div className='no-match'>no matches</div>;

  const rows: ReactNode[] = [];
  const definitionCount = hits.filter((hit) => hit.declares).length;
  if (definitionCount > 0) {
    rows.push(
      <GroupHead key='defined' defined count={definitionCount}>
        <span className='font-semibold text-accent'>Defined at</span>
      </GroupHead>,
    );
  }
  let lastFileIndex = -1;
  hits.forEach((hit, hitIndex) => {
    const file = files[hit.fileIndex];
    if (!hit.declares && hit.fileIndex !== lastFileIndex) {
      lastFileIndex = hit.fileIndex;
      const slash = file.file.lastIndexOf('/');
      rows.push(
        <GroupHead
          key={'file' + hit.fileIndex}
          count={hits.filter((other) => !other.declares && other.fileIndex === hit.fileIndex).length}
        >
          {file.status && <StatusLetter status={fileStatus(file.status)} />}
          <span className='font-semibold whitespace-nowrap text-text'>{file.file.slice(slash + 1)}</span>
          <span className='min-w-0 flex-1 overflow-hidden text-xs text-ellipsis whitespace-nowrap text-faint'>
            {file.file.slice(0, Math.max(0, slash))}
          </span>
        </GroupHead>,
      );
    }
    rows.push(
      <div
        key={hitIndex}
        {...listRow(hitIndex === selected, HIT_ROW)}
        data-part='search-hit'
        onClick={() => jumpToHit(hit.fileIndex, hit.line)}
      >
        <span className='text-right font-mono text-xs text-faint'>{hit.line}</span>
        <span className='flex min-w-0 items-baseline gap-2'>
          <span
            className='min-w-0 overflow-hidden font-code text-code text-ellipsis whitespace-pre'
            dangerouslySetInnerHTML={{ __html: hitHtml(file, hit) }}
          />
          {hit.declares && (
            <span
              data-part='path'
              className='max-w-[40%] flex-none overflow-hidden font-sans text-xs text-ellipsis whitespace-nowrap text-faint'
              {...tipAttrs(file.file, { cut: true })}
            >
              {hit.declares} · {file.file}
            </span>
          )}
        </span>
      </div>,
    );
  });
  if (hits.length >= SEARCH_LIMIT) {
    rows.push(
      <div key='limit' className='no-match'>
        stopped at {SEARCH_LIMIT} matches — refine the query
      </div>,
    );
  }
  return <>{rows}</>;
}
