# Usability, round 3 of «Пульт» (segment rows), 23.12.2026

Mock-up of commit d2ad710, 390x844, touch, invented data, measured like `round-1.md`. ΔE is the distance of two colours: under 5 almost the same, over 15 clearly different.

## Findings, worst first, and what was decided

| # | Measured | Decision |
|---|---|---|
| 1 | «Траты»: with real category names the fifth cell leaves the panel (39 px at 390, 25 px at 320), four long names lose it completely | four equal cells: top three and «Другое», short names, ellipsis |
| 2 | Water «Своё»: the field stands at 714–758 px, the iPhone keyboard starts at about 510–550 (calculated) | scroll the field above 450 px; try on the real phone |
| 3 | «На сколько хватит» 0.68 screens down (present app 0.48) | one line under the capital that jumps to the panel |
| 4 | Over the limit the red part eats the last colour: dinner 640 kcal has 9 segments, breakfast 414 has 8 | colours keep their length, the excess is marked in another way |
| 5 | A tap on a category cell puts the row at 0 px, under the status bar; «Другое» jumps to the top of the list | same margin as other jumps; the first small category |
| 6 | Opening a category moves the pressed row by 8–52 px, with 13 operations by 245 px | scroll only until two operations are seen |
| 7 | Кафе has 5 segments in the month and 4 in the list | the list takes the count of the large row |
| 8 | With iPhone insets «+250» ends 4 px above the bar | save 12–16 px above it |
| 9 | Dark segments against the panel 1.23 to 1 | lighter, about 1.6 |
| 10 | «Жиры 0 из 70 г» has a lit segment | no segment while the number is 0 |
| 11 | «По месяцам»: «Осталось» is earned minus spent | «Не потрачено» |
| 12 | Cells show the share of spending, the row the share of the limit; the shares add up to 101 % | say it, round to 100 |
| 13 | A trial sum in «На сколько хватит» stays as the plan | question for the owner |

Colours: lunch orange and the red excess ΔE 8.8, «Потрачено» by months and the action blue 5.7: change. Carbs and water 15.8, lime fat and the green snack 20.0: clear.
Round-1 repairs: nine work, the jumping list half (5 and 6 above).

## Keep

962 is met first. The legend is right under its row. «ещё 42 г», «норма есть, +4 г», «на 19 г больше». Equal places in all four hours. Two quick presses on water both count. Accounts under the capital. The file menu at the top. The segments should not light up on every opening of a tab.

## Positions, px (or screens of scrolling)

| Task | Present app | Round 1 | Round 3 |
|---|---|---|---|
| Kcal left | 146 | 84 | 84 |
| Protein missing | 294, not written | 390 | 368, in words |
| «+250» | 664 | 596 | 652 |
| Spent, change, average | 380, 426, 642 | 129, 376, 2 310 | 134, 356, 375 |
| Next payment | 0.98 scr. | 0 | 0 |
| Capital, growth | 212, 258 | 83, 290 | 79, 324 |
| Savings account | 1.48 scr. | 1.07 scr. | 472 |
| Load a file | 2.49 scr. | 2.14 scr. | 100, 2 taps |
| Vitamins of today | 1 tap | — | 2 taps and 0.65 scr., as the owner asked |
| How much did I burn | in the card | — | 0.98–1.21 scr., as the owner asked |

Not checked: a real iPhone and its keyboard, yesterday and tomorrow, saving a meal, the money form, «Бюджет», «Статистика».
