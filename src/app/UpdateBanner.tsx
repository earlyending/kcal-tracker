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
      className="surface-card fixed inset-x-3 z-50 mx-auto flex max-w-lg items-center gap-3 rounded-xl p-3 pl-4"
      style={{ bottom: 'calc(var(--nav-space) + 0.5rem)' }}
    >
      <span className="flex-1 text-sm">Доступна новая версия</span>
      <button
        type="button"
        className="text-muted px-2 py-2 text-sm"
        onClick={() => setNeedRefresh(false)}
      >
        Позже
      </button>
      <button
        type="button"
        className="bg-primary text-on-primary active:bg-primary-hover min-h-9 rounded-full px-4 text-sm font-medium"
        onClick={() => void updateServiceWorker(true)}
      >
        Обновить
      </button>
    </div>
  );
}
