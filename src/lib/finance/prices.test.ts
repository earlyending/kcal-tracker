import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrackerDB } from '../db/db';
import {
  BINANCE_URL,
  CBR_URL,
  COINGECKO_URL,
  COIN_IDS,
  readBinance,
  readCbr,
  readCoinGecko,
  updatePrices,
} from './prices';

const NOW = Date.UTC(2026, 11, 23, 12);
const sec = NOW / 1000;
const gecko = {
  bitcoin: { usd: 48000, last_updated_at: sec },
  'the-open-network': { usd: 0.75, last_updated_at: sec },
  solana: { usd: 60, last_updated_at: sec - 3 * 86400 },
};
const binance = [
  { symbol: 'BTCUSDT', lastPrice: '47900.10', closeTime: NOW },
  { symbol: 'TONUSDT', lastPrice: '1.6', closeTime: NOW - 7 * 86400_000 },
];
const cbr = {
  Valute: {
    USD: { Nominal: 1, Value: 80 },
    THB: { Nominal: 10, Value: 24 },
    EUR: { Nominal: 1, Value: 88 },
  },
};

describe('reading the answers', () => {
  it('CoinGecko: by coin id, both names of TON, stale prices are dropped', () => {
    const p = readCoinGecko(gecko, NOW);
    expect([p.get('BTC'), p.get('TON'), p.get('GRAM'), p.get('SOL')]).toEqual([
      48000,
      0.75,
      0.75,
      undefined,
    ]);
    expect(COINGECKO_URL).toContain('the-open-network');
    expect(COIN_IDS['TON']).toBe('the-open-network');
  });
  it('Binance: a stopped pair keeps an old price and is dropped', () => {
    expect([...readBinance(binance, NOW)]).toEqual([['BTC', 47900.1]]);
    expect(BINANCE_URL).not.toContain('TONUSDT');
  });
  it('Bank of Russia: per nominal, in dollars', () => {
    const p = readCbr(cbr);
    expect(p.get('RUB')).toBe(1 / 80);
    expect(p.get('THB')).toBeCloseTo(0.03, 10);
    expect(p.get('EUR')).toBeCloseTo(1.1, 10);
    expect(p.has('USD')).toBe(false);
  });
});

describe('updatePrices', () => {
  let db: TrackerDB;
  let n = 0;
  beforeEach(async () => {
    db = new TrackerDB(`prices-${n++}`);
    await db.finBalances.bulkAdd(
      ['BTC', 'TON', 'USDT', 'THB', 'XYZ'].map((asset) => ({
        id: asset,
        account: 'w',
        asset,
        amount: 1,
        date: '2026-12-01',
        importId: 'i',
      })),
    );
  });
  afterEach(async () => {
    db.close();
    await Dexie.delete(db.name);
  });
  const answers =
    (map: Record<string, unknown>) =>
    (url: string): Promise<Response> =>
      url in map
        ? Promise.resolve(new Response(JSON.stringify(map[url])))
        : Promise.reject(new TypeError('offline'));
  const saved = async () =>
    Object.fromEntries((await db.finRates.toArray()).map((r) => [r.id, r.usd]));

  it('stores only what is used, once a day', async () => {
    const fetchFn = answers({ [COINGECKO_URL]: gecko, [CBR_URL]: cbr });
    const state = await updatePrices(db, '2026-12-23', { now: NOW, fetchFn });
    expect(state).toEqual({ at: NOW, triedAt: NOW, failed: [], suspicious: [] });
    expect(Object.keys(await saved()).sort()).toEqual([
      'BTC|2026-12-23|online',
      'RUB|2026-12-23|online',
      'THB|2026-12-23|online',
      'TON|2026-12-23|online',
    ]);
    await updatePrices(db, '2026-12-23', { now: NOW + 1, fetchFn });
    expect(await db.finRates.count()).toBe(4);
  });

  it('falls back to Binance, says who was silent; offline keeps the old state', async () => {
    const state = await updatePrices(db, '2026-12-23', {
      now: NOW,
      fetchFn: answers({ [BINANCE_URL]: binance }),
    });
    expect(state).toMatchObject({ at: NOW, failed: ['CoinGecko', 'ЦБ РФ'] });
    expect(await saved()).toEqual({ 'BTC|2026-12-23|online': 47900.1 });
    const later = await updatePrices(db, '2026-12-24', { now: NOW + 5, fetchFn: answers({}) });
    expect(later).toMatchObject({ at: NOW, triedAt: NOW + 5 });
    expect(await db.finRates.count()).toBe(1);
  });

  it('a price of another coin under the same name is not taken', async () => {
    await db.finRates.add({
      id: 'TON|2026-12-20',
      currency: 'TON',
      date: '2026-12-20',
      usd: 5,
      source: 'package',
    });
    const state = await updatePrices(db, '2026-12-23', {
      now: NOW,
      fetchFn: answers({ [COINGECKO_URL]: gecko, [CBR_URL]: cbr }),
    });
    expect(state.suspicious).toEqual(['TON']);
    expect(await saved()).not.toHaveProperty('TON|2026-12-23|online');
  });
});
