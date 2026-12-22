// Today's prices of coins and currencies from public services (docs/FINANCE_MATH.md §6).
// The requests are always the same: no service learns which coins are held, let alone how many.
import { z } from 'zod';
import { rateId } from '../db/financeRepo';
import type { TrackerDB } from '../db/db';
import { USD_STABLE } from './convert';
import type { FinRate } from './types';

/**
 * Ticker → CoinGecko id. Ids, not tickers: other coins use the same ticker (the ticker «TON» gives
 * a foreign token there). TON was renamed to Gram: both names are the same coin.
 */
export const COIN_IDS: Readonly<Record<string, string>> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  TON: 'the-open-network',
  GRAM: 'the-open-network',
  SOL: 'solana',
  BNB: 'binancecoin',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  TRX: 'tron',
  DOT: 'polkadot',
  POL: 'polygon-ecosystem-token',
  MATIC: 'polygon-ecosystem-token',
  LTC: 'litecoin',
  BCH: 'bitcoin-cash',
  AVAX: 'avalanche-2',
  LINK: 'chainlink',
  SHIB: 'shiba-inu',
  PEPE: 'pepe',
  XMR: 'monero',
  XLM: 'stellar',
  NOT: 'notcoin',
  ATOM: 'cosmos',
  NEAR: 'near',
  APT: 'aptos',
  SUI: 'sui',
  ARB: 'arbitrum',
  OP: 'optimism',
  UNI: 'uniswap',
  AAVE: 'aave',
  HYPE: 'hyperliquid',
  XAUT: 'tether-gold',
  PAXG: 'pax-gold',
};

/** Pairs asked from Binance when CoinGecko is silent. TON is not there: its pair is stopped. */
const BINANCE_COINS = [
  'BTC',
  'ETH',
  'SOL',
  'BNB',
  'XRP',
  'ADA',
  'DOGE',
  'TRX',
  'LTC',
  'AVAX',
  'LINK',
];

export const COINGECKO_URL = `https://api.coingecko.com/api/v3/simple/price?ids=${[
  ...new Set(Object.values(COIN_IDS)),
].join(',')}&vs_currencies=usd&include_last_updated_at=true&precision=full`;
export const BINANCE_URL = `https://data-api.binance.vision/api/v3/ticker/24hr?type=MINI&symbols=${encodeURIComponent(
  JSON.stringify(BINANCE_COINS.map((c) => `${c}USDT`)),
)}`;
export const CBR_URL = 'https://www.cbr-xml-daily.ru/daily_json.js';

const TIMEOUT_MS = 12_000;
/** A price older than this is not today's price (a stopped pair keeps its last one for ever) */
const MAX_AGE_MS = 24 * 3600_000;

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;
const defaultFetch: FetchFn = (url, init) => fetch(url, init);
export type Prices = Map<string, number>;

