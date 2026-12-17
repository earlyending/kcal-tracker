import { ChartColumn, NotebookText, Plus, UserRound, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { cn } from '../ui/cn';

type Tab = { to: string; label: string; icon: LucideIcon; end?: boolean };

const TABS: Tab[] = [
  { to: '/', label: 'Дневник', icon: NotebookText, end: true },
  { to: '/add', label: 'Добавить', icon: Plus },
  { to: '/stats', label: 'Статистика', icon: ChartColumn },
  { to: '/profile', label: 'Профиль', icon: UserRound },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Основная навигация"
      className="border-border bg-bg/95 flex border-t backdrop-blur"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium',
              isActive ? 'text-text' : 'text-muted',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={cn(
                  'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                  isActive && 'bg-primary/35 text-accent',
                )}
              >
                <Icon className="size-5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
              </span>
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
