import { Copy, Link, MessageSquare, NotebookPen, SquareArrowOutUpRight } from 'lucide-react';
import { EDITOR_NAMES } from '../../cli-app/editorIds.ts';
import { useLens } from '../store.ts';
import { openInEditor } from '../actions/editor.ts';
import { MenuItem, MenuPanel, MenuSeparator } from '../../ui/Menu.tsx';
import { askOpenAndFocus } from '../ask/rail.ts';
import { startNote } from '../actions/notes.ts';
import { CODE_MENU, copySelectedLines, copySelectedPlace } from '../actions/codeMenu.ts';

/**
 * The code's right-click menu (actions/codeMenu.ts), on the lines it was opened on. It takes the
 * browser's place there, so it carries the copy items the browser's would.
 */
export function CodeMenu() {
  const editor = useLens((state) => state.editor);
  return (
    <MenuPanel id={CODE_MENU} className='w-[240px] origin-top-left'>
      <MenuItem id='code-menu-ask' icon={<MessageSquare size={14} />} shortcut='a' onSelect={askOpenAndFocus}>
        Ask about these lines
      </MenuItem>
      <MenuItem id='code-menu-note' icon={<NotebookPen size={14} />} onSelect={startNote}>
        Add a note
      </MenuItem>
      <MenuSeparator />
      <MenuItem id='code-menu-copy' icon={<Copy size={14} />} onSelect={() => void copySelectedLines()}>
        Copy lines
      </MenuItem>
      <MenuItem id='code-menu-place' icon={<Link size={14} />} onSelect={() => void copySelectedPlace()}>
        Copy file:line
      </MenuItem>
      {editor && (
        <>
          <MenuSeparator />
          <MenuItem
            id='code-menu-editor'
            icon={<SquareArrowOutUpRight size={14} />}
            shortcut='E'
            onSelect={() => void openInEditor()}
          >
            Open in {EDITOR_NAMES[editor]}
          </MenuItem>
        </>
      )}
    </MenuPanel>
  );
}
