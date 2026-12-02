import type { ReactNode } from 'react';
import { useLens, type SettingsPage } from '../../store.ts';
import { treeModel } from '../../model/tree.ts';
import {
  setEditorLayout,
  setFullUnits,
  setHideTests,
  setHunksOnly,
  setIgnoreWhitespace,
  setLayout,
  setShowRemoved,
  setSideBySide,
  setWrapLines,
  setThreshold,
  setCodeFont,
  setWordDiff,
  stepCodeSize,
  stepUiZoom,
} from '../../actions/prefs.ts';
import {
  setAgent,
  setAgentPick,
  setBuildPreviews,
  setInstructions,
  setPrCli,
  setPseudocode,
  setTypescriptLsp,
} from '../../actions/previews.ts';
import { setTimings } from '../../actions/timings.ts';
import { CODE_SIZE_DEFAULT, CODE_SIZES } from '../../codeSize.ts';
import { UI_ZOOM_DEFAULT, UI_ZOOMS } from '../../../cli-app/zoom.ts';
import { isDiffMode } from '../../shared.ts';
import { isEditor, isSplit, layoutOf, wrapsLines } from '../../model/plans.ts';
import { CODE_FONT_MAX, codeFontHint } from '../../codeFont.ts';
import { Field } from '../../../ui/Field.tsx';
import { Kbd } from '../../../ui/Kbd.tsx';
import { Segmented } from '../../../ui/Segmented.tsx';
import { Select } from '../../../ui/Select.tsx';
import { isAgentId } from '../../../cli-app/agents/types.ts';
import { isPrCliId } from '../../../cli-app/prcli/types.ts';
import { EDITOR_IDS, EDITOR_NAMES, isEditorId } from '../../../cli-app/editorIds.ts';
import { setEditor } from '../../actions/editor.ts';
import { Stepper } from '../../../ui/Stepper.tsx';
import { Switch } from '../../../ui/Switch.tsx';
import { INSTRUCTIONS_PLACEHOLDER, LEVELS, NO_PICKS } from './const.ts';
import { INSTRUCTIONS_MAX } from '../../../cli-app/agents/types.ts';
import { TextArea } from '../../../ui/TextArea.tsx';
import { PageTitle, SettingRow } from './SettingRow.tsx';
import { foldLevelHint } from './util.ts';

/**
 * The view settings, a page per section of the rail. Every page is drawn and only the open one
 * shows, so each control keeps its id (and its state) whichever page is open.
 */
