import type { ReactNode } from 'react';
import { useLens } from '../../store.ts';
import { openFoundFile } from '../../actions/dialogs.ts';
import { fileStatus, StatusLetter } from '../../../ui/FileStatus.tsx';
import { listRow } from '../../../ui/ListRow.tsx';
import { FILE_LIMIT, type FoundFile } from './util.ts';
import { HIT_ROW } from './GroupHead.tsx';

interface FileResultsProps {
  query: string;
  found: FoundFile[];
  selected: number;
}

/** The files mode's list: each file's name, then its folder, the query's characters marked where they matched. */
export function FileResults({ query, found, selected }: FileResultsProps) {
  const files = useLens((state) => state.data.files);
  const wanted = query.trim().toLowerCase();
  if (wanted === '') return <div className='no-match'>find one of the {files.length} files by its path</div>;
  if (found.length === 0) return <div className='no-match'>no files match</div>;
  return (
    <>
      {found.map(({ fileIndex, positions }, rowIndex) => {
        const path = files[fileIndex].file;
        const status = files[fileIndex].status;
        const slash = path.lastIndexOf('/');
        const matched = new Set(positions);
        // the path from `from` to `to`, each run of matched characters in one mark
        const marked = (from: number, to: number) => {
          const parts: ReactNode[] = [];
          let start = from;
          while (start < to) {
            let end = start + 1;
            while (end < to && matched.has(end) === matched.has(start)) end++;
            const text = path.slice(start, end);
            parts.push(
              matched.has(start) ? (
                // the accent, not a text hit's tinted box: fuzzy marks fall letters apart, and a box on each is noise
                <span key={start} className='font-semibold text-accent'>
                  {text}
                </span>
              ) : (
                text
              ),
            );
            start = end;
          }
          return parts;
        };
        return (
          <div
            key={fileIndex}
            {...listRow(rowIndex === selected, HIT_ROW)}
            data-part='search-hit'
            data-path=''
            onClick={() => openFoundFile(fileIndex)}
          >
            <span className='text-right'>{status && <StatusLetter status={fileStatus(status)} />}</span>
            <span className='flex min-w-0 items-baseline gap-2 whitespace-nowrap'>
              <span className='font-semibold text-text'>{marked(slash + 1, path.length)}</span>
              <span className='min-w-0 overflow-hidden text-xs text-ellipsis text-faint'>
                {marked(0, Math.max(0, slash))}
              </span>
            </span>
          </div>
        );
      })}
      {found.length >= FILE_LIMIT && <div className='no-match'>the first {FILE_LIMIT} — type more of the path</div>}
    </>
  );
}
