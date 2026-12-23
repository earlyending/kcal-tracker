# «Пульт»: the system

> **2026-12-23, the owner saw round 1.** Rejected: the roll with round fronts (hero of the diary, spending, capital) and protein, fat and carbs coloured by meals («it merges, no clear borders»). Not in force until the owner picks one of the new images: «The image», rules 2-4 and 6, every roll in «Forms», the disc of «Добавить» as «the same disc that lands in the day». No remarks on the water, the bottom bar, the colours, the type and the panels: keep them. Vitamins move to a new section «В разработке» at the bottom of «Профиль»; activity becomes one low row at the very bottom of the diary, under the meals. Food and money share no screen and no metric. Details: `docs/REDESIGN.md`.

Source of truth for the look until `DESIGN.md` is rewritten (after the owner's ok). Living example: `design/mock/`.

## The image

**The day, the month and the capital are one open vessel; every meal, spending or asset rolls into it from the left like a sun or a coin, and what is left stays open.**

The shape is called a *roll*: a round front (what it is) with a trail behind it (how much it is).

## Rules of the language

1. **Filled is used, open is left.** Colour for what is eaten, spent or owned; a thin outline with nothing inside for what remains. No grey track, no ticks, no scale under it.
2. **Length is the number.** Each part is a capsule lying under the one before it, so its visible length is exactly its share. A small part becomes a crescent, never a tick.
3. **Every end is round and looks to the right** (upwards in vertical forms). Neighbours are parted by a ring of the background, 3 px in the hero, 2 px in small rolls.
4. **A disc appears only with an icon.** From 24 px high the front is a full-colour disc with a dark icon, the trail is the same colour at 68 %. Lower than that the roll is one flat colour: a small disc without an icon looks like a switch or a slider.
5. **Past the goal is hatched.** The parts stop at the goal, the excess is striped, the number gets a plus and the word («Перебор», «Перерасход»). Red for kcal and money; neutral stripes for protein, fat and carbs, because more protein is not an alarm.
6. **What is still ahead stands in the open space** as a thin coloured icon (meals of the day). An empty morning is an open vessel with four icons waiting, not a blank.
7. **One colour is one thing on every screen**: roll, icon and row share it. Colour is never alone: there is an icon, a word or a number next to it.
8. **Water is the only liquid**: its edge is a wave and it rises in its own panel. Nothing else waves.

## Forms

| Form | Height | Where |
|---|---|---|
| Hero roll | 68 px (54 at 320) | day, month against the limit; capital is three rolls side by side, one per group |
| Icon roll | 24 px | «На сколько хватит»: the coin stands where that money runs out, lost crypto stays open |
| Middle roll | 14 px | protein, fat, carbs, coloured by meals |
| Thin roll | 10 px | length in a list row (against the largest row); the days of the month under the money |
| Month vessel | 38 px wide, up to 130 px | «По месяцам»: outline is income, fill is spending, the open top is what stayed |
| Water panel | the panel body | height of the water = share of the goal |
| Line chart | 2 px line, 10 px end dot | history over time (capital, weight). A line is for time, a roll is for parts of a whole |

## Tokens

- **Ground:** page `#0a0a0b`, panel `#131316`, pressed `#1e1e23`, raised `#25252b`, line `#29292f`, control edge `#3a3a42`, open outline `#8d8d99` (white `#f3f3f5` in the hero).
- **Text:** main `#f3f3f5`, second `#a6a6b0`, axis `#8c8c97`. Dark ink on colour `#0a0a0b`.
- **Meaning:** action `#5b9dff`, good and income `#3ecb8b`, warning `#f5be33`, over `#ff6a60` (stripe `#57211e`), spent `#7c9cff`, days `#b4b4bf`.
- **Meals:** breakfast `#f5be33`, lunch `#f0623a`, snack `#34be82`, dinner `#8b87f5`. Watch `#f2557f`, vitamins `#c58bf2`.
- **Categories:** home `#8b87f5`, food `#f2bc38`, cafe `#f0582e`, transport `#2f9bea`, health `#f2557f`, clothes `#1fc2a8`, gifts `#b45ceb`, subscriptions `#8fa3c0`.
- **Assets:** rouble `#4680f0`, dollar `#9cc2ff`, USDT `#16b08e`, bitcoin `#f0902e`, ether `#9a7ff5`.
- **Water:** `#33b1f5` (icon, button), sea `#0f5688`, back wave `#0c3f63`, text on it `#dcefff`.
- **Type, Golos Text, tabular figures:** answer 52–80 (money 40–58), side number 28 and 20, panel number 23, title 24, column answer 18, control 16, text 15, label 14, note 13, axis and tab bar 12. Weights 400, 500, 600.
- **Radii:** panel 16; anything pressed or filled is fully round. **Lines:** 1 px panels, 2 px hero outline, 1.5 px small outline. Icons 1.6, tab bar 1.7, icons on discs 1.9.
- **Space:** page 16, between panels 10, inside 14, target 44.
- **Motion:** parts roll in once when a screen opens, 620 ms; water rises 620 ms and its total counts 420 ms on a press; states 150 ms. All off with reduced motion.

## States

- **Pressed:** one step lighter, nothing moves. **Focus:** 2 px `#5b9dff`, white on water. **Disabled:** 40 %.
- **Picked part:** it keeps its colour, the others drop to 34 %, the side number shows its name and sum; a second press returns.
- **Empty:** dashed panel with the next action. **Goal met:** a check and words, no celebration.
- **Undo** never stands where the first press was, and no message may cover the button that called it.

## Bottom bar

Five drawings of one weight on a 24 grid, shown at 26. At rest an outline in second text colour; open tab: the same shape filled white, bold label. No line above, no tint.
«Добавить» is a 34 px blue disc: the most frequent action, and the same disc that will land in the day. It is never "active".

## Screens the mock-up does not show

Every screen: title or tabs, **the answer in large type, its roll, one wide action button**, then panels by how often they are needed.

- **Бюджет.** Answer: «Можно ещё 23 600 ₽», under it «по 2 622 ₽ в день, 9 дней». Hero roll and month roll as on «Траты». Each limit is a row: icon, name, middle roll against its own limit, «ещё 1 200 ₽» or «+800 ₽» with stripes.
- **Статистика, питание.** Answer: average kcal a day. Days are month vessels: outline is the goal, fill is eaten, stripes above the goal; 7 days with numbers, 30 days thinner and without. Macros in three columns as in the diary.
- **Статистика, вес.** Answer: weight now and the change. Line chart, the goal is a thin line with its name. No roll: weight is not a sum of parts.
- **Статистика, итоги.** Panels with one number each; a roll only where there is a goal.
- **Добавить.** Meal and day on top as chips with the meal icon, then a 48 px round search field, then rows. A chosen dish shows a middle roll: the day so far plus this dish as an open front in the meal's colour. After saving: back to the meal and a message with undo.
- **Профиль.** Panels of rows with thin coloured icons and a chevron. No rolls. The daily norm on top as the answer.
- **Second level (product, recipe, set, quick entry, vitamins, operations, norms, data).** Header with a back arrow, one panel per group, inputs 48 px high with 16 px text, one white-on-raised button at the bottom above the safe area. A product shows its protein, fat and carbs as three columns; vitamins are rows with a middle roll against the norm; operations are the same rows as on «Траты».
- **Dialogs, menus, messages.** Raised colour, 1 px edge, radius 20, no shadow.
