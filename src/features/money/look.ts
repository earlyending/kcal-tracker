import {
  ArrowLeftRight,
  Banknote,
  Bike,
  Bitcoin,
  Bus,
  CarTaxiFront,
  CircleQuestionMark,
  Coins,
  CreditCard,
  DollarSign,
  Dumbbell,
  Euro,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  Lamp,
  Landmark,
  Laptop,
  PawPrint,
  Percent,
  PiggyBank,
  Plane,
  Repeat,
  RussianRuble,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Snowflake,
  Sparkles,
  Tag,
  Ticket,
  UsersRound,
  Utensils,
  Wallet,
  Wifi,
} from 'lucide-react';
import { assetGroup, type AssetGroup } from '../../lib/finance/capital';
import { NO_CATEGORY, categoryOf } from '../../lib/finance/summary';
import type { FinAccount, FinTx } from '../../lib/finance/types';
import type { Icon } from '../../ui/icon';
import type { Tint } from '../../ui/tint';
import { Ether, Tether } from './glyphs';

/** How a thing looks on every money screen: one icon and one colour. */
export type Look = { icon: Icon; tint: Tint };

/** Eight colours of the design; a second category of the same kind is a lighter shade of it. */
const CATEGORIES: Record<string, Look> = {
  Жильё: { icon: House, tint: 'cat-home' },
  'Дом и быт': { icon: Lamp, tint: 'cat-home-2' },
  Продукты: { icon: ShoppingBasket, tint: 'cat-food' },
  'Кафе и рестораны': { icon: Utensils, tint: 'cat-cafe' },
  'Доставка еды': { icon: Bike, tint: 'cat-cafe-2' },
  Транспорт: { icon: Bus, tint: 'cat-transport' },
  Такси: { icon: CarTaxiFront, tint: 'cat-transport-2' },
  Путешествия: { icon: Plane, tint: 'cat-transport-2' },
  'Здоровье и оптика': { icon: HeartPulse, tint: 'cat-health' },
  Здоровье: { icon: HeartPulse, tint: 'cat-health' },
  Спорт: { icon: Dumbbell, tint: 'cat-health-2' },
  Красота: { icon: Sparkles, tint: 'cat-health-2' },
  Одежда: { icon: Shirt, tint: 'cat-clothes' },
  'Техника и электроника': { icon: Laptop, tint: 'cat-clothes-2' },
  Подарки: { icon: Gift, tint: 'cat-gifts' },
  Развлечения: { icon: Ticket, tint: 'cat-gifts-2' },
  Питомцы: { icon: PawPrint, tint: 'cat-gifts-2' },
  Подписки: { icon: Repeat, tint: 'cat-subs' },
  'Связь и подписки': { icon: Wifi, tint: 'cat-subs' },
  'Связь и интернет': { icon: Wifi, tint: 'cat-subs-2' },
  Образование: { icon: GraduationCap, tint: 'cat-subs-2' },
  'Переводы людям': { icon: UsersRound, tint: 'cat-rest-2' },
  Наличные: { icon: Banknote, tint: 'cat-rest-2' },
  'Налоги и госплатежи': { icon: Landmark, tint: 'cat-rest-2' },
  Комиссии: { icon: Percent, tint: 'cat-rest-2' },
  'Прочие покупки': { icon: ShoppingBag, tint: 'cat-rest-2' },
  [NO_CATEGORY]: { icon: CircleQuestionMark, tint: 'cat-rest-2' },
};

/** A category with a name of the owner's own is a grey label. */
export const categoryLook = (name: string): Look =>
  CATEGORIES[name] ?? { icon: Tag, tint: 'cat-rest-2' };

export function incomeLook(category: string): Look {
  const icon = /зарплат|работ/i.test(category)
    ? Banknote
    : /процент|кэшб/i.test(category)
      ? Percent
      : /крипт/i.test(category)
        ? Bitcoin
        : HandCoins;
  return { icon, tint: 'ok' };
}

export function txLook(t: FinTx): Look {
  if (t.kind === 'income') return incomeLook(categoryOf(t));
  if (t.kind === 'transfer' || t.kind === 'exchange') {
    return { icon: ArrowLeftRight, tint: 'muted' };
  }
  if (t.kind === 'ignore') return { icon: CircleQuestionMark, tint: 'muted' };
  return categoryLook(categoryOf(t));
}

/** Names for a narrow cell and for one low line. */
const SHORT: Record<string, string> = {
  'Кафе и рестораны': 'Кафе',
  'Доставка еды': 'Доставка',
  'Связь и интернет': 'Связь',
  'Связь и подписки': 'Связь',
  'Здоровье и оптика': 'Здоровье',
  'Дом и быт': 'Дом',
  'Техника и электроника': 'Техника',
  'Переводы людям': 'Переводы',
  'Налоги и госплатежи': 'Налоги',
  'Прочие покупки': 'Прочее',
};
export const shortCategory = (name: string) => SHORT[name] ?? name;

/** The three groups of the capital, in the order of its row. */
export const GROUPS: Record<AssetGroup, Look & { name: string }> = {
  fiat: { name: 'Деньги', icon: RussianRuble, tint: 'asset-rub' },
  stable: { name: 'Стейблкоины', icon: Tether, tint: 'asset-usdt' },
  crypto: { name: 'Крипта', icon: Bitcoin, tint: 'asset-btc' },
};
export const GROUP_ORDER: readonly AssetGroup[] = ['fiat', 'stable', 'crypto'];

const ASSETS: Record<string, Look & { name: string }> = {
  RUB: { name: 'Рубли', icon: RussianRuble, tint: 'asset-rub' },
  USD: { name: 'Доллары', icon: DollarSign, tint: 'asset-usd' },
  EUR: { name: 'Евро', icon: Euro, tint: 'asset-usd' },
  THB: { name: 'Баты', icon: Banknote, tint: 'asset-usd' },
  USDT: { name: 'USDT', icon: Tether, tint: 'asset-usdt' },
  BTC: { name: 'Биткоин', icon: Bitcoin, tint: 'asset-btc' },
  ETH: { name: 'Эфир', icon: Ether, tint: 'asset-eth' },
};
const OTHER_ASSETS: Record<AssetGroup, Look> = {
  fiat: { icon: Banknote, tint: 'asset-usd' },
  stable: { icon: DollarSign, tint: 'asset-usdt' },
  crypto: { icon: Coins, tint: 'cat-rest-2' },
};
export const assetLook = (asset: string): Look & { name: string } =>
  ASSETS[asset] ?? { name: asset, ...OTHER_ASSETS[assetGroup(asset)] };

const ACCOUNTS: Record<FinAccount['kind'], Icon> = {
  bank: Landmark,
  card: CreditCard,
  credit: CreditCard,
  savings: PiggyBank,
  wallet: Smartphone,
  exchange: ArrowLeftRight,
  cash: Banknote,
  debt: HandCoins,
  other: Wallet,
};
export const accountLook = (a: Pick<FinAccount, 'kind' | 'name' | 'currency'>): Look => ({
  icon: a.kind === 'wallet' && /холодн|cold/i.test(a.name) ? Snowflake : ACCOUNTS[a.kind],
  tint: assetLook(a.currency).tint,
});
