# «Пульт»: the system

Source of truth for the look until `DESIGN.md` is rewritten (after the owner's ok). Living example: `design/mock/`. True since 2026-12-23, round 4.

## The row of segments, the one way to draw a length

1. **A row** is about 45 small rounded segments, 2 px apart, one line high. One segment is a round amount (50 kcal, 2 500 ₽), so rows under each other can be compared. Code: `segs()` and `count()` in `design/mock/pult.js`.
2. **Three heights:** 18 px for the main row of a screen, 14 px for a row in a panel, 10 px in a list.
3. **One colour is one thing** on every screen: segment, icon and cell share it. Colours stand side by side in whole segments. What is left is dark (`#393941`, 1.6:1 against the panel).
4. **Under the main row stand equal cells**, its legend: icon, value, name. Four at most; on «Траты» the top three and a grey «Другое». Long names have short forms, the ellipsis is the last resort.
5. **Past the goal:** every colour keeps its full length, a 4 px gap marks the goal, a 2 px red line runs under the excess. No line where more is fine (protein, up to 5 % of fat and carbs). In «Разбор трат» the line is white: nothing is red there.
6. **Rounding:** whatever exists has at least one segment, zero has none; one stays dark while something is left; the list repeats the count of the main row; shares make exactly 100 %.
7. **Protein, fat, carbs:** pink, lime, cyan, one row each, and words: «ещё 42 г», «норма есть, +4 г», «на 19 г больше».
8. **Top of a screen:** the answer in large type, its row with cells, one wide action button. The top of the diary has one height in every hour.
9. **The segments light up once,** when the app opens, not on every tab.
10. **Places:** activity is one low row at the bottom of the diary; vitamins are in «В разработке» at the bottom of «Профиль»; the portion is a quiet line in a meal, on «Добавить», and a row in «Профиль». Food and money share no screen.
11. **Not a segment row:** water (its panel fills up) and history over time (a 2 px line).
12. **Banned:** tall thin ticks with a bracket or a ruler, cubes, circles that roll or fill, picture metaphors, macros coloured by meals, glow, decorative gradients, all-caps labels, middle dots between words.

## Tokens

- **Ground:** page `#0a0a0b`, panel `#131316`, pressed `#1e1e23`, raised `#25252b`, line `#29292f`, control edge `#3a3a42`, dark segment `#393941`.
- **Text:** main `#f3f3f5`, second `#a6a6b0`, axis `#8c8c97`. Dark ink on colour `#0a0a0b`.
- **Meaning:** action `#5b9dff`, good and income `#3ecb8b`, warning `#f5be33`, over `#ff6a60`, spent by months `#b9b9c4`.
- **Meals:** breakfast `#f5be33`, lunch `#f0623a`, snack `#34be82`, dinner `#8b87f5`. Watch `#f2557f`, vitamins `#c58bf2`.
- **Categories:** home `#8b87f5`, food `#f2bc38`, cafe `#f0582e`, transport `#2f9bea`, health `#f2557f`, clothes `#1fc2a8`, gifts `#b45ceb`, subscriptions `#8fa3c0`.
- **Assets:** rouble `#4680f0`, dollar `#9cc2ff`, USDT `#16b08e`, bitcoin `#f0902e`, ether `#9a7ff5`.
- **Water** (size and place are being reworked in round 5, see `docs/REDESIGN.md`)**:** `#33b1f5` (icon, button), sea `#0f5688`, back wave `#0c3f63`, text on it `#dcefff`.
- **Type, Golos Text, tabular figures:** answer 52–80 (money 40–58), side number 28 and 20, panel number 23, title 24, column answer 18, control 16, text 15, label 14, note 13, axis and tab bar 12. Weights 400, 500, 600.
- **Radii:** panel 16; anything pressed or filled is fully round. **Lines:** 1 px panels, 2 px mark under the excess. Icons 1.6, tab bar 1.7.
- **Space:** page 16, between panels 10, inside 14, target 44.
- **Motion:** segments light up once per opening of the app, 200 ms each; water rises 620 ms and its total counts 420 ms on a press; states 150 ms. All off with reduced motion.

## States

- **Pressed:** one step lighter, nothing moves. **Focus:** 2 px `#5b9dff`, white on water. **Disabled:** 40 %.
- **Empty:** dashed panel with the next action. **Goal met:** a check and words, no celebration.
- **Undo** never stands where the first press was, and no message may cover the button that called it.

## Bottom bar

Five drawings of one weight on a 24 grid, shown at 26. At rest an outline in second text colour; open tab: the same shape filled white, bold label. No line above, no tint.
«Добавить» is a 34 px blue disc: the most frequent action. It is never "active".
