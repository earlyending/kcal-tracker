import { Outlet, useLocation } from 'react-router';
import { BottomNav } from './BottomNav';

export function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="relative h-full">
      <main
        className="h-full overflow-y-auto px-4"
        style={{
          paddingTop: 'max(env(safe-area-inset-top), 1rem)',
          paddingBottom: 'calc(var(--nav-space) + 1.25rem)',
        }}
      >
        {/* a short rise on every screen change; the key restarts it */}
        <div key={pathname} className="animate-rise">
          <Outlet />
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
