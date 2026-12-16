import { useState } from 'react';
import { useNavigate } from 'react-router';
import { normalizeBarcode } from '../../lib/foods/barcode';
import { Card, FieldError, FieldLabel, PrimaryButton, TextInput } from '../../ui/controls';
import { PageTitle } from '../../ui/Placeholder';
import { diaryQuery, useDiaryParams } from '../diary/diaryParams';

export function ScanPage() {
  const navigate = useNavigate();
  const { date, meal } = useDiaryParams();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string>();

  const open = (code: string) =>
    void navigate(`/barcode/${code}${diaryQuery(date, meal)}`, { replace: true });

  function submit() {
    const code = normalizeBarcode(digits);
    if (!code) {
      setError('Проверьте цифры: штрихкод из 8 или 13 цифр, последняя — контрольная');
      return;
    }
    open(code);
  }

  return (
    <div>
      <button type="button" onClick={() => void navigate(-1)} className="text-accent mb-2 py-2">
        ‹ Назад
      </button>
      <PageTitle>Штрихкод</PageTitle>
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
