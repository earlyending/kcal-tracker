---
version: alpha
name: Tracker
description: Dark iPhone PWA for food, water, weight and money. «Пульт» — solid lines, thin panels, the answer in large type at the top.
x-zsd:
  profile: "0.1"
  kind: project
  source:
    method: hybrid
    paths:
      - docs/REDESIGN.md
      - design/mock
      - src/index.css
    date: 2026-12-23
  review:
    status: approved
  intent:
    audience: One person on an iPhone, often with one hand. The app is on the Home Screen.
    primary-task: Log food and read what remains today; see where the money of the month went.
    character: A control panel. Near-black ground, hairline panels, thin coloured line icons, one colour for one thing.
    density: compact
    theme: dark
  preferences:
    must-use:
      - A solid line for every length, except history over time.
      - The answer of a screen as one phrase in large type at the top.
      - The tray (a name with a small arrow down) for what is not needed at every opening.
      - 44 px touch targets, 4.5:1 text contrast, 16 px inputs.
    must-avoid:
      - Rows of small segments, tall thin ticks with a bracket or a ruler, water cubes, circles that roll or fill, picture metaphors.
      - Macros coloured by meals.
      - Glow, decorative gradients, frosted glass, all-caps labels, middle dots between words, emoji as icons.
      - Food and money on one screen.
  implementation:
    token-source: src/index.css
    font-assets:
      - "@fontsource-variable/golos-text (cyrillic and latin woff2, OFL)"
    icon-assets:
      - lucide-react
  layout:
    viewport-min: 320px
    content-max: 512px
colors:
  background: "#0A0A0B"
  surface: "#131316"
  surface-pressed: "#1E1E23"
  surface-raised: "#25252B"
  border: "#29292F"
  control-edge: "#3A3A42"
  track: "#393941"
  on-surface: "#F3F3F5"
  on-surface-muted: "#A6A6B0"
  axis: "#8C8C97"
  on-colour: "#0A0A0B"
  accent: "#5B9DFF"
  good: "#3ECB8B"
  warning: "#F5BE33"
  over: "#FF6A60"
  protein: "#F062B0"
  fat: "#97C92A"
  carbs: "#3FCFE4"
  water: "#33B1F5"
typography:
  answer: { fontFamily: "Golos Text Variable, -apple-system, system-ui, sans-serif", fontSize: 74px, fontWeight: 500, lineHeight: 1 }
  title: { fontSize: 24px, fontWeight: 600 }
  control: { fontSize: 16px, fontWeight: 500 }
  body: { fontSize: 15px, fontWeight: 400 }
  label: { fontSize: 14px }
  note: { fontSize: 13px }
  axis: { fontSize: 12px }
rounded:
  panel: 16px
  control: 999px
spacing:
  page: 16px
  between-panels: 10px
  panel-inside: 14px
  name-inset: 48px
  control-height: 44px
---

# Tracker: «Пульт»

Source of truth for the look, approved by the owner on 2026-12-23. Living example: the app itself; `design/mock/` shows the look before round 6. What the owner likes and rejected: `docs/REDESIGN.md`.

## Lines, the one way to draw a length

