# Usability, round 5 of «Пульт» (less on the screens), 23.12.2026

390x844 and 320, touch, invented data. The designer and usability agreed after one round on the diary and one final check of all screens. All findings marked "before showing" are repaired in `design/mock`.

## Measured, round 4 → round 5

| What | Round 4 | Round 5 |
|---|---|---|
| Water panel | 174 px | 56 px, «+250» still one press, two quick presses count |
| Diary, whole page (morning, day, evening, over) | 1161, 1826, 1996, 2053 | 867, 1397, 1567, 1625 |
| First food in the diary | 762 px | 608 px |
| «Траты» | 2954 | 1563 |
| «Разбор» | 1701 | 1173 |
| «Капитал» | 2093 | 1320 |
| Sum of café | 854 px, scrolling | first screen |
| How long the money lasts, all four rows | 1.04 screens | 0.05 screens |

## Slower on purpose

- Protein eaten: 363 px → «За день» at the bottom (0.57 screens). «ещё 42 г» stays at the top.
- Add to a finished meal, copy, clear: 2 presses, the tray at the name of the meal. Copy the day: tray of «За день».
- Foods that gave most calories, pace and goal of the weight: one press on a tray.
- Average month: low line at the bottom of «Траты».

## For the builder

- The tray takes no press for 600 ms after opening; a deleting button never comes to rest under the finger.
- Undo of water takes back only the presses of this visit; its place is dead for a second after it goes.
- «Убрать» of a limit is red; remove, save and «По обычным тратам» have «Отменить» in the message.
- Weekday in the head of the diary on days other than today. Swipe to delete a food stays. Differences between weighings go into the record.
- «Можно тратить в день» does not subtract the payments still due this month (FINANCE_MATH §11 against §13): the owner put it off on 23.12.2026, keep the present formula.
- Not checked: a real iPhone and its keyboard («Своё» of water, «Бюджет», «Своя порция»); the month calendar of «Питание» is not drawn.