async function getJson(url: string, fetchFn: FetchFn): Promise<unknown> {
  const response = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const geckoSchema = z.record(
  z.string(),
  z.object({ usd: z.number().positive(), last_updated_at: z.number() }).partial(),
);

export function readCoinGecko(json: unknown, now: number): Prices {
  const data = geckoSchema.parse(json);
  const out: Prices = new Map();
  for (const [ticker, id] of Object.entries(COIN_IDS)) {
    const row = data[id];
    if (!row?.usd) continue;
    if (row.last_updated_at && now - row.last_updated_at * 1000 > MAX_AGE_MS) continue;
    out.set(ticker, row.usd);
  }
  return out;
}

const binanceSchema = z.array(
  z.object({ symbol: z.string(), lastPrice: z.coerce.number(), closeTime: z.number() }),
);

export function readBinance(json: unknown, now: number): Prices {
  const out: Prices = new Map();
  for (const row of binanceSchema.parse(json)) {
    if (!(row.lastPrice > 0) || now - row.closeTime > MAX_AGE_MS) continue;
    out.set(row.symbol.replace(/USDT$/, ''), row.lastPrice);
  }
  return out;
}

const cbrSchema = z.object({
  Valute: z.record(
    z.string(),
    z.object({ Nominal: z.number().positive(), Value: z.number().positive() }),
  ),
});

/** The Bank of Russia writes roubles per `Nominal` units (10 baht): turned into dollars per unit. */
export function readCbr(json: unknown): Prices {
  const { Valute } = cbrSchema.parse(json);
  const usd = Valute['USD'];
  if (!usd) throw new Error('no USD');
  const rubPerUsd = usd.Value / usd.Nominal;
  const out: Prices = new Map([['RUB', 1 / rubPerUsd]]);
  for (const [code, v] of Object.entries(Valute)) {
    if (code !== 'USD') out.set(code, v.Value / v.Nominal / rubPerUsd);
  }
  return out;
}

export const PRICES_KEY = 'moneyPrices';
export type PricesState = {
  /** When prices were last received (at least some of them) */
  at?: number;
  /** When they were last asked for */
  triedAt: number;
  /** Services that did not answer */
  failed: string[];
  /** Assets whose new price looks like another coin: the package's price is kept */
  suspicious: string[];
};

/** More than this many times away from the package's recent price: probably another coin */
const SUSPICIOUS_RATIO = 5;
const RECENT_DAYS_MS = 60 * 24 * 3600_000;

async function load(
  db: TrackerDB,
  today: string,
  now: number,
  fetchFn: FetchFn,
): Promise<PricesState> {
  const failed: string[] = [];
  const attempt = async (name: string, read: () => Promise<Prices>): Promise<Prices> => {
    try {
      return await read();
    } catch {
      failed.push(name);
      return new Map();
    }
  };
  const [coins, currencies] = await Promise.all([
    attempt('CoinGecko', async () =>
      readCoinGecko(await getJson(COINGECKO_URL, fetchFn), now),
    ).then(async (gecko) =>
      gecko.size > 0
        ? gecko
        : attempt('Binance', async () => readBinance(await getJson(BINANCE_URL, fetchFn), now)),
    ),
    attempt('ЦБ РФ', async () => readCbr(await getJson(CBR_URL, fetchFn))),
  ]);
  const prices = new Map([...currencies, ...coins]);

  return db.transaction('rw', db.finRates, db.finBalances, db.finTx, db.settings, async () => {
    // only what this phone uses is stored: one row per asset and day
    const used = new Set<unknown>(['RUB']);
    await db.finBalances.each((b) => used.add(b.asset));
    await db.finTx.each((t) => used.add(t.currency));
    const suspicious: string[] = [];
    const rows: FinRate[] = [];
    for (const asset of used as Set<string>) {
      const usd = prices.get(asset);
      if (usd === undefined || USD_STABLE.has(asset)) continue;
      const known = (
        await db.finRates.where('[currency+date]').between([asset, ''], [asset, '\uffff']).toArray()
      )
        .filter((r) => r.source === 'package')
        .at(-1);
      const recent = known && now - Date.parse(known.date) < RECENT_DAYS_MS;
      if (recent && Math.max(usd / known.usd, known.usd / usd) > SUSPICIOUS_RATIO) {
        suspicious.push(asset);
        continue;
      }
      const rate = { currency: asset, date: today, usd, source: 'online' as const };
      rows.push({ ...rate, id: rateId(rate) });
    }
    await db.finRates.bulkPut(rows);
    const before = (await db.settings.get(PRICES_KEY))?.value as PricesState | undefined;
    const at = prices.size > 0 ? now : before?.at;
    const state: PricesState = { ...(at ? { at } : {}), triedAt: now, failed, suspicious };
    await db.settings.put({ key: PRICES_KEY, value: state });
    return state;
  });
}

let running: Promise<PricesState> | undefined;

/** Asks for today's prices and stores them. Never throws because of the network. */
export function updatePrices(
  db: TrackerDB,
  today: string,
  { now = Date.now(), fetchFn = defaultFetch }: { now?: number; fetchFn?: FetchFn } = {},
): Promise<PricesState> {
  running ??= load(db, today, now, fetchFn).finally(() => {
    running = undefined;
  });
  return running;
}
