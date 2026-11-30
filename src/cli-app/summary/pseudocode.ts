// The words pseudocode is written in, shared by what the agent is told (bundle.ts), what submit
// checks (validate.ts) and what the viewer draws (viewer/model/pseudocode.ts). Pure: the viewer imports it.

/** Control words that open a block wherever a step starts with one; longest first, for regex alternation */
export const PSEUDO_CONTROL = ['else if', 'for each', 'if', 'else', 'while'];

/** Words that start a run when a step starts with one: an entry point (`on`, `when`) or a schedule */
export const PSEUDO_ENTRIES = ['on', 'when', 'every', 'once'];

/** The words that open a block in pseudocode: only a step starting with one may have steps indented under it */
export const PSEUDO_BLOCKS = [...PSEUDO_CONTROL, ...PSEUDO_ENTRIES];

const OPENS_BLOCK = new RegExp(`^(${PSEUDO_BLOCKS.join('|')})(?=[\\s:;,]|$)`, 'i');

/** Whether a step opens a block (`PSEUDO_BLOCKS`), so the rows under it are its body */
export function opensBlock(step: string): boolean {
  return OPENS_BLOCK.test(step);
}
