import { Component, useState, type ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { backupFile, rememberBackup, shareOrDownload } from '../features/backup/saveCopy';
import { Card, PrimaryButton, SecondaryButton } from '../ui/controls';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Shown instead of a blank page. The copy is saved from the database, so it works without the screens. */
export function ErrorScreen({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const [file, setFile] = useState<File>();
  const [status, setStatus] = useState<string>();

  async function save() {
    try {
      const ready = file ?? (await backupFile());
      const outcome = await shareOrDownload(ready);
      if (outcome === 'needs-tap') {
        setFile(ready);
        setStatus('Файл готов. Нажмите «Сохранить копию» ещё раз.');
        return;
      }
      setFile(undefined);
      if (outcome === 'cancelled') return;
      setStatus('Копия сохранена.');
      await rememberBackup();
    } catch (e) {
      setStatus(
        `Не получилось прочитать данные (${messageOf(e)}). Закройте приложение полностью, откройте снова и повторите.`,
      );
    }
  }

  return (
    <section role="alert" className="mx-auto max-w-lg">
      <Card>
        <div className="mb-3 flex items-center gap-3">
          <TriangleAlert className="text-warning size-6 shrink-0" aria-hidden="true" />
          <h1 className="text-lg font-semibold">Этот экран не открылся</h1>
        </div>
        <p className="text-muted mb-4 text-sm">
          Данные на телефоне остались на месте. Попробуйте перезапустить приложение. Если не
          поможет, сохраните копию и покажите Claude текст ошибки ниже.
        </p>
        <div className="space-y-2">
          <PrimaryButton onClick={() => window.location.reload()}>Перезапустить</PrimaryButton>
          <SecondaryButton onClick={() => void save()}>Сохранить копию</SecondaryButton>
          {onRetry && <SecondaryButton onClick={onRetry}>Попробовать ещё раз</SecondaryButton>}
        </div>
        {status && (
          <p role="status" className="mt-3 text-sm">
            {status}
          </p>
        )}
        <p className="text-muted mt-4 text-xs break-words">Ошибка: {messageOf(error)}</p>
      </Card>
    </section>
  );
}

type Props = {
  children: ReactNode;
  /** Another value (another screen) clears the error */
  resetKey?: string;
};

/** One broken record must not turn the app into a white page without a way to the backup. */
export class ErrorBoundary extends Component<Props, { error: unknown }> {
  override state: { error: unknown } = { error: undefined };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error('неизвестная ошибка') };
  }

  override componentDidUpdate(previous: Props) {
    if (this.state.error !== undefined && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: undefined });
    }
  }

  override render() {
    if (this.state.error === undefined) return this.props.children;
    return (
      <ErrorScreen error={this.state.error} onRetry={() => this.setState({ error: undefined })} />
    );
  }
}
