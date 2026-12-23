# Usability baseline: the present app (0.12.2), 23.12.2026

Tasks from `tasks.md`, walked with real touch taps in a throwaway browser with invented data (`data.js`), 390x844, clock at 16:40.
Added to the data of `design/tools/app.mjs`, because `data.js` has them: the Apple Watch day (320 kcal) and the 110 000 ₽ monthly limit.

**How it is measured** (the same for the mock-ups)
- Taps: what is needed to reach the answer or finish the step. "Extra" trials are not counted.
- Scroll: the smallest scroll that brings the target fully above the bottom bar; 1 screen = 844 px.
- From the top: px from the top of the page to the answer. Up to about 770 px it is visible without scrolling.
- Words above: words standing above the answer.
- Meets first: the largest and heaviest text of the first view.
- Safe areas are 0 here. With iPhone insets (47 top, 34 bottom) everything stands 31 px lower and the bottom bar takes 34 px more.

Fill a throwaway browser with the same data: `node design/tools/app.mjs` (the dev server must run).

## Tasks

| # | Task | Taps | Scroll, screens | Answer from the top, px | Words above | The eye meets first | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | Kcal left | 0 | 0 | 146 | 5 | 962, 30 px: the answer | Good |
| 2 | Protein, how much missing | 0 | 0 | 294 | 15 | 962 | Half: «98 / 140 г» at 15 px; the missing 42 g is written nowhere, the owner subtracts |
| 3 | Log dinner, button in «Ужин» | 1 | 0.85 | 1452 | — | 962 | Weak: the last-but-one card. Without the watch card 0.58 |
| 3b | Log dinner, tab «Добавить» | 1 | 0 | bottom bar | — | 962 | Good: opens «Ужин · Сегодня» by the clock |
| 3c | …whole way to a saved dish (from 3) | 4 + 4 letters, default 100 g | 0.85 | — | — | — | Weak ending: no message, no undo, thrown to the top; «Ужин» is 0.85 screens below |
| 4 | Water twice, undo one | 3 | 0 | 664 | 63 | 962 | **Corrected in part 2: bad on an iPhone.** With insets the toast button «Отменить» lands under the finger, the second press cancels the first (see defects). Without insets both count |
| 5 | Lunch, weight of the chicken | 0 | 0.51 | 1193 | 126 | 962 | Weak: «160 г» is 12 px grey, first of four numbers in its line. Without the watch card 0.24. One of 7 names is cut |
| 6 | Yesterday and back | 2 | 0 | 48 and 101 | — | title «Сегодня» | OK, but both controls are at the very top; the sideways swipe works and is hinted nowhere |
| 7 | Spent this month, more or less | 0 | 0 | 380 (change 426, average 642) | 21 | 86 400 ₽, 40 px: the answer | OK: right number, clear words, but 11 controls stand above it |
| 8 | May I still spend, how much a day | 1 | 0 | 339 on «Бюджет» | 22 | «Деньги» 28 px, «Декабрь 2026» 18 px | Bad: the answer is the smallest text, 12 px grey. «Траты» does not mention it. Without limits: 2 taps |
| 9 | Biggest category; cafés | 0 | 0.28; 0.45 | 999; 1141 | 72; 82 | 86 400 ₽ | OK: sorted, sums and shares clear, but no category is in the first view; 2 of 8 hidden behind a tap |
| 10 | Restaurant, 20 December, by scrolling | 0 | 1.84 | 2312 | 205 | 86 400 ₽ | Bad; found only because it is among the 5 largest |
| 10b | The same through «Кафе и рестораны» | 1 | 0.64 | 1303 | 99 | 86 400 ₽ | OK: opens in place |
| 11 | Cash purchase | 1 to the form, 4 + 3 digits to save | 0; 0.15 in the form | 175 | 6 | 86 400 ₽ | Good: visible button, toast with undo. The button is in the top quarter |
| 12 | Next payment; subscriptions a month | 0 | 0.98 first row; 1.35 all shown | 1581; sum 1529 | 118; 110 | 86 400 ₽ | Weak: sorted by sum, not by date (1, 8, 19, 5, 14, 11 Jan), the 7th hidden. 35 130 ₽ includes the rent |
| 13 | Capital now, did it grow | 0 | 0 | 212 (growth 258) | 12 | 1 279 100 ₽, 40 px: the answer | Good |
| 14 | Lasts at 90 000 ₽; at 70 000 ₽ | 0; then 1 + 10 key presses | 0.48; 0.70 for all four rows | 1124 | 92 | 1 279 100 ₽ | Weak: result updates at once and is clear, but the trial replaces the saved plan without undo |
| 15 | Share of crypto | 0 | 0.05 | 666 and 764+ | 51–61 | 1 279 100 ₽ | Weak: 26 % is written nowhere; add BTC 18 % + ETH 8 %. Rows have only tickers, the word «крипта» comes lower |
| 16 | Savings account | 0 | 1.48 | 2010 | 208 | 1 279 100 ₽ | Bad: the last card; accounts go by the alphabet, first is a debt that is not in the total |
| 17 | Diary → capital → diary | 2 + 1 | 0 | 212 | — | 962 | OK: «Деньги» always opens on «Траты»; the switch is at the top (y 91) |
| 18 | Load a file | 2, plus the iOS file sheet (not measured) | 2.49 to the button, 2.74 to «Сохранить» | 2835 | 268 | 86 400 ₽ | Bad place, good process: shows what will change first. No way from «Капитал» |

