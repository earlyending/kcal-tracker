# Round 6, forms: exact specification (proposals 1, 2, 3, 5 of sites.md)

Sizes are named only where they differ from DESIGN.md. «As now» means: do not touch.

## 3 and 5. `Ways`: one phrase, under it what can be done

`src/ui/Ways.tsx` is right as it is: solid `Panel`, `PanelStrip` with the phrase, rows of 54 px (icon, name, small reason, arrow right).
At 320 px the reason may take two lines, the row grows, nothing is cut. A dashed `EmptyPanel` stays only where nothing can be done («Продукт не найден»).

**«Добавить», a word is typed.** Order: found foods, internet results, `Ways`. It appears only when `foods` are loaded, otherwise it lies for a moment.
- Title: «На телефоне не нашлось»; with found foods «Нет нужного?»; the internet is empty too: «Не нашлось и в интернете».
- Hint «короче: «сырн»» only if the short word really finds something. It is words, not a button.
- Rows: «Поискать в интернете» / «в Open Food Facts, нужна сеть»; «Создать свой продукт» / «название уже вписано»; «Быстрая запись» / «только калории, название уже вписано».
- The word goes trimmed, first letter capital, into «Название» or «Что это». Only digits, 8 or more: `&barcode=` of the new product, reason «штрихкод уже вписан»; the quick entry then gets no name and says «только калории».
- **While searching the row must stay in its place**, disabled, reason «Ищу…» (`role="status"`). Now it goes at once, «Создать свой продукт» slides under the finger and a double press opens it.
- Found: `OffResults` stands above `Ways`, the internet row goes until the word changes. Found nothing: no panel of its own, only the title above.
- Error: the row stays, title «Поискать ещё раз», its reason is the message in red (`role="alert"`); no separate red line above, so nothing moves.
- The press on the internet row and the key «Искать» of the keyboard take the focus off the field: the keyboard goes, the rows are seen. The key starts no search in the internet.

**Empty lists.** While the list is empty the `WideButton` goes, the first row is it. With one item the button is back.
- «Мои продукты»: «Своих продуктов пока нет»; «Новый продукт» / «КБЖУ вручную или по скриншоту из приложения магазина»; «Сканировать штрихкод» / «данные найдутся в Open Food Facts, нужна сеть».
- Its search finds nothing: `Ways` «Среди своих такого нет», one row «Создать свой продукт» / «название уже вписано», the word goes along.
- «Рецепты»: «Своих рецептов пока нет»; «Новый рецепт» / «соберите блюдо из продуктов, КБЖУ посчитаются сами». «Готовые» and their text below as now.
- «Наборы»: «Наборов пока нет»; «Собрать из записанного приёма» / «в дневнике нажмите на его название, затем «Сохранить как набор»»; «Новый набор» / «несколько продуктов, которые записываются одним нажатием». Both icons in the colour `dinner`: green means «good».

**Where the buttons went:** «Искать в Open Food Facts» and «Создать свой продукт» are rows. «Быстрая запись» is new here and stays in the grid of ways without a word. Calendar, meal, scanner, usual food, favourites, recent: as now.

## 1. Product page

1. Head as now: back, star, «⋯», the whole name (24 px, as many lines as it needs, `overflow-wrap: anywhere`), brand and barcode, the warning about odd data.
2. One `Panel` of two parts with a hairline between them.
   - Units and the choice of a portion as now, only if there are several; then `AmountRow`, «≈ 170 г» for portions and ml, `MacroTrio`.
   - «После этого» at the left, «останется 391 ккал» at the right (15 px, bold), under it `PartsBar size="parts"`: eaten (`spent`), this food (colour of the meal), goal. It is the block of `DishTray`: take it out into `amountParts.tsx` as `AfterThis`, both use it.
3. `MealChoice`. The bar above takes the colour of the chosen meal at once.
4. The table as now, the empty corner of its head says «Пищевая ценность» (14 px, 600). Not «Состав»: on a recipe this is the name of its foods. Vitamins, foods of a recipe, the row with the copy or the change, the source: as now.
5. The fixed bottom (part 2) without sums: `DayNote` if it is another day (without its lower margin), `WideButton` with the plus: «Записать в ужин, 255 ккал». The same words in `DishTray`.

States:
- **320 px:** amount and kcal stay in one line (now kcal falls to the next one): gap 6, field 76 with `pl-2 pr-7` and the unit at `right-3`, number 18. The row «Сделать своим, чтобы поправить» is cut there: write «Сделать свою копию».
- **No kcal in the data:** «—» in the row; instead of «После этого» the grey line «Калорий в данных нет, остаток дня не посчитать.» without a bar; the button «Записать в ужин».
- **Over the norm:** «перебор 120 ккал» in red, the bar goes on after the mark (rule 5). Exactly the norm: «останется 0 ккал».
- **No norm (no profile):** the second part is not drawn, nor its hairline. Wait for the norms together with the food before the first drawing, so that nothing jumps.
- **Empty or 0:** the button «Записать в ужин» stays active; a press paints the field, writes «Укажите количество больше нуля» under it and scrolls to it. **Saving:** the button is disabled, then the diary of that day.

