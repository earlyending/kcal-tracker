import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from './cn';
import type { Icon } from './icon';
import { Panel, PanelStrip } from './Panel';
import { tintColor, type Tint } from './tint';

export type Way = {
  icon: Icon;
  tint: Tint;
  title: string;
  /** What happens there, in a few words */
  note: string;
  /** Full name for screen readers, if the title alone is not enough */
  label?: string;
} & (
  | { to: string; /** Handed to the next screen: the typed word */ state?: unknown }
  | {
      onClick: () => void;
      /** It is being done: the row stays where it is and takes no press */
      busy?: boolean;
      /** The note says why it did not work */
      failed?: boolean;
    }
);

/**
 * Nothing here (an empty list, a search without a result): one phrase and what can be done, each a row with
 * its reason. The first way is the most useful one.
 */
export function Ways({
  title,
  hint,
  ways,
}: {
  title: string;
  hint?: ReactNode;
  ways: readonly Way[];
}) {
  return (
    <Panel>
      <PanelStrip title={title} hint={hint} />
      {ways.map((way) => {
        const { icon: Glyph, tint } = way;
        const className =
          'active:bg-pressed flex min-h-[54px] w-full items-center gap-3 px-3.5 py-2 text-left transition-colors duration-150 disabled:opacity-60';
        const state = 'onClick' in way ? way : undefined;
        const content = (
          <>
            <Glyph
              className="mx-px size-5 shrink-0"
              style={{ color: tintColor(tint) }}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="text-body block leading-snug font-medium">{way.title}</span>
              <span
                className={cn(
                  'text-note block text-pretty',
                  state?.failed ? 'text-danger' : 'text-muted',
                )}
              >
                {way.note}
              </span>
            </span>
            <ChevronRight className="text-axis size-[18px] shrink-0" aria-hidden="true" />
          </>
        );
        return 'to' in way ? (
          <Link
            key={way.title}
            to={way.to}
            state={way.state}
            className={className}
            aria-label={way.label}
          >
            {content}
          </Link>
        ) : (
          <button
            key={way.title}
            type="button"
            onClick={way.onClick}
            disabled={way.busy}
            className={className}
            aria-label={way.label}
          >
            {content}
          </button>
        );
      })}
    </Panel>
  );
}
