import type { ComponentType } from 'react';
import { NavLink, useLocation } from 'react-router';
import { diaryQuery, useDiaryParams } from '../features/diary/diaryParams';
import { cn } from '../ui/cn';
import { BOTTOM_BAR_ID } from '../ui/scroll';
import { AddIcon, DiaryIcon, MoneyIcon, ProfileIcon, StatsIcon } from './barIcons';

type Tab = {
  to: string;
  label: string;
  /** Without it the tab is «Добавить»: a disc that never looks open */
  icon?: ComponentType<{ filled: boolean }>;
  end?: boolean;
};

const TABS: Tab[] = [
  { to: '/', label: 'Дневник', icon: DiaryIcon, end: true },
  { to: '/add', label: 'Добавить' },
  { to: '/stats', label: 'Статистика', icon: StatsIcon },
  { to: '/money', label: 'Деньги', icon: MoneyIcon },
  { to: '/profile', label: 'Профиль', icon: ProfileIcon },
];

/** Bottom bar (DESIGN.md): own drawings, an outline at rest, filled white when open. Safe area below. */
export function BottomNav() {
  const { date, today, next } = useDiaryParams();
  // the open day goes along: «Добавить» pressed on yesterday's diary must not write to today
  const day = next ? diaryQuery(date, next) : date === today ? '' : diaryQuery(date);
  // the vitamins are a page of «Профиль», but keep their old address
  const inProfile = useLocation().pathname.startsWith('/micros');
  return (
    <nav
      id={BOTTOM_BAR_ID}
      aria-label="Основная навигация"
      className="bg-bg border-border absolute inset-x-0 bottom-0 z-40 border-t"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      <div className="mx-auto flex h-[62px] max-w-lg items-stretch px-1.5">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to === '/add' ? `${to}${day}` : to}
            end={end}
            className={({ isActive: here }) => {
              const isActive = here || (inProfile && to === '/profile');
              return cn(
                'group active:text-text flex flex-auto flex-col items-center justify-end gap-1 pb-2 text-xs leading-[1.2] font-medium transition-colors duration-150',
                isActive ? 'text-text font-semibold' : 'text-muted',
              );
            }}
          >
            {({ isActive }) => (
              <>
                {Icon ? (
                  <Icon filled={isActive || (inProfile && to === '/profile')} />
                ) : (
                  <AddIcon />
                )}
                {/* the place of the bold label is always kept, so the bar does not move between tabs */}
                <span
                  data-label={label}
                  className="grid justify-items-center after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)]"
                >
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
