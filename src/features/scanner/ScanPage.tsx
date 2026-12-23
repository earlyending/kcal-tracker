import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageUp } from 'lucide-react';
import { useNavigate } from 'react-router';
import { normalizeBarcode } from '../../lib/foods/barcode';
import { Button } from '../../ui/button';
import { cn } from '../../ui/cn';
import { FieldError, FieldLabel, TextInput } from '../../ui/controls';
import { FileButton } from '../../ui/FileButton';
import { EmptyPanel, Panel } from '../../ui/Panel';
import { InnerTitle } from '../../ui/ScreenTitle';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { ReadConfirmer, getDetector, imageFileToCanvas, pickBarcode } from './detector';

/** ≈7 reads per second: fast enough, does not heat the phone (docs/ARCHITECTURE.md, iOS PWA). */
const SCAN_INTERVAL_MS = 150;

type CameraState =
  | { status: 'starting' }
  | { status: 'running' }
  | { status: 'found'; code: string }
  | { status: 'error'; message: string };

const READER_FAILED_MESSAGE =
  'Не удалось запустить распознавание штрихкодов. Проверьте интернет (при первом запуске сканер загружается) и откройте экран заново, или введите цифры.';

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException || error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Нет доступа к камере. Разрешите его: Настройки → Приложения → Safari → Камера → «Разрешить» (или «Спрашивать»), затем откройте экран заново. Можно также снять фото или ввести цифры.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Камера не найдена.';
  if (name === 'NotReadableError') return 'Камера занята другим приложением.';
  return 'Камера недоступна. Снимите штрихкод фото или введите цифры.';
}

export function ScanPage() {
  const navigate = useNavigate();
  const { date, meal } = useDiaryParams();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<CameraState>({ status: 'starting' });
  const [photoStatus, setPhotoStatus] = useState<string>();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string>();

  const open = useCallback(
    (code: string) => void navigate(`/barcode/${code}${diaryQuery(date, meal)}`, { replace: true }),
    [navigate, date, meal],
  );

  // Camera: start, read frames, always stop the tracks when leaving the screen
  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;
    const stop = () => {
      stopped = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera({ status: 'error', message: cameraErrorMessage(undefined) });
        return;
      }
      // Load the reader while the camera starts; keep the stream in `stream` at once,
      // so the camera is turned off even if something later fails.
      const detectorLoading = getDetector();
      detectorLoading.catch(() => undefined); // handled below
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
      } catch (e) {
        stop();
        setCamera({ status: 'error', message: cameraErrorMessage(e) });
        return;
      }
      try {
        const video = videoRef.current;
        if (stopped || !video) {
          stop();
          return;
        }
        video.srcObject = stream;
        await video.play();
        const detector = await detectorLoading;
        if (stopped) return;
        setCamera({ status: 'running' });
        const confirmer = new ReadConfirmer();
        let busy = false;
        timer = setInterval(() => {
          if (busy || stopped || video.readyState < 2) return;
          busy = true;
          detector
            .detect(video)
            .then((results) => {
              const code = confirmer.push(pickBarcode(results));
              if (code && !stopped) {
                stop();
                navigator.vibrate?.(80);
                setCamera({ status: 'found', code });
                setTimeout(() => open(code), 250); // let the green frame show
              }
            })
            .catch(() => undefined) // a bad frame is not an error
            .finally(() => {
              busy = false;
            });
        }, SCAN_INTERVAL_MS);
      } catch {
        stop();
        setCamera({ status: 'error', message: READER_FAILED_MESSAGE });
      }
    }

    void start();
    return stop;
  }, [open]);

  async function readPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoStatus('Ищу штрихкод на фото…');
    try {
      const [detector, canvas] = await Promise.all([getDetector(), imageFileToCanvas(file)]);
      const code = pickBarcode(await detector.detect(canvas));
      if (code) open(code);
      else setPhotoStatus('На фото не нашёлся штрихкод. Снимите ближе, ровно и без бликов.');
    } catch {
      setPhotoStatus('Не удалось прочитать фото. Попробуйте другое или введите цифры.');
    }
  }

  function submit() {
    const code = normalizeBarcode(digits);
    if (!code) {
      setError('Проверьте цифры: штрихкод из 8 или 13 цифр, последняя — контрольная');
      return;
    }
    open(code);
  }

  const frameColor =
    camera.status === 'found'
      ? 'border-ok'
      : camera.status === 'running'
        ? 'border-white/80'
        : 'border-white/30';

  return (
    <section>
      <InnerTitle title="Сканер штрихкода" />
      <div className="space-y-2.5">
        {camera.status === 'error' ? (
          <div role="alert">
            <EmptyPanel>{camera.message}</EmptyPanel>
          </div>
        ) : (
          // square: the digits and the photo stay on the same screen
          <div className="border-border relative aspect-square overflow-hidden rounded-xl border bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
              aria-label="Камера"
            />
            <div
              className={cn(
                'pointer-events-none absolute inset-x-8 top-1/2 h-32 -translate-y-1/2 rounded-xl border-2 transition-colors',
                frameColor,
              )}
            />
            <p className="absolute inset-x-0 bottom-3 text-center">
              <span className="bg-bg/75 inline-block rounded-full px-3.5 py-1.5 text-sm">
                {camera.status === 'starting' && 'Включаю камеру…'}
                {camera.status === 'running' && 'Наведите на штрихкод'}
                {camera.status === 'found' && `Найдено: ${camera.code}`}
              </span>
            </p>
          </div>
        )}

        <Panel label="Цифры штрихкода">
          <form
            className="p-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <FieldLabel htmlFor="barcode-digits">Ввести цифры под штрихкодом</FieldLabel>
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <TextInput
                  id="barcode-digits"
                  inputMode="numeric"
                  value={digits}
                  onChange={(v) => {
                    setDigits(v);
                    setError(undefined);
                  }}
                  placeholder="4600000000000"
                  invalid={Boolean(error)}
                />
              </div>
              <Button type="submit">Найти</Button>
            </div>
            <FieldError>{error}</FieldError>
          </form>
        </Panel>

        <FileButton icon={ImageUp} accept="image/*" onPick={(file) => void readPhoto(file)}>
          Из фото (снять или выбрать)
        </FileButton>
        {photoStatus && (
          <p className="text-muted px-0.5 text-sm text-pretty" role="status">
            {photoStatus}
          </p>
        )}
      </div>
    </section>
  );
}