1. **A length is a solid line** (the owner, 2026-12-24: the rows of small segments are not liked anywhere; they are gone). One value: `Bar` or `PartsBar`, 4 px, round ends, on a dark track. Several values in one line: `PartsBar`, 8 px in a panel, coloured parts with a 2 px gap. Code: `src/ui/Bar.tsx`, the counting is `splitLine()` in `src/lib/line.ts`.
2. **Three heights:** 12 px for the main line under the answer of a screen, 8 px for several parts in a panel, 4 px for one value.
3. **One colour is one thing** on every screen: line, icon and cell share it; the legend is a round dot of 8 px. What is left is dark (`#393941`, 1.6:1 against the panel).
4. **Under the main line stand equal cells**, its legend, in one 44 px line: icon and number. The names stand in the list below. Four at most; on «Траты» the shares of the top three and a grey «Другое», the sums are in the list. «100 %» makes its cell wider, it never touches the border. On «Капитал» and «Профиль» no list names the groups, so the name stands under the number (58 px). The choice of a meal on «Добавить» is the same line with icon and name. On «Бюджет» the line is one grey, because it answers only how much is left.
5. **Past the goal** the line goes on: a light mark, 2 px wide and 3 px taller than the line at both sides, stands exactly at the goal, so the limit is seen without colour too. One value turns red after the mark (white in «Разбор трат»: nothing is red there; its own colour where more is fine: protein, averages of a week). Several parts keep their colours and get a 2 px red line underneath. The whole width is then the sum, everything is squeezed in proportion. The goal of «Разбор трат» is the dearest of the three past months, and all numbers of a row use this one base.
6. **Comparing:** lines under each other share one scale (`full`) and equal room at the right: days of a week, months, «Разбор трат». In a list of shares (categories, assets, foods) the largest fills the line. Whatever exists is at least 4 px long, something dark stays while something is left; shares make exactly 100 %.
7. **Protein, fat, carbs:** pink, lime, cyan, one line each (in the food rows the letters Б Ж У are grey), and one answer in words: «ещё 42 г», «норма есть, +4 г», «на 19 г больше». Where a day is over (averages, vitamins, months) the answer is «**134** из 140 г», without a difference and without percent. Eaten grams of the diary: «За день» under the meals.
8. **Top of a screen:** a title of 24 px with its date in second colour and arrows at the right («Сегодня 23 декабря», «Декабрь данные по 22 дек»; the year only if it is not this one), the answer in large type, its line with cells, one wide action button if there is a daily action. The answer is one phrase: «Осталось 962 из 2 150», «Потрачено 86 400 ₽ из 110 000 ₽», «Осталось 23 600 ₽ из 110 000 ₽», «В среднем за день 2 113 из 2 150», «Вес 87,5 кг, цель 86», «Калории в норме 5 из 7 дней». For money the change stands above it at the right edge. Over the limit «из 80 000 ₽» is red and the first low line says «Сверх лимита +6 400 ₽». A comparison names its days: «на 8 % меньше, чем к 22 ноября», for a finished month «чем в ноябре». The blocks of the diary stand at the same place in every hour.
9. **Lines do not play an opening scene.** A line only grows from its old length to the new one, 300 ms. Two small motions answer a press (the owner, 2026-12-24): the check of a message draws itself, the droplet of «+250» shrinks a little and comes back. Nothing else moves to please.
10. **Places:** activity is one low row at the bottom of the diary; vitamins are in «В разработке» at the bottom of «Профиль»; the portion is a quiet line in the tray of a meal, on «Добавить», and a row in «Профиль». The sources of the product data stand on «О приложении», the row in «Профиль» says «версия и источники». In the first days of a month «Разбор трат» opens the finished month against whole months. Food and money share no screen.
11. **Water is one row, 56 px,** between the macros and the meals: droplet, «1 500 из 2 250 мл», a thin solid line, «+250» at the right edge. Goal met: a check.
12. **Low lines** (46 px, several in one panel): icon, name, answer at the right. An arrow right leads to another screen, an arrow down opens a tray. Records (foods, operations, accounts, weighings) have no arrow, so all sums end at one edge. If the answer belongs to something inside, a small word says so: «следующий 1 янв», «в среднем», «тренд».
13. **Tray:** what is not needed at every opening hides under a name with a small arrow down (16 px, right after the name; the whole strip is the target). It opens under its own strip, on `#1e1e23`, with a line of text and equal pills, three in a row; deleting is red. «За день», water, the period of «Траты», the next payment, income, week, months, the sum of «На сколько хватит», the parts of the capital, the sources of calories, the goal weight, the real expenditure, the limits, the formulas of the norm and the own portion use it. Foods, categories with sums, operations, accounts, the seven days of a week and weighings never hide. For 600 ms after opening it takes no press, the page never slides a red button under the finger, no field gets focus by itself. A meal has no tray, see rule 18.
14. **Said once:** a number stands in one place of a screen. «В норме» is never written, only what is not as usual has a word: «перебор», «недобор», «ещё идёт», «при таком темпе не хватит около 1 100 ₽». A category is told by its icon in the operations, its share and count are in its list when it opens. If prices are older than a day, the label of «Капитал» says so; otherwise their time is in the tray of its parts.
15. **Banned:** rows of small segments, tall thin ticks with a bracket or a ruler, cubes, circles that roll or fill, picture metaphors, macros coloured by meals, glow, decorative gradients, all-caps labels, middle dots between words.
16. **Categories in «Траты»** (asked for by the owner on 2026-12-23): a list without hairlines, «Категории» with a small line under it, six rows of 56 px and «Ещё N категорий». A row: a still round tile of 40 px in the raised colour with the icon in the colour of the category, name and sum in one line, under them a solid bar of 4 px on a dark track. The largest category fills the bar, the others are measured against it.
17. **The card of the day** (the owner, 2026-12-23: the strip of segments is not liked). One panel: «Осталось, ккал» and at the right «съедено 55 %» (not at 0), the number of 58 px with «из 2 150», under it protein, fat, carbs, each with its words («ещё 42 г») and a solid line of 4 px (`src/ui/Bar.tsx`). At the norm and above the line is full, the words carry the colour. No strip in the colours of the meals and no cells: the kcal of a meal stand in its own panel. Water has the same line. This overrides rule 8 for the diary.
18. **A meal has one action in sight** (the owner, 2026-12-24: seven buttons are too many). Under its foods the row «Добавить продукт», 44 px, action blue. Everything rare is behind a grey «⋯» right after the name; the whole left part of the strip opens the menu (`src/ui/menu.tsx`): a quiet line (when it was written, its protein), copy, save as a set, as yesterday, a hairline, the red «Очистить». Forms (a date, the name of a set) open under the strip, never in a sheet at the bottom: the keyboard would cover them. A menu opens on the press, not on the touch, so a finger may scroll from it; the tap that closes it presses nothing else. A meal without foods is one row with a plus, the whole row leads to «Добавить». What «Добавить» already offers is not repeated on the diary.
19. **«Последние 45 дней»** in «Итоги» (the owner, 2026-12-24, calm colours): one narrow bar for a day, 36 px high, light grey `#b9b9c4` as usual, red over, yellow under, dark without records, today only an outline. This is history over time, not a length, so it is no return of the segments. Dates under the ends, then the words with their numbers. A finger slides along the row, a white dot marks the day, the low line below names it and opens the diary; it stands there from the start with today, so nothing jumps. With fewer days the bars are wider.
20. **The foot of a form** (the owner, 2026-12-24; recipe, set, own product, page of a food): the last part of the page, on the page ground with one hairline above, rests on the bottom bar at every scroll. One line of 44 px and one wide button, 113 px in all; the page of a food has only the button, which says what it does: «Записать в ужин, 255 ккал». The line shows what the form makes so far («Порция, 300 г», kcal, Б Ж У in whole grams), or what is still to fill in, or in red why nothing was saved, and never changes its height. The button is not disabled because of a mistake: a press scrolls to the first wrong field. Messages stand above the foot (`--foot-h`). Deleting is not here, it is in «⋯» of the head. `src/ui/FormFoot.tsx`, measured with `design/tools/foot.mjs`.
21. **«После этого»:** where an amount is chosen, one phrase tells whether it fits into the day, «останется 391 ккал» or red «перебор 120 ккал», with a line of what is eaten and this food in the colour of its meal. No norm: nothing is drawn. No calories in the data: grey words, no line. `AfterThis.tsx`.

