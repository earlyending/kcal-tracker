// Text the owner copies into the Claude chat (or the project's instructions) so that Claude
// answers «файл для трекера» with a package the app understands. Keep in sync with
// docs/FINANCE_MATH.md §1 and src/lib/finance/pkg.ts.

export const EXPENSE_CATEGORIES = [
  'Продукты',
  'Кафе и рестораны',
  'Доставка еды',
  'Транспорт',
  'Такси',
  'Жильё',
  'Связь и интернет',
  'Подписки',
  'Здоровье',
  'Спорт',
  'Красота',
  'Одежда и обувь',
  'Дом и техника',
  'Развлечения',
  'Путешествия',
  'Подарки',
  'Образование',
  'Переводы людям',
  'Наличные',
  'Налоги и штрафы',
  'Комиссии',
  'Другое',
];

export const INCOME_CATEGORIES = [
  'Зарплата и работа',
  'Крипта: приход',
  'Проценты и кэшбэк',
  'Возврат долга',
  'Подарки',
  'Другое',
];

export const CLAUDE_INSTRUCTION = `Когда я пишу «файл для трекера», сделай JSON-файл tracker-finance.json по всем выпискам и выгрузкам, которые у тебя есть (T-Bank, SCB, Ledger и другие). Если не можешь сделать файл, выдай JSON одним блоком кода. Без комментариев внутри JSON.

Формат:
{
  "app": "tracker-finance",
  "format": 1,
  "createdAt": "2026-12-21T10:00:00Z",
  "accounts": [
    {"id": "tbank-debit", "name": "T-Bank дебетовая", "kind": "card", "currency": "RUB", "institution": "T-Bank"},
    {"id": "ledger-btc", "name": "Ledger Bitcoin", "kind": "wallet", "currency": "BTC", "institution": "Ledger"}
  ],
  "periods": [
    {"account": "tbank-debit", "from": "2026-11-06", "to": "2026-12-12"}
  ],
  "transactions": [
    {"id": "tb-0001", "account": "tbank-debit", "date": "2026-11-07", "time": "14:32", "amount": -1250.5, "currency": "RUB", "kind": "expense", "category": "Продукты", "counterparty": "Пятёрочка", "usd": -15.2, "rub": -1250.5}
  ],
  "balances": [
    {"account": "tbank-debit", "asset": "RUB", "amount": 15300, "date": "2026-12-12"},
    {"account": "ledger-btc", "asset": "BTC", "amount": 0.0421, "date": "2026-12-12", "usd": 1934.1}
  ],
  "rates": [
    {"currency": "RUB", "date": "2026-12-12", "usd": 0.01212},
    {"currency": "THB", "date": "2026-12-12", "usd": 0.0294},
    {"currency": "BTC", "date": "2026-12-12", "usd": 45933}
  ]
}

Правила:
1. accounts — все мои счета, карты, копилки и кошельки. id короткий латиницей и ВСЕГДА одинаковый от раза к разу (tbank-debit, tbank-savings, tbank-credit, scb, ledger-btc, ledger-ton…). kind: bank, card, credit, savings, wallet, exchange, cash, debt (долг мне), other. currency — основная валюта или монета счёта.
2. periods — для каждого счёта период, который полностью покрывают выписки (с какой по какую дату). Внутри этого периода трекер заменит старые операции счёта новыми, поэтому включай ВСЕ операции периода.
3. transactions — каждая операция отдельно. amount со знаком: минус — деньги ушли, плюс — пришли. Сумма в валюте операции (для крипты — в монетах). date — ГГГГ-ММ-ДД по местному времени выписки.
4. kind — что это значит для аналитики:
   expense — трата; income — доход (зарплата, приход крипты от других); transfer — перевод между МОИМИ счетами и кошельками (обе стороны); exchange — обмен одного актива на другой (продажа крипты за рубли или баты, покупка монеты; обе стороны); fee — комиссия, газ сети; refund — возврат денег за покупку; ignore — спам и ошибочные строки.
5. category для трат — одна из: ${EXPENSE_CATEGORIES.join(', ')}. Для доходов — одна из: ${INCOME_CATEGORIES.join(', ')}. Для transfer, exchange и ignore можно не писать.
6. usd и rub — стоимость операции в долларах и рублях на дату операции, с тем же знаком, что amount. Для крипты бери цену из выгрузки Ledger (Countervalue at Operation Date), для батов и рублей — курс ЦБ на дату. Если не знаешь — не пиши поле.
7. balances — остатки на дату последней выписки по каждому счёту и активу (для кошелька с несколькими монетами — строка на каждую монету). Долг мне — счёт kind "debt" с остатком.
8. rates — сколько долларов стоит 1 единица валюты на дату. По курсам ЦБ: RUB — usd = 1 / (рублей за доллар), THB — usd = (рублей за бат) / (рублей за доллар). Монеты — по цене из выгрузки. Чем больше дат, тем точнее пересчёт; хотя бы по одной дате в месяц.
9. Не включай номера карт, счетов и адреса кошельков.`;
