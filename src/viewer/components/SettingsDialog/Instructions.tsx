import { useState } from 'react';
import { useLens } from '../../store.ts';
import { setInstructions } from '../../actions/previews.ts';
import { INSTRUCTIONS_MAX } from '../../../cli-app/agents/types.ts';
import { TextArea } from '../../../ui/TextArea.tsx';
import { INSTRUCTIONS_PLACEHOLDER } from './const.ts';

/** The reader's instructions to the agent, saved on leaving the field. */
export function Instructions() {
  const saved = useLens((state) => state.data.instructions);
  // what's typed and not saved yet; null shows the saved text
  const [draft, setDraft] = useState<string | null>(null);

  const save = async () => {
    if (draft === null) return;
    const typed = draft.trim();
    // not saved: what was typed stays, unless it was typed on meanwhile
    if (typed === saved || (await setInstructions(typed))) setDraft((now) => (now === draft ? null : now));
  };

  return (
    <TextArea
      id='instructions'
      aria-label='Instructions'
      className='mt-2 min-h-[64px] resize-y'
      rows={5}
      maxLength={INSTRUCTIONS_MAX}
      placeholder={INSTRUCTIONS_PLACEHOLDER}
      value={draft ?? saved}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => void save()}
    />
  );
}