## Tokens

- **Ground:** page `#0a0a0b`, panel `#131316`, pressed `#1e1e23`, raised `#25252b`, line `#29292f`, control edge `#3a3a42` (in a tray `#4a4a54`), track of a line `#393941`.
- **Text:** main `#f3f3f5`, second `#a6a6b0`, axis `#8c8c97`. Dark ink on colour `#0a0a0b`.
- **Meaning:** action `#5b9dff`, good and income `#3ecb8b`, warning `#f5be33`, over `#ff6a60`, spent by months `#b9b9c4`.
- **Macros:** protein `#f062b0`, fat `#97c92a`, carbs `#3fcfe4`.
- **Meals:** breakfast `#f5be33`, lunch `#f0623a`, snack `#34be82`, dinner `#8b87f5`. Watch `#f2557f`, vitamins `#c58bf2`.
- **Categories:** home `#8b87f5`, food `#f2bc38`, cafe `#f0582e`, transport `#2f9bea`, health `#f2557f`, clothes `#1fc2a8`, gifts `#b45ceb`, subscriptions `#8fa3c0`.
- **Assets:** rouble `#4680f0`, dollar `#9cc2ff`, USDT `#16b08e`, bitcoin `#f0902e`, ether `#9a7ff5`.
- **Water:** `#33b1f5` (icon, line, the plus of «+250»). The sea and its waves are gone.
- **Type, Golos Text, tabular figures:** answer 52–74 (money 40–58, from 100 000 smaller, so that the limit stays beside it), panel number 23, title 24, limit beside the answer 18, control and every sum 16, text 15, label 14, note 13, axis and tab bar 12. Weights 400, 500, 600; the answer is 500.
- **Radii:** panel 16; anything pressed or filled is fully round. **Lines:** 1 px panels, 2 px mark at the goal and under the excess. Icons 1.6, tab bar 1.7.
- **Space:** page 16, between panels 10, inside 14, names 48 from the edge of a panel, target 44. Strip of a panel 44. Rows: 46 one line, 50 two lines, 52 with a line below the name, 44 a day of the week. Sums end 14 from the edge of a panel, 40 if an arrow right follows.
- **Arrows:** right 18 at the edge, down 16 right after the name (18 after a title), back and forth in the head 22.
- **320 px:** icons of tabs and of tight low lines («Траты», «Капитал») go, words stay; units («мл», «в день») stay before arrows; text of rows 14.
- **Motion:** a line grows 300 ms; the total of water counts 420 ms on a press; the arrow of a tray turns 150 ms; states 150 ms; the check of a message draws itself in 300 ms (only if something was done: `done: true` in `toast()`; an error or «ничего не было» has none); the droplet shrinks to 72 % and returns in 300 ms, a quick second press goes on from where it is. A sheet keeps its content while it fades. All off with reduced motion, the check is then simply there. Measured with `design/tools/motion.mjs`.

