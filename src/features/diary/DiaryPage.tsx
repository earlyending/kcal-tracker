import { Link } from 'react-router';
import { localDateString } from '../../lib/date';
import { computeNorms } from '../../lib/nutrition/norms';
import { Card } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { useProfileData } from '../profile/useProfileData';

export function DiaryPage() {
  const data = useProfileData();
  const result =
    data.status === 'ready' && data.profile
      ? computeNorms(data.profile, data.weightKg, localDateString())
      : undefined;

  return (
    <section>
      <PageTitle>Дневник</PageTitle>
      {result?.ok && (
        <Card>
          <p className="text-muted text-sm">Ваша норма на день</p>
          <p className="text-2xl font-bold tabular-nums">{result.norms.values.kcal} ккал</p>
          <p className="text-muted text-sm tabular-nums">
            Б {result.norms.values.protein} · Ж {result.norms.values.fat} · У{' '}
            {result.norms.values.carbs}
          </p>
          <Link to="/profile" className="text-accent mt-2 inline-block text-sm">
            Как это посчитано ›
          </Link>
        </Card>
      )}
      <Card>
        <p className="text-muted">Скоро. Здесь будут приёмы пищи и сводка дня.</p>
      </Card>
    </section>
  );
}
