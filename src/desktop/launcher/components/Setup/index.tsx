import clsx from 'clsx';
import { CalendarClock, MessageSquare, RefreshCw, Shapes, Terminal } from 'lucide-react';
import { Button } from '../../../../ui/Button.tsx';
import { IconButton } from '../../../../ui/IconButton.tsx';
import { Spinner } from '../../../../ui/Spinner.tsx';
import { Switch } from '../../../../ui/Switch.tsx';
import { tipAttrs } from '../../../../ui/Tip.tsx';
import { useApp } from '../../store.ts';
import { ROW } from './const.ts';
import { IntegrationCard } from './IntegrationCard.tsx';
import { SetupRow } from './SetupRow.tsx';
import { UpdateRow } from './UpdateRow.tsx';

/** Setup, in a tab of its own: what your agent needs to work with lens, the outside tools lens uses, and the way to the sandbox. */
export function Setup() {
  const setup = useApp((state) => state.setup);
  const version = useApp((state) => state.version);
  const integrations = useApp((state) => state.integrations);
  const checking = useApp((state) => state.checking);
  const busy = useApp((state) => state.status.kind === 'working');
  const update = useApp((state) => state.update);
  const whatsNew = useApp((state) => state.whatsNew);
  const daily = useApp((state) => state.dailyUpdateCheck);
  const checkedAt = useApp((state) => state.updateCheckedAt);
  // from a checkout or a build with no release, nothing is checked: the switch would do nothing
  const canCheck = update.kind !== 'source' && update.kind !== 'unsupported';
  return (
    <main
      data-part='setup'
      className='min-h-0 flex-1 overflow-y-auto motion:[transition:opacity_var(--motion-move)] motion:starting:opacity-0'
    >
      <div className='mx-auto w-full max-w-[660px] px-5 pb-7'>
        <div className='mt-6 mb-4 flex flex-wrap items-center gap-4 [&_h1]:m-0 [&_h1]:font-serif [&_h1]:text-xl/[1.2] [&_h1]:font-bold'>
          <h1>App</h1>
          <span className='flex-1' />
          <span data-part='setup-version' className='text-faint'>
            lens {version}
          </span>
        </div>
        <h2 className='mt-6 mb-2 px-2 eyebrow'>Updates</h2>
        <ul className='m-0 grid list-none gap-3 p-0'>
          <UpdateRow update={update} version={version} whatsNew={whatsNew} daily={daily} checkedAt={checkedAt} />
          {canCheck && (
            <li className={clsx(ROW, 'border-line')} id='setup-daily-update'>
              <CalendarClock size={16} />
              <span className='grid min-w-0 gap-1'>
                <span className='leading-[1.4] font-semibold'>Auto-check for updates</span>
                <span className='text-sm leading-[1.55] text-muted'>Checks once a day.</span>
              </span>
              <span className='flex items-center self-center'>
                <Switch
                  label='Auto-check for updates'
                  checked={daily}
                  onChange={(on) => window.lensApp.launcher.setDailyUpdateCheck(on)}
                />
              </span>
            </li>
          )}
        </ul>
        <h2 className='mt-6 mb-2 px-2 eyebrow'>Agent</h2>
        <ul className='m-0 grid list-none gap-3 p-0'>
          <SetupRow
            part='cli'
            icon={<Terminal size={16} />}
            name='The lens command'
            what={
              <>
                Lets your agent, and you, run <code>lens</code> in a terminal. It runs this app's own copy of the CLI.
              </>
            }
            item={setup.cli}
            busy={busy}
          />
          <SetupRow
            part='skills'
            icon={<MessageSquare size={16} />}
            name='Agent skills'
            what={
              <>
                <code>/lens-review</code> and <code>/lens-ask</code>, copied into your agent's skills folder and the
                shared one other agents read.
              </>
            }
            item={setup.skills}
            busy={busy}
          />
        </ul>
        <p data-part='hint' className='mx-2 mt-4 mb-0 text-sm/[1.5] text-muted'>
          Uninstall removes only what the app installed. A <code>lens</code> command or a skill folder that came from
          somewhere else is never touched.
        </p>
        {integrations.length > 0 && (
          <>
            <div className='mt-6 mb-1 flex items-center justify-between px-2'>
              <h2 className='m-0 eyebrow'>Integrations</h2>
              {/* logged in or installed from a terminal since: nothing else tells the app */}
              <IconButton
                id='integrations-check'
                size='sm'
                label='Check again'
                {...tipAttrs('Check again')}
                disabled={checking}
                data-checking={checking || undefined}
                onClick={() => window.lensApp.launcher.recheck()}
              >
                {checking ? <Spinner size={12} /> : <RefreshCw size={12} />}
              </IconButton>
            </div>
            <ul data-part='integrations' className='m-0 grid list-none gap-3 p-0'>
              {integrations.map((integration) => (
                <IntegrationCard key={integration.id} integration={integration} />
              ))}
            </ul>
          </>
        )}
        <h2 className='mt-6 mb-2 px-2 eyebrow'>Design system</h2>
        <ul className='m-0 grid list-none gap-3 p-0'>
          <li className={clsx(ROW, 'border-line')} id='setup-sandbox'>
            <Shapes size={16} />
            <span className='grid min-w-0 gap-1'>
              <span className='leading-[1.4] font-semibold'>Sandbox</span>
              <span className='text-sm leading-[1.55] [overflow-wrap:anywhere] text-muted [&_code]:text-text'>
                Every control lens is built from, in each of its states. It follows the code theme.
              </span>
            </span>
            <span className='flex items-center gap-3 self-center'>
              <Button size='sm' onClick={() => window.lensApp.launcher.sandbox()}>
                Open
              </Button>
            </span>
          </li>
        </ul>
      </div>
    </main>
  );
}
