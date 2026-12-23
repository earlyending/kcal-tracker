import { useRegisterSW } from 'virtual:pwa-register/react';

// Service worker in "prompt" mode: a new version is applied only when the user taps "Обновить",
// so nothing reloads in the middle of data entry.
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // iOS standalone apps can stay open for days: check for updates hourly.
      if (registration) {
        setInterval(() => void registration.update(), 60 * 60 * 1000);
      }
    },
  });

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="floating fixed inset-x-4 z-50 mx-auto flex min-h-12 max-w-lg items-center rounded-xl py-0.5 pr-1.5 pl-4"
      style={{ bottom: 'calc(var(--nav-space) + var(--foot-h, 0px) + 0.5rem)' }}
    >
      <span className="text-body flex-1 py-2">Доступна новая версия</span>
      <button
        type="button"
        className="text-muted active:bg-edge text-body min-h-11 shrink-0 rounded-full px-3 font-medium"
        onClick={() => setNeedRefresh(false)}
      >
        Позже
      </button>
      <button
        type="button"
        className="text-accent active:bg-edge text-body min-h-11 shrink-0 rounded-full px-3 font-medium"
        onClick={() => void updateServiceWorker(true)}
      >
        Обновить
      </button>
    </div>
  );
}
