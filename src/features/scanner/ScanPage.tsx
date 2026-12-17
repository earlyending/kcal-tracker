import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageUp } from 'lucide-react';
import { buttonVariants } from '../../ui/buttonVariants';
import { cn } from '../../ui/cn';
import { useNavigate } from 'react-router';
import { normalizeBarcode } from '../../lib/foods/barcode';
import { Card, FieldError, FieldLabel, PrimaryButton, TextInput } from '../../ui/controls';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';
import { ReadConfirmer, getDetector, imageFileToCanvas, pickBarcode } from './detector';
import { BackButton } from '../../ui/BackButton';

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
    <div>
      <BackButton />

      {camera.status === 'error' ? (
        <Card>
          <p role="alert" className="text-sm">
            {camera.message}
          </p>
        </Card>
      ) : (
        <div className="relative mb-4 aspect-[3/4] overflow-hidden rounded-2xl bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full object-cover"
            aria-label="Камера"
          />
          <div
            className={`pointer-events-none absolute inset-x-8 top-1/2 h-32 -translate-y-1/2 rounded-xl border-4 transition-colors ${frameColor}`}
          />
          <p className="absolute inset-x-0 bottom-3 text-center text-sm text-white drop-shadow">
            {camera.status === 'starting' && 'Включаю камеру…'}
            {camera.status === 'running' && 'Наведите на штрихкод'}
            {camera.status === 'found' && `Найдено: ${camera.code}`}
          </p>
        </div>
      )}

      <Card>
        <label
          className={cn(
            buttonVariants({ variant: 'secondary', size: 'lg', block: true }),
            'cursor-pointer',
          )}
        >
          <ImageUp aria-hidden="true" />
          Из фото (снять или выбрать)
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              void readPhoto(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {photoStatus && (
          <p className="text-muted mt-2 text-sm" role="status">
            {photoStatus}
          </p>
        )}
      </Card>

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <FieldLabel htmlFor="barcode-digits">Ввести цифры под штрихкодом</FieldLabel>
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
          <FieldError>{error}</FieldError>
          <div className="mt-3">
            <PrimaryButton type="submit">Найти</PrimaryButton>
          </div>
        </form>
      </Card>
    </div>
  );
}