export function ViewPages({ page }: { page: SettingsPage }) {
  const view = useLens((state) => ({
    threshold: state.threshold,
    levelHint: foldLevelHint(state),
    diffMode: isDiffMode(state.data),
    testsPresent: treeModel(state).testsPresent,
    hunksOnly: state.hunksOnly,
    showRemoved: state.showRemoved,
    wordDiff: state.wordDiff,
    ignoreWhitespace: state.ignoreWhitespace,
    split: isSplit(state),
    editorLayout: state.editorLayout,
    inEditor: isEditor(state),
    layout: layoutOf(state),
    wraps: wrapsLines(state),
    hideTests: state.hideTests,
    codeSize: state.codeSize,
    codeFont: state.codeFont,
    uiZoom: state.uiZoom,
    hasSummary: state.data.summary !== null,
    buildPreviews: state.data.buildPreviews,
    pseudocode: state.data.pseudocode,
    typescriptLsp: state.data.typescriptLsp,
    timings: state.data.timings,
    agent: state.data.agent,
    agents: state.data.agents,
    runner: state.data.agents.find(({ id }) => id === state.data.agent) ?? null,
    picks: (state.data.agent && state.data.agentOptions[state.data.agent]) || NO_PICKS,
    instructions: state.data.instructions,
    prCli: state.data.prCli,
    prClis: state.data.prClis,
    fullUnits: state.fullUnits,
    editor: state.editor,
  }));
  const shown = (id: SettingsPage, children: ReactNode) => (
    <section data-part='settings-page' data-page={id} hidden={page !== id}>
      {children}
    </section>
  );
  const group = (title: string, children: ReactNode) => (
    <div data-part='settings-group' className='mb-5 last:mb-0'>
      <PageTitle>{title}</PageTitle>
      {children}
    </div>
  );

  return (
    <>
      {shown(
        'general',
        <>
          {group(
            'Interface',
            <SettingRow label='UI size' hint={'default ' + UI_ZOOM_DEFAULT + '%'} hintId='ui-zoom-hint'>
              <Stepper
                id='ui-zoom'
                label='UI size'
                value={view.uiZoom + '%'}
                lessLabel='Smaller'
                moreLabel='Larger'
                atMin={view.uiZoom === UI_ZOOMS[0]}
                atMax={view.uiZoom === UI_ZOOMS[UI_ZOOMS.length - 1]}
                onStep={stepUiZoom}
              />
            </SettingRow>,
          )}
          {group(
            'Code',
            <>
              <SettingRow label='Code size' hint={'default ' + CODE_SIZE_DEFAULT + 'px'} hintId='code-size-hint'>
                <Stepper
                  id='code-size'
                  label='code size'
                  value={view.codeSize + 'px'}
                  lessLabel='Smaller'
                  moreLabel='Larger'
                  atMin={view.codeSize === CODE_SIZES[0]}
                  atMax={view.codeSize === CODE_SIZES[CODE_SIZES.length - 1]}
                  onStep={stepCodeSize}
                />
              </SettingRow>
              <SettingRow
                label='Code font'
                htmlFor='code-font'
                hint={codeFontHint(view.codeFont)}
                hintId='code-font-hint'
              >
                <Field
                  id='code-font'
                  size='sm'
                  className='w-[240px] font-code'
                  placeholder='the default monospace'
                  maxLength={CODE_FONT_MAX}
                  value={view.codeFont}
                  onChange={(event) => setCodeFont(event.target.value)}
                  onClear={() => setCodeFont('')}
                  clearId='code-font-clear'
                  clearLabel='Back to the default font'
                />
              </SettingRow>
              <SettingRow label='Editor'>
                <Select
                  id='editor'
                  label='Editor'
                  value={view.editor ?? ''}
                  options={[
                    { value: '', label: 'None' },
                    ...EDITOR_IDS.map((id) => ({ value: id, label: EDITOR_NAMES[id] })),
                  ]}
                  onChange={(value) => setEditor(isEditorId(value) ? value : null)}
                />
              </SettingRow>
            </>,
          )}
        </>,
      )}
      {shown(
        'code',
        <>
          {group(
            'Folding',
            <SettingRow label='Fold level' hint={view.levelHint} hintId='threshold-hint'>
              <Segmented
                id='threshold'
                label='fold level'
                options={LEVELS}
                value={view.threshold}
                onChange={setThreshold}
              />
            </SettingRow>,
          )}
          {group(
            'TypeScript',
            <SettingRow
              label='Types and definitions'
              htmlFor='typescript-lsp'
              hint='hover a name to see its type, ⌘-click or Ctrl-click it to go to its definition'
            >
              <Switch id='typescript-lsp' checked={view.typescriptLsp} onChange={setTypescriptLsp} />
            </SettingRow>,
          )}
          {group(
            'Diff',
            <>
              {view.diffMode && (
                <SettingRow
                  label='Hunks only'
                  htmlFor='hunks-only'
                  hint={
                    view.inEditor
                      ? 'the Editor layout shows the whole file'
                      : 'only the changed lines and a few around them'
                  }
                  disabled={view.inEditor}
                >
                  <Kbd combo='h' />
                  <Switch
                    id='hunks-only'
                    disabled={view.inEditor}
                    checked={view.hunksOnly && !view.inEditor}
                    onChange={setHunksOnly}
                  />
                </SettingRow>
              )}
              {view.diffMode && (
                <SettingRow
                  label='Removed lines'
                  htmlFor='show-removed'
                  hint={
                    view.split
                      ? 'always shown side by side'
                      : view.inEditor
                        ? 'Editor: click a change in the gutter, or x for all'
                        : undefined
                  }
                  disabled={view.split || view.inEditor}
                >
                  <Kbd combo='x' />
                  <Switch
                    id='show-removed'
                    disabled={view.split || view.inEditor}
                    checked={view.split || (view.showRemoved && !view.inEditor)}
                    onChange={setShowRemoved}
                  />
                </SettingRow>
              )}
              {view.diffMode && (
                <SettingRow label='Word diff' htmlFor='word-diff' hint='the words a replaced line changed'>
                  <Kbd combo='d' />
                  <Switch id='word-diff' checked={view.wordDiff} onChange={setWordDiff} />
                </SettingRow>
              )}
              {view.diffMode && (
                <SettingRow
                  label='Ignore whitespace'
                  htmlFor='ignore-whitespace'
                  hint='lines that only changed indentation or spacing show as unchanged'
                >
                  <Kbd combo='i' />
                  <Switch id='ignore-whitespace' checked={view.ignoreWhitespace} onChange={setIgnoreWhitespace} />
                </SettingRow>
              )}
              {view.diffMode && view.editorLayout && (
                <SettingRow label='Layout'>
                  <Kbd combo='l' />
                  <Segmented
                    id='layout'
                    label='layout'
                    options={[
                      { value: 'split', label: 'Side by side' },
                      { value: 'unified', label: 'Unified' },
                      { value: 'editor', label: 'Editor' },
                    ]}
                    value={view.layout}
                    onChange={setLayout}
                  />
                </SettingRow>
              )}
              {view.diffMode && !view.editorLayout && (
                <SettingRow
                  label='Side by side'
                  htmlFor='side-by-side'
                  hint='the old side on the left, the new on the right'
                >
                  <Kbd combo='l' />
                  <Switch id='side-by-side' checked={view.split} onChange={setSideBySide} />
                </SettingRow>
              )}
              <SettingRow label='Wrap lines' htmlFor='wrap-lines' hint='long lines wrap instead of scrolling sideways'>
                <Kbd combo='z' />
                <Switch id='wrap-lines' checked={view.wraps} onChange={setWrapLines} />
              </SettingRow>
              {view.testsPresent && (
                <SettingRow label='Hide tests' htmlFor='hide-tests'>
                  <Kbd combo='t' />
                  <Switch id='hide-tests' checked={view.hideTests} onChange={setHideTests} />
                </SettingRow>
              )}
            </>,
          )}
        </>,
      )}
      {view.hasSummary &&
        shown(
          'summary',
          <>
            {group(
              'What the agent writes',
              <SettingRow
                label='Build previews'
                htmlFor='build-previews'
                hint="the agent also draws a UI diff's screens"
              >
                <Switch id='build-previews' checked={view.buildPreviews} onChange={setBuildPreviews} />
              </SettingRow>,
            )}
            {group(
              'Units',
              <SettingRow label='Full units' htmlFor='full-units' hint="the rest of a unit's file above and below it">
                <Switch id='full-units' checked={view.fullUnits} onChange={setFullUnits} />
              </SettingRow>,
            )}
          </>,
        )}
      {shown(
        'ai',
        <>
          {group(
            'Agent',
            <>
              <SettingRow label='Agent' htmlFor='agent' hint='writes the summary and answers Ask'>
                <Select
                  id='agent'
                  label='Agent'
                  value={view.agent ?? ''}
                  options={[
                    { value: '', label: 'Your agent (skills)' },
                    ...view.agents.map(({ id, name }) => ({ value: id, label: name })),
                  ]}
                  onChange={(value) => void setAgent(isAgentId(value) ? value : null)}
                />
              </SettingRow>
              {view.runner && view.runner.models.length > 0 && (
                <SettingRow label='Model' htmlFor='agent-model'>
                  <Select
                    id='agent-model'
                    label='Model'
                    value={view.picks.model ?? ''}
                    options={[{ value: '', label: 'Default' }, ...view.runner.models]}
                    onChange={(value) => void setAgentPick(view.runner!.id, { model: value || null })}
                  />
                </SettingRow>
              )}
              {view.runner && view.runner.efforts.length > 0 && (
                <SettingRow label='Effort' htmlFor='agent-effort' hint='more is slower and costs more'>
                  <Select
                    id='agent-effort'
                    label='Effort'
                    value={view.picks.effort ?? ''}
                    options={[{ value: '', label: 'Default' }, ...view.runner.efforts]}
                    onChange={(value) => void setAgentPick(view.runner!.id, { effort: value || null })}
                  />
                </SettingRow>
              )}
            </>,
          )}
          {group(
            'Instructions',
            // saved on leaving it; a key: text that arrives otherwise (a refresh) replaces what's shown
            <TextArea
              key={view.instructions}
              id='instructions'
              aria-label='Instructions'
              className='mt-2'
              rows={5}
              maxLength={INSTRUCTIONS_MAX}
              placeholder={INSTRUCTIONS_PLACEHOLDER}
              defaultValue={view.instructions}
              onBlur={(event) => {
                const typed = event.target.value.trim();
                if (typed !== view.instructions) void setInstructions(typed);
              }}
            />,
          )}
        </>,
      )}
      {shown(
        'experimental',
        group(
          'Experimental',
          <>
            <SettingRow
              label='Algorithms'
              htmlFor='pseudocode'
              hint="the summary writes each flow as pseudocode, before and now, on the flow's own page"
            >
              <Switch id='pseudocode' checked={view.pseudocode} onChange={setPseudocode} />
            </SettingRow>
            <SettingRow
              label='Editor layout'
              htmlFor='editor-layout'
              hint='a third diff editor layout: the file as it is now, its changes in the gutter, the old lines on a click'
            >
              <Switch id='editor-layout' checked={view.editorLayout} onChange={setEditorLayout} />
            </SettingRow>
            <SettingRow
              label='Pull requests'
              htmlFor='pr-cli'
              hint="plain git, or a host's CLI for the PR's own base, its title and the open ones"
            >
              <Select
                id='pr-cli'
                label='Pull requests'
                value={view.prCli ?? ''}
                options={[
                  { value: '', label: 'git only' },
                  ...view.prClis.map(({ id, name }) => ({ value: id, label: name })),
                ]}
                onChange={(value) => void setPrCli(isPrCliId(value) ? value : null)}
              />
            </SettingRow>
          </>,
        ),
      )}
      {shown(
        'debug',
        group(
          'Debug',
          <SettingRow
            label='Timings'
            htmlFor='timings'
            hint={
              <>
                how long each step takes; <code>lens timings</code> lists them
              </>
            }
          >
            <Switch id='timings' checked={view.timings} onChange={setTimings} />
          </SettingRow>,
        ),
      )}
    </>
  );
}