No button moves: star, «⋯» (change, copy, delete), units, steps, meal, row of the copy, «Записать».

## 2. The fixed bottom of a form: `src/ui/FormFoot.tsx`

**Look.** The last child of the page, as wide as the screen, page ground, one hairline above, no blur and no shadow. 8 px, the line of the sum 44 px, 8, `WideButton icon={Check}`, 8: 113 px in all.
Sum: `FootSum` as already written: the name (13 px, grey, `truncate`) above the kcal (23 px), at the right «Б 29 Ж 13 У 63» with coloured letters, whole grams; no data: «—». It fits 320 px with three digits each.
**Place.** `sticky -bottom-6 -mb-6 -mx-4 px-4 z-10 bg-bg border-t border-border`: measured at 390 and 320, it stands exactly on the bottom bar at every scroll, 10 px after the last block at the end. The present `bottom: -0.25rem` leaves 20 px under the button where rows show through.
**The last field is never covered:** the foot is in the flow, at the end of the page it stands after the last block. Besides `:root:has([data-foot]) { --foot-h: 5.5rem }`, with sums `7rem`; `#page-scroll` gets `scroll-padding-bottom: calc(var(--nav-space) + var(--foot-h, 0px))`; `Toast` and `UpdateBanner` stand at `calc(var(--nav-space) + var(--foot-h, 0px) + 0.5rem)`, otherwise they cover the button.
**Keyboard:** do nothing. The iPhone lays it over the page, so the foot and the bottom bar stay under it and take no room; after «Готово» they are there. No `visualViewport`, no hiding on focus: a foot that moves runs away from the finger. While typing the kcal of the row itself answer. Screens lower than 480 px (phone on its side): `position: static`.
**The 44 px of the sum never change their height.** What stands there, the first that fits:
1. After a press with an error, in red, up to two lines, `role="alert"`: «Не сохранено. Укажите название» (the text of the first wrong field from the top; for a food «Рис: вес больше 0»). The field gets its red border and text as now, the page scrolls it to the middle, no focus by itself. Corrected: the sum returns.
2. The sum. 3. If there is nothing to count, grey words (below).

The button is never disabled because of an error, only while saving (`useOnce`). Same words for creating and editing.

**Recipe.** Sum: «Порция, 300 г», without portions «На 100 г». Without foods: «Добавьте продукты, калории посчитаются сами». `computeRecipe` failed: its own text (now the save is silent). Button «Сохранить рецепт».
1. Name: a field on the page without a panel, placeholder «Название рецепта», label «Название» for screen readers.
2. `Panel` «Состав», note «вес сырой, как кладёте»: rows as now, last the search «Добавить продукт» with a blue plus instead of the magnifier. It stays a field, not a button: one press less and the keyboard opens for sure.
3. `Panel`: «Вес готового» with a field of 104 and «Порций» with a field of 64 in one line, names at the left of the fields; at 320 px two lines, fields at the right edge. Errors under the line, the text about the pot as now.
4. `Panel` with a closed `Fold` «Итого», hint «на 100 г и всё блюдо»: the table as now, all its rows.

**Set.** Sum: «Весь набор» with kcal and macros (`sumEntries`); it leaves the strip «Состав». Without foods the same words as in the recipe. Button «Сохранить набор».
1. Name as in the recipe, «Название набора». 2. «Состав» as above, without the note; quick entries as now.
3. `Pill` «Сохранить и записать в ужин» (the meal the owner came with). It was «Сохранить и добавить в дневник». 4. The text about present values as now.
Editing: «Удалить набор» goes into «⋯» of the head (`Menu` «Действия с набором»), red, with «Отменить» in its message as now.

**Own product.** Sum: «На 100 г», also when a portion is typed: this is the recalculation. Calories do not fit the macros: the name turns into the yellow «Проверьте калории»; the `Warning` stays under the numbers.
Not filled yet: «Осталось вписать название и калории», «… название», «… калории»; another wrong field: «Проверьте цифры». Button «Сохранить продукт».
Panels, reading of a photo, text to paste, the choice of 100 g or a portion, package: as now, same order. A filled name from the search looks like a typed one.
Editing: «Удалить продукт» goes into «⋯» of the head (`Menu` «Действия с продуктом»), above it the quiet `MenuNote` «Записи в дневнике не изменятся».

**DESIGN.md gets:** rule 20 (the fixed bottom: sum and one button, 113 px, never moves, messages stand above it) and in States «Empty: `Ways`, a phrase and rows; dashed only if nothing can be done».
