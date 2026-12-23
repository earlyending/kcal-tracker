# Usability, round 6 (0.13.9–0.13.11), 24.12.2026

Real app, invented data, touch, 390x844 and 320x844: 08:20 empty day, 16:40, 21:10 over the norm. Insets are 0, no real iPhone, no keyboard.
The working files were being changed during the walk: the forms, findings 1, 4 and the cut words were measured on a clean copy of commit `a758090`, the rest on the working files.
"Scroll" is the smallest that brings the target above the bar; 1 screen = 844 px. Keyboard: assumed 336 px high, so the page is seen down to y 508.

## Taps and scrolling, from the diary at 16:40

| Task | Taps now | Scroll now, px | 0.12.2 (taps read from its code, scroll from `present-app.md`) |
|---|---|---|---|
| Usual food into a meal with foods | 3 and it stays on «Добавить» | breakfast 0, lunch 214, snack 372 | 4 + letters |
| Food by search | 4 + letters | the same | 4 + letters |
| Into the empty dinner | wide button 1, or its row 1 | 0, or 428 (0.51 screen) | 1, 0.85 screen |
| As yesterday, empty meal | 2, one message with undo | 0 by the wide button | 2 |
| As yesterday, meal with foods | 2, by «⋯» | the strip of the meal | 2 |
| From a set | 2 (first three sets), else 3 | as the row | 3 |
| Quick entry | 4 + digits | as the row | 4 + digits |
| Copy a meal to tomorrow | 3 | the strip | 3 |
| Save as a set | 3 | the strip | 3 |
| Clear, undo | 2 + 1 | the strip | 2 + 1 |

**No task became longer in taps.** Page of the diary: morning 844, day 1376, over 1479 px. Morning: all four meals are in the first view (y 442–621).

## Findings, worst first (facts)

1. **A message lies on «Записать» of the product page, and its «Отменить» removes the food before.** Write a usual food, open the next one, «Другие единицы и состав», within 5 s. Button y 713–757, message y 711–773, the button is covered whole. A press at 85 % of its width: 8 entries became 7, nothing was written. At 320 px the dangerous part is the right 40 %. Older than 0.13.9. Repair: on this page the message stands above the sticky button, or closes when the page changes. `builder`
2. **Writing from the product page and from «Быстрая запись» says nothing.** No message, no undo, the diary opens at the top; the strip of lunch is at y 829, under the bar (781). «Как вчера», sets and usual foods do have a message. Known since the baseline. Repair: the same message «Обед: гречка, 200 г, Отменить». `builder`, asks for the owner's «ок» (`REDESIGN.md`)
3. **«Другие единицы и состав» forgets the amount.** The tray says 206 г of coffee, the page opens with 100 г; the amount is typed again. The link in `UsualPanel.tsx:216` carries only the day and the meal. Repair: give the grams along. `builder`
4. **Own product without a name: the press on «Сохранить» looks dead.** The page stays at 536, the error «Укажите название» is 387 px above the visible part, no message. With both fields empty only «Укажите калории» is seen. Repair: slide to the first error. `builder`
5. **On the strip a day «недобор» is not seen without colour.** Yellow against the usual grey 1.14:1, red 1.44:1, no records 5.88:1; all bars are equally high. The word stands only below, for the chosen day. Repair: a second sign, for example a lower bar for «недобор». `designer`
6. **From a day of the strip there is no way back to it.** The tab «Статистика» opens «Питание», then «Итоги», then the finger aims again: 3 taps. After a step back «Итоги» opens, but the day is today again. Repair: remember the section and the chosen day. `builder`
7. **320 px: the word in the line under the strip is cut on 8 of 45 days** («пере… 2 721 ккал»): a usual day has no word there, so it hits the days that matter. Repair: drop «ккал» or shorten the weekday line there. `designer`
8. **The tray of a food has two equal wide buttons** of 44 px, 10 px apart: «Записать в завтрак» and «Другие единицы и состав». The rare one has the lighter outline. Repair: a quiet text line with an arrow. `designer`

## The menu «⋯» (facts)

- Not opened by scrolling: a finger that starts on the strip and moves 20, 30 or 200 px scrolls the page, the menu stays shut. 8 px still counts as a press.
- Nothing under it is pressed: a tap on a food and on the bottom bar only closed it. A double tap opens and closes, all entries stay.
- While it is open the page does not scroll (0 px); one tap is needed first.
- Four items of 44 px. Near the bottom it opens upwards, then the red «Очистить» is the nearest to the finger, 31 px above it; it still needs a second tap and has an undo of 5 s.
- Forms: with the strip just above the bar the page slides, the form ends at y 759, the bar starts at 781. No field takes focus. For the name of a set the button is at 759, behind the keyboard; the page has 252 px and more to slide, whether iOS does it must be seen on the phone.

## Lines without colour

- «Питание»: the limit (white mark) and the excess (line goes on past it, underline for several parts) are clear in grey.
- Diary over the norm: no mark, protein (met, good) and fat (107 г over) are the same full line; only the words tell them apart. They stand right above the line, so it is enough. «Бюджет» over a limit was not walked.

## The strip of 45 days

- 7.3 px a day at 390, 5.7 px at 320; the target is 52 px high, y 519 (527), no scrolling. A press with an error up to 6 px hits the exact day 7 times of 15, always within one day. Sliding corrects it: 100 px of finger gave exactly the expected day.
- The chosen day is told by a white dot and by the line below. The line has a date, a sum and an arrow right, as every line that opens a screen: clear.

## Must not get worse in the forms (measured in 0.13.11)

1. **Product page:** «Записать» always in sight, y 713–757, scroll 0; 2 taps from the list. Amount at y 125, with units at 183 (320 px: 122, 206); amount, kcal and macros end above the keyboard. The button is behind the keyboard: one more tap, «Готово».
2. **Own product:** kcal at y 772, «Сохранить» at 1223, scroll 486 px (0.58 screen), page 1.6 screens, 17 controls, two required fields. This one should get shorter.
3. **Recipe:** «Сохранить» at 508 (320 px: 523), scroll 0, 6 controls. First result of the search 58 px under its field; two whole rows and most of a third stand above the keyboard.
4. **Set:** «Сохранить» at 342 empty, 513 with three foods, scroll 0; «Сохранить и добавить в дневник» one tap; the grams of three foods end above the keyboard.
5. **Empty search:** both ways out at y 289 and 343, above the keyboard, one tap, no scrolling. The new version (three rows down to about 398) keeps this and brings the word along: better.
6. **Empty lists:** the next action at y 112 («Мои продукты», «Рецепты») and 253 («Наборы»), one tap.

## Opinion

- The meal is calm now: one blue row under the foods, the eye meets the food first. The diary still has three ways to the same dinner (wide button, row, disc); they lead to one screen, so nothing to repair.
- Under the thumb the white dot and perhaps the line of the strip are covered while sliding. The choice stays after lifting, so it is bearable; look at it on the iPhone.
- After a week: findings 2 and 3 will annoy most, they come with every food that is not a usual one.

## Works, keep it

One press for «Как вчера» with undo; the usual amount in place; menu that does not open while scrolling; the sticky «Записать»; the strip without scrolling; the empty day in one view.
