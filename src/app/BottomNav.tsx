import { NavLink } from 'react-router';

type Tab = { to: string; label: string; icon: string; end?: boolean };

const TABS: Tab[] = [
  { to: '/', label: 'Дневник', icon: 'M4 5h16M4 12h16M4 19h10', end: true },
  { to: '/add', label: 'Добавить', icon: 'M12 5v14M5 12h14' },
  { to: '/stats', label: 'Статистика', icon: 'M5 19V11M12 19V5M19 19v-6' },
  {
    to: '/profile',
    label: 'Профиль',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
  },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Основная навигация"
      className="border-border bg-surface flex border-t"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs ${
              isActive ? 'text-accent' : 'text-muted'
            }`
          }
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={tab.icon} />
          </svg>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