Page heights: diary 2.11 screens, «Траты» 3.97, «Бюджет» 1.00, «Капитал» 2.82. No sideways scrolling, no errors in the console.

## Five worst problems

Ranked by how often the task comes and what it costs (the ranking is judgement, the numbers are measured).

1. **Diary: food stands under rare things.** «Ужин → Добавить» is 717 px down (0.85 screens), the chicken 429 px. The watch card alone takes 230 px with its gap for one number (320 kcal), and holds a white button as strong as «+250 мл». After a dish is saved: no message, no undo, the page returns to the top.
   Repair: watch in one line, meals higher; after saving show the meal and a toast. `designer` + `builder`.
2. **«May I still spend?» is nearly invisible.** Not on «Траты» at all; on «Бюджет» 12 px grey, while «Декабрь 2026» is 18 px and the spent sum 16 px.
   Repair: left and per day in large type, on «Траты» too. `designer`.
3. **«Траты»: controls first, details deep.** 11 controls above the sum, which starts at 380 px, 45 % of the screen (411 px with iPhone insets). First category 0.28 screens down, next payment 0.98, operations 1.84. Payments go by sum, so the next one is found by reading every date.
   Repair: one row of controls, payments by date. `designer`.
4. **«Капитал» makes the owner count and search.** Crypto share: add two rows. Savings account: 1.48 screens down, third in the alphabet, after a debt. Trying 70 000 ₽ takes 10 key presses and overwrites the saved 90 000 ₽ with no undo.
   Repair: groups with shares, accounts by size, a trial that does not overwrite (or an undo). `designer` + `builder`.
5. **Loading a file is 2.49 screens down**, under 268 words, on one tab only.
   Repair: one small entry at the top of «Деньги», seen from all three tabs. `designer`.

## Defects and surprises (for `builder`)

- **Two glasses of water become none** (found in part 2, missed at first because insets were 0). In the iPhone frame (47 top, 34 bottom) with the watch card on, «+250 мл» is at x 256–357, y 695–735; the toast that appears puts «Отменить» at x 264–365, y 693–733. Two presses at one place: 1500 → 1750 → 1500 ml. With the watch card off the button stands at y 465 and both presses count. Repair: keep the toast off the control that called it.
- **A hand record splits the tabs.** Record 450 ₽ on 23 December: «Траты» still says «данные по 22 дек» though the sum includes it, «Бюджет» says «по 23 дек» with 8 days left instead of 9, and the daily sum *rises* from 2 622 to 2 894 ₽. FINANCE_MATH §11 counts days from the last day with data, so the formula is followed; the result still reads wrong. With 20 000 ₽ the comparison says «на 13 % больше, чем за те же дни», but the days are 1–23 December against 1–22 November.
- **Tab «Добавить» forgets the open day.** From «Вчера» it opens «Ужин · Сегодня»; only a 14 px grey line tells. Easy to log food to the wrong day.
- **Adding a food from search shows no toast**, unlike water, sets, usual foods and money records.
- **Every key in «Планирую тратить» is saved.** After one Backspace the plan is 9 000 ₽ and the screen promises «11 лет 10 мес».
- **Two averages.** «Траты» says 98 175 ₽ (4 months, stated), «Капитал» says «в среднем уходит 99 500 ₽» (3 months, not stated).
- «Ещё 2 категорий» should be «Ещё 2 категории».
- Touch height under 44 px: «+250 мл» 40, section switch 40, currency and period switches 36, «Обновить» prices 36, «Вернуться к сегодня» 36, toast button 40.
- Undo of water is 12 px from «+250 мл»: a miss is likely, but both can be undone.

## What works, do not lose it

- Kcal left, spent and capital are the largest text of their screens and need no tap.
- «▼ на 8 % меньше, чем за те же дни в ноябре»: plain words, a fair comparison.
- «+250 мл» is in thumb reach (but see the toast defect).
- Tab «Добавить» guesses the meal by the clock.
- A category opens its operations in place.
- Undo in the toast for water and money records; the preview before a file is saved.
- Swiping over a filled meal does not change the day by accident.

## Not checked

A real iPhone: the keyboard, the file sheet, the camera, one-handed reach. In task 14 the field with the first result takes 189 px and with all four rows 375 px; whether that fits above the keyboard must be seen on the phone.

## Questions for the owner

- When you ask «how much do subscriptions cost», should the rent be in that sum?
- Is the sum in «На сколько хватит» a plan to keep, or something you play with?