## States

- **Pressed:** one step lighter, nothing moves. **Focus:** 2 px `#5b9dff`, outside a button, inside in a panel, because a panel cuts what sticks out. **Disabled:** 40 %.
- **Empty:** `Ways`, a solid panel with one phrase and under it what can be done, each a row of 54 px with its reason («Поискать в интернете», «Создать свой продукт», «Быстрая запись»); a typed word goes along. The first row is the most useful one. A row that is busy stays in its place. Dashed panel and plain words only where nothing can be done. **Goal met:** a check and words, no celebration.
- **Removing or changing a limit** is red or solid and always has «Отменить» in its message.
- **Undo** never stands where the first press was, and no message may cover the button that called it. Water: the arrow back appears left of «+250» after a press and takes back only the presses of this visit; then it goes and its place is dead for a second. Older water is in the tray; after a removal the tray closes and the page returns.
- **Ways to add food:** the wide button (next meal), the bar, the row of an empty meal, «Добавить продукт» under the foods of a meal. «Как вчера» is the first line on «Добавить» while the meal is empty, one press; later it is in the «⋯» of the meal.
- **Buttons** on a screen are grey `#25252b` with a coloured plus; filled blue is only the disc in the bar.

## Bottom bar

Five drawings of one weight on a 24 grid, shown at 26. At rest an outline in second text colour; open tab: the same shape filled white, bold label. No line above, no tint.
«Добавить» is a 34 px blue disc: the most frequent action. The disc never changes, on its own screen only the label is white and bold.
