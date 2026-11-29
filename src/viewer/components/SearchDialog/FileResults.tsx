import { useLens } from '../../store.ts';
import { openFoundFile } from '../../actions/dialogs.ts';
import { fileStatus, StatusLetter } from '../../../ui/FileStatus.tsx';
import { listRow } from '../../../ui/ListRow.tsx';
import { FILE_LIMIT } from './util.ts';
import { HIT_ROW } from './GroupHead.tsx';

interface FileResultsProps {
  query: string;
  found: number[];
  selected: number;
}

/** The files mode's list: each file's name, then its folder, the match marked where it is. */
export function FileResults({ query, found, selected }: FileResultsProps) {
  const files = useLens((state) => state.data.files);
  const wanted = query.trim().toLowerCase();
  if (wanted === '') return <div className='no-match'>find one of the {files.length} files by its path</div>;
  if (found.length === 0) return <div className='no-match'>no files match</div>;
  return (
    <>
      {found.map((fileIndex, rowIndex) => {
        const path = files[fileIndex].file;
        const status = files[fileIndex].status;
        const slash = path.lastIndexOf('/');
        // the match in the name when the name has it, else its first place in the path
        const inName = path.toLowerCase().indexOf(wanted, slash + 1);
        const at = inName !== -1 ? inName : path.toLowerCase().indexOf(wanted);
        const marked = (from: number, to: number) => {
          const start = Math.max(from, Math.min(at, to));
          const end = Math.max(start, Math.min(at + wanted.length, to));
          return (
            <>
              {path.slice(from, start)}
              {end > start && <span className='search-match'>{path.slice(start, end)}</span>}
              {path.slice(end, to)}
            </>
          );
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
