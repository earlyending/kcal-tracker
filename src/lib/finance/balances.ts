// What the accounts hold now, according to the packages (docs/FINANCE_MATH.md §5).
import type { FinBalance } from './types';

/**
 * Last known balances per account. A package lists every asset of an account, so an asset that is
 * missing in the newest list was sold: older lists of the same account are not mixed in.
 * Newest list = the import whose balances of the account have the latest date
 * (`importedAt` settles a tie).
 */
export function currentBalances(
  balances: readonly FinBalance[],
  importedAt: ReadonlyMap<string, number> = new Map(),
): Map<string, FinBalance[]> {
  const byAccount = new Map<string, Map<string, FinBalance[]>>();
  for (const b of balances) {
    const lists = byAccount.get(b.account) ?? new Map<string, FinBalance[]>();
    lists.set(b.importId, [...(lists.get(b.importId) ?? []), b]);
    byAccount.set(b.account, lists);
  }
  const lastDate = (list: FinBalance[]) =>
    list.reduce((max, b) => (b.date > max ? b.date : max), '');
  const out = new Map<string, FinBalance[]>();
  for (const [account, lists] of byAccount) {
    const [newest] = [...lists].sort(
      ([idA, a], [idB, b]) =>
        lastDate(b).localeCompare(lastDate(a)) ||
        (importedAt.get(idB) ?? 0) - (importedAt.get(idA) ?? 0),
    );
    if (!newest) continue;
    // one list may hold several dates of an asset: the latest one counts
    const byAsset = new Map<string, FinBalance>();
    for (const b of newest[1]) {
      const other = byAsset.get(b.asset);
      if (!other || b.date > other.date) byAsset.set(b.asset, b);
    }
    out.set(
      account,
      [...byAsset.values()]
        .filter((b) => b.amount !== 0)
        .sort((a, b) => a.asset.localeCompare(b.asset)),
    );
  }
  return out;
}
