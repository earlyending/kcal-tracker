# Usability, round 1 of the reworked «Пульт», 23.12.2026

Mock-up of commit 3b7102e, 390x844, touch, safe areas 0, invented data. Measured like `present-app.md`: «px» is the top edge of the answer, 1 screen = 844 px.
Stopped early: the owner rejected the circles and the coloured macros, so findings about them are left out. **The positions include the rejected hero: measure again with the new one.**

## Findings, worst first

1. **Water «Своё» adds a wrong amount.** The field opens with 330, not selected: typing 500 gives «500330», cut to 3 000, 1 500 → 4 500 ml. Repair: an empty field with 330 as a hint; refuse a too large number, do not cut it. `designer` in the mock-up, `builder` in the app.
2. **Opening a row far below replaces the main number at the top.** «Кафе» in the list: the top shows 11 240 ₽ instead of 86 400 ₽, only a 14 px label differs; the same on «Капитал». Repair: list rows never touch the top number. `designer`
3. **«Than usual» lost its average.** 98 175 ₽ moved from 642 px (present app) to 2 310 px. Repair: «обычно 98 175 ₽ за месяц» next to the comparison. `designer`
4. **«На сколько хватит»: a trial overwrites the plan** (as in the present app). While typing it promises «11 лет 10 мес», nothing leads back to 90 000. «6 мес» and «12 мес» give the same result: only 4 months of data. Repair: clear the field on tap, recalculate after typing ends, «вернуть 90 000», hide periods without data. `designer` + `builder`
5. **Category lists jump or open out of sight.** With one open, pressing another moves the pressed row up 144 px. A percentage under the hero opens its list at 834 px, below the bar. Repair: hold the pressed row in place, scroll to the list. `designer` + `builder`
6. **The line of the month's days argues with the text.** Money 79 % of the limit, days 71 %: looks too fast, while the text says 8 % less than last month. The reason is the rent on the 1st. It costs 44 px and looks like a scroll bar. Repair: drop it, write «ещё 9 дней по 2 622 ₽». Any new picture of the month must take the regular payments into account. `designer`
7. **Rare answers are deep.** Savings account 1.07 screens, loading a file 2.14 screens and only on «Траты». Repair: accounts above «На сколько хватит» and «История»; one small file entry at the top of all money tabs. `designer`
8. **Blocks move during the day.** «+250» stands at 554 px in the morning and at 596 px after the first meal. Repair: the hero has one height in every hour. `designer`
9. **Blue means two things on the money screens:** the open tab at the top and «Добавить» at the bottom, which opens food. Repair: mark the open money tab in white. `designer`
10. **«+4 г» does not say good or bad.** Repair: «норма есть, +4 г» for protein, «на 19 г больше» for fat. `designer`

Also: the ₽/$ switch is 8 px from «Капитал», a slip turns all sums into dollars. The mock-up has no top inset of its own: `builder` must add it.

## The 18 tasks

| # | Present app | Mock-up | Result |
|---|---|---|---|
| 1 Kcal left | 146 px | 84 px, all four hours | better |
| 2 Protein missing | 294 px, not written | 390 px, «ещё 42 г» | better, but lower |
| 3 Log dinner | 0.85 screens, or 0 by the tab | 0 screens, 302 px, or the tab | better |
| 4 Water twice, undo one | 3 taps, 664 px; the toast cancels the 2nd press on iPhone | 3 taps, 596 px, both count | better, except «Своё» |
| 5 Lunch, chicken | 0.51 | 0.29; «160 г» 13 px | better |
| 6 Yesterday and back | 2 taps | stubs | not walked |
| 7 Spent, more or less | sum 380, change 426, average 642 px | 129, 376, 2 310 px | mixed |
| 8 May I spend, per day | 1 tap, 12 px grey | 0 taps, 146 px, 20 px type | better |
| 9 Biggest; cafés | 0.28; 0.45, 2 of 8 hidden | 0; 0.03, all listed | better |
| 10 Restaurant, 20 Dec | 1.84; by category 1 tap + 0.64 | 0.85; 1 tap + 0.16 | better |
| 11 Cash purchase | button at 175 px | button at 416 px, no form | form not checked |
| 12 Next payment; subscriptions | 0.98, by sum | 0, by date; monthly sum 1 tap or 0.97 | better |
| 13 Capital, growth | 212; 258 px | 83; 290 px | better |
| 14 Lasts at 90 000; at 70 000 | 0.48; 1 tap + 10 keys | 0.23; 1 tap + 11 keys | better place, same defect |
| 15 Share of crypto | add two rows | «26 %» at 154 px | better |
| 16 Savings account | 1.48, last card | 1.07, first row | still weak |
| 17 Diary → capital → diary | 2 + 1 | 2 + 1 | same |
| 18 Load a file | 2.49 | 2.14 | still weak |

Page length in screens: diary 2.11 → 1.87, «Траты» 3.97 → 3.15, «Капитал» 2.82 → 2.36.
Water: two presses 90 ms apart both count, the total is ready 0.47 s after the second.
iPhone insets, calculated and not emulated: the first view loses 81 px.

## Keep

- Water: two presses never cancel each other, undo stands apart, no message covers the buttons.
- One wide button by the clock: «Записать завтрак / ужин / перекус».
- «ещё 42 г» instead of a subtraction. Left and per day on «Траты» without a tap.
- The next payment with its date in the first view; payments by date; accounts by size; ready shares of the capital groups.
- A term and a month in words in every row of «На сколько хватит».
- Bottom bar: the open tab is clear in every picture.

## Not checked

A real iPhone and its keyboard; yesterday/tomorrow; saving a meal; the money form; pressing months; dragging «История»; accessibility review.

## Questions for the owner

- Should the rent be in the sum of «Регулярные» when the question is what subscriptions cost?
- Is the sum in «На сколько хватит» a plan to keep, or something to play with?
