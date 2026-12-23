import { ChevronLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

const CLASS =
  'text-text active:bg-raised -ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-base font-medium transition-colors duration-150';

/**
 * «‹ Назад» at the top of inner screens. By default goes one step back in history;
 * `to` makes it a link to a fixed screen, `onClick` replaces the navigation.
 */
export function BackButton({
  label = 'Назад',
  to,
  onClick,
}: {
  label?: string;
  to?: string;
  onClick?: () => void;
}) {
  const navigate = useNavigate();
  const content = (
    <>
      <ChevronLeft className="size-5" aria-hidden="true" />
      {label}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={CLASS}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick ?? (() => void navigate(-1))} className={CLASS}>
      {content}
    </button>
  );
}
