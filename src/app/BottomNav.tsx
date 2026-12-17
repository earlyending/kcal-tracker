import { ChartNoAxesColumn, NotebookText, Plus, UserRound, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { cn } from '../ui/cn';

type Tab = { to: string; label: string; icon: LucideIcon; end?: boolean; main?: boolean };

const TABS: Tab[] = [
  { to: '/', label: 'Дневник', icon: NotebookText, end: true },
  { to: '/add', label: 'Добавить', icon: Plus, main: true },
  { to: '/stats', label: 'Статистика', icon: ChartNoAxesColumn },
  { to: '/profile', label: 'Профиль', icon: UserRound },
];

/** Floating frosted bar; «Добавить» is always a filled button — the most frequent action. */
export function BottomNav() {
  return (
    <nav
      aria-label="Основная навигация"
      className="glass absolute inset-x-3 z-40 flex h-16 items-stretch rounded-[22px] px-1 shadow-2xl shadow-black/60"
      style={{ bottom: 'var(--nav-bottom)' }}
    >
      {TABS.map(({ to, label, icon: Icon, end, main }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'flex flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors',
              isActive ? 'text-text' : 'text-muted',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={cn(
                  'flex h-8 w-12 items-center justify-center rounded-full transition-all duration-200',
                  main &&
                    'from-primary-hover to-primary h-8 w-10 rounded-xl bg-gradient-to-b text-white shadow-[0_4px_12px_-3px_rgb(43_74_168/0.8)]',
                  !main && isActive && 'text-accent bg-white/[0.08]',
                )}
              >
                <Icon
                  className={cn('size-[22px]', !main && isActive && 'duotone')}
                  style={main || isActive ? { strokeWidth: 2.1 } : undefined}
                  aria-hidden="true"
                />
              </span>
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
