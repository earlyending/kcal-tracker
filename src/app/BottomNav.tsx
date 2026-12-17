import { ChartNoAxesColumn, NotebookText, Plus, UserRound, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { cn } from '../ui/cn';

type Tab = { to: string; label: string; icon: LucideIcon; end?: boolean };

const TABS: Tab[] = [
  { to: '/', label: 'Дневник', icon: NotebookText, end: true },
  { to: '/add', label: 'Добавить', icon: Plus },
  { to: '/stats', label: 'Статистика', icon: ChartNoAxesColumn },
  { to: '/profile', label: 'Профиль', icon: UserRound },
];

/** Full-width iOS tab bar (DESIGN.md «Tab bar»): top hairline, safe area below, no fills. */
export function BottomNav() {
  return (
    <nav
      aria-label="Основная навигация"
      className="bg-bg border-border absolute inset-x-0 bottom-0 z-40 border-t"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      <div className="mx-auto flex h-14 max-w-lg items-stretch">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                isActive ? 'text-text' : 'text-muted',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn('size-6', isActive && 'text-accent')}
                  style={isActive ? { strokeWidth: 2 } : undefined}
                  aria-hidden="true"
                />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
