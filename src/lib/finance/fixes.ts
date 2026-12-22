// The owner's corrections of categories and types (docs/FINANCE_MATH.md §10). They are kept apart
// from the operations and applied when reading: a new package cannot undo them.
import type { TrackerDB } from '../db/db';
import { recipientKey } from './recurring';
import { FIN_KINDS, type FinKind, type FinTx } from './types';

export type Fix = { category?: string; kind?: FinKind };
export type Fixes = {
  /** «out|пятерочка» → for every operation of the recipient */
  recipients: Record<string, Fix>;
  /** One operation: account, day, amount, currency, recipient */
  operations: Record<string, Fix>;
};

export const FIXES_KEY = 'moneyFixes';
export const NO_FIXES: Fixes = { recipients: {}, operations: {} };

/** Purchases and refunds of a shop belong together; its cashback (income) is something else. */
const side = (kind: FinKind) =>
  kind === 'expense' || kind === 'fee' || kind === 'refund' ? 'out' : kind;

export const recipientFixKey = (t: Pick<FinTx, 'kind' | 'counterparty'>) =>
  t.counterparty ? `${side(t.kind)}|${recipientKey(t.counterparty)}` : undefined;

export const operationFixKey = (t: FinTx) =>
  [t.account, t.date, t.amount, t.currency, recipientKey(t.counterparty ?? '')].join('|');

/** Reads the stored value; anything broken is left out. */
export function readFixes(value: unknown): Fixes {
  const part = (v: unknown): Record<string, Fix> => {
    const out: Record<string, Fix> = {};
    if (typeof v !== 'object' || v === null) return out;
    for (const [key, raw] of Object.entries(v)) {
      if (typeof raw !== 'object' || raw === null) continue;
      const { category, kind } = raw as Record<string, unknown>;
      const fix: Fix = {};
      if (typeof category === 'string' && category) fix.category = category;
      if (FIN_KINDS.includes(kind as FinKind)) fix.kind = kind as FinKind;
      if (fix.category || fix.kind) out[key] = fix;
    }
    return out;
  };
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  return { recipients: part(v['recipients']), operations: part(v['operations']) };
}

/** Operations as the owner sees them. A fix of one operation is stronger than the recipient's. */
export function applyFixes(txs: FinTx[], fixes: Fixes): FinTx[] {
  const { recipients, operations } = fixes;
  if (Object.keys(recipients).length + Object.keys(operations).length === 0) return txs;
  return txs.map((t) => {
    const key = recipientFixKey(t);
    const own = operations[operationFixKey(t)];
    const fix = own ?? (key ? recipients[key] : undefined);
    // the original goes along: keys are always made from what the package says
    return fix ? { ...t, ...fix, original: t } : t;
  });
}

const without = (all: Record<string, Fix>, key: string): Record<string, Fix> =>
  Object.fromEntries(Object.entries(all).filter(([k]) => k !== key));

export type FixScope = 'operation' | 'recipient';

/** Saves a correction; `undefined` returns to what the package says. Returns the former state. */
export async function saveFix(
  db: TrackerDB,
  t: FinTx,
  scope: FixScope,
  fix: Fix | undefined,
): Promise<Fixes> {
  const source = t.original ?? t;
  return db.transaction('rw', db.settings, async () => {
    const before = readFixes((await db.settings.get(FIXES_KEY))?.value);
    const recipient = recipientFixKey(source);
    const operation = operationFixKey(source);
    const next: Fixes = {
      recipients: { ...before.recipients },
      operations: without(before.operations, operation),
    };
    if (scope === 'recipient' && recipient) {
      next.recipients = without(before.recipients, recipient);
      if (fix) next.recipients[recipient] = fix;
    } else if (fix) {
      next.operations[operation] = fix;
    } else if (recipient && before.recipients[recipient]) {
      // this one stays as in the package although the rest of the recipient is corrected
      next.operations[operation] = {
        kind: source.kind,
        ...(source.category ? { category: source.category } : {}),
      };
    }
    await db.settings.put({ key: FIXES_KEY, value: next });
    return before;
  });
}

export async function restoreFixes(db: TrackerDB, fixes: Fixes): Promise<void> {
  await db.settings.put({ key: FIXES_KEY, value: fixes });
}
