import { Link } from 'react-router';
import { PageTitle } from '../../ui/Placeholder';

export function ProfilePage() {
  return (
    <section>
      <PageTitle>Профиль</PageTitle>
      <div className="bg-surface border-border mb-4 rounded-xl border p-4">
        <p className="text-muted">Скоро. Здесь будут ваши данные и нормы КБЖУ.</p>
      </div>
      <Link
        to="/profile/diagnostics"
        className="bg-surface border-border flex min-h-12 items-center justify-between rounded-xl border px-4"
      >
        <span>Диагностика</span>
        <span aria-hidden="true" className="text-muted">
          ›
        </span>
      </Link>
      <p className="text-muted mt-6 text-center text-xs">Версия {__APP_VERSION__}</p>
    </section>
  );
}
