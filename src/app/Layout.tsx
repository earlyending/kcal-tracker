import { Outlet } from 'react-router';
import { BottomNav } from './BottomNav';

export function Layout() {
  return (
    <div className="flex h-full flex-col">
      <main
        className="flex-1 overflow-y-auto px-4 pb-4"
        style={{ paddingTop: 'max(env(safe-area-inset-top), 1rem)' }}
      >
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
