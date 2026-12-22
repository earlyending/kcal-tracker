// Numbers written as text by people, banks and iOS: «1 234,56», «1,234.56», «1.234,56», «−500».

export type NumberText =
  | { ok: true; value: number }
  /** `ambiguous`: «1,250» may be 1250 or 1,25 — guessing would silently change the sum */
  | { ok: false; reason: 'not_a_number' | 'ambiguous' };

const NOT_A_NUMBER: NumberText = { ok: false, reason: 'not_a_number' };

const grouped = (s: string, separator: '.' | ',') =>
  (separator === '.' ? /^\d{1,3}(\.\d{3})+$/ : /^\d{1,3}(,\d{3})+$/).test(s);

/**
 * - both separators: the last one is the decimal one, the other splits thousands;
 * - one separator repeated: thousands;
 * - a single dot: decimal (JSON and programs write it so);
 * - a single comma: decimal, except «1,250» (one to three digits, comma, exactly three digits).
 */
export function readNumberText(text: string): NumberText {
  const s = text.replace(/[\s\u00a0\u202f]/g, '').replace(/[−–]/g, '-');
  const m = /^([-+]?)([\d.,]*\d[\d.,]*)(e[-+]?\d+)?$/i.exec(s);
  if (!m) return NOT_A_NUMBER;
  const [, sign = '', body = '', exponent = ''] = m;
  const dots = body.split('.').length - 1;
  const commas = body.split(',').length - 1;

  let plain = body;
  if (dots > 0 && commas > 0) {
    const decimal = body.lastIndexOf('.') > body.lastIndexOf(',') ? '.' : ',';
    const thousands = decimal === '.' ? ',' : '.';
    const [whole = '', fraction = '', ...rest] = body.split(decimal);
    if (rest.length > 0 || !grouped(whole, thousands) || !/^\d*$/.test(fraction)) {
      return NOT_A_NUMBER;
    }
    plain = `${whole.replaceAll(thousands, '')}.${fraction}`;
  } else if (dots > 1 || commas > 1) {
    const separator = dots > 1 ? '.' : ',';
    if (!grouped(body, separator)) return NOT_A_NUMBER;
    plain = body.replaceAll(separator, '');
  } else if (commas === 1) {
    if (/^[1-9]\d{0,2},\d{3}$/.test(body)) {
      // «1 250,500» had a space between thousands, so its comma is certainly decimal
      if (!/\d[\s\u00a0\u202f]\d/.test(text)) return { ok: false, reason: 'ambiguous' };
    }
    plain = body.replace(',', '.');
  }
  const value = Number(`${sign}${plain}${exponent}`);
  return Number.isFinite(value) ? { ok: true, value } : NOT_A_NUMBER;
}
