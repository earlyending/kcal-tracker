import { describe, expect, it } from 'vitest';
import { parseActivityText, shortcutRunUrl } from './activityText';

const TODAY = '2026-12-18';

describe('parseActivityText', () => {
  it('reads one line per day (ISO date, Russian decimal comma), sorted by date', () => {
    const r = parseActivityText('2026-12-18;640,52\n2026-12-17;412,4', TODAY);
    expect(r).toEqual({
      kind: 'ok',
      skipped: 0,
      days: [
        { date: '2026-12-17', activeKcal: 412 },
        { date: '2026-12-18', activeKcal: 641 },
      ],
    });
  });

  it('accepts dots, thousands separators (incl. non-breaking space) and units', () => {
    const r = parseActivityText(
      '2026-12-16;1 234,5 ккал\n2026-12-15;1,234.5 kcal\n2026-12-14;980.2\n2026-12-13; 1\u00a0050',
      TODAY,
    );
    expect(r.kind === 'ok' && r.days.map((d) => d.activeKcal)).toEqual([1050, 980, 1235, 1235]);
  });

  it('accepts DD.MM.YYYY dates and Windows line breaks', () => {
    const r = parseActivityText('18.12.2026;500\r\n7.12.2026;1', TODAY);
    // 7 Dec is older than the 7-day window → skipped
    expect(r).toEqual({ kind: 'ok', skipped: 1, days: [{ date: '2026-12-18', activeKcal: 500 }] });
  });

  it('converts kJ to kcal (÷ 4.184)', () => {
    const r = parseActivityText('2026-12-18;2092 кДж', TODAY);
    expect(r.kind === 'ok' && r.days[0]?.activeKcal).toBe(500);
  });

  it('sums several lines of one day (shortcut without «group by day»)', () => {
    const r = parseActivityText('2026-12-18;100\n2026-12-18;250,5\n2026-12-18;49,5', TODAY);
    expect(r.kind === 'ok' && r.days).toEqual([{ date: '2026-12-18', activeKcal: 400 }]);
  });

  it('keeps 0 kcal days (a rest day is data, not «no data»)', () => {
    const r = parseActivityText('2026-12-18;0', TODAY);
    expect(r.kind === 'ok' && r.days).toEqual([{ date: '2026-12-18', activeKcal: 0 }]);
  });

  it('ignores the partial day 7 days ago, future days, junk and impossible dates', () => {
    const r = parseActivityText(
      [
        '2026-12-11;300', // partial first day of «last 7 days»
        '2026-12-12;310', // oldest full day: kept
        '2026-12-19;999', // tomorrow
        '2026-02-30;100', // no such date
        'Активная энергия',
        '2026-12-17;abc',
        '2026-12-16;-5',
      ].join('\n'),
      TODAY,
    );
    expect(r).toEqual({ kind: 'ok', skipped: 6, days: [{ date: '2026-12-12', activeKcal: 310 }] });
  });

  it('drops a day above 10 000 kcal as a reading error', () => {
    const r = parseActivityText('2026-12-18;25000\n2026-12-17;600', TODAY);
    expect(r).toEqual({ kind: 'ok', skipped: 1, days: [{ date: '2026-12-17', activeKcal: 600 }] });
  });

  it('explains an empty clipboard', () => {
    const r = parseActivityText('  \n ', TODAY);
    expect(r.kind).toBe('error');
    expect(r.kind === 'error' && r.message).toMatch(/пуст/);
  });

  it('explains text without activity lines', () => {
    const r = parseActivityText('18 дек. 2026 г.;640', TODAY);
    expect(r.kind === 'error' && r.message).toMatch(/2026-12-18;640/);
  });

  it('works across a month and year boundary', () => {
    const r = parseActivityText('2026-12-31;100\n2027-01-01;200', '2027-01-02');
    expect(r.kind === 'ok' && r.days.map((d) => d.date)).toEqual(['2026-12-31', '2027-01-01']);
  });
});

describe('shortcutRunUrl', () => {
  it('builds an encoded shortcuts:// link', () => {
    expect(shortcutRunUrl()).toBe('shortcuts://run-shortcut?name=Tracker%20Activity');
    expect(shortcutRunUrl('Моя команда')).toBe(
      'shortcuts://run-shortcut?name=%D0%9C%D0%BE%D1%8F%20%D0%BA%D0%BE%D0%BC%D0%B0%D0%BD%D0%B4%D0%B0',
    );
  });
});
