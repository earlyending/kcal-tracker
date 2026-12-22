---
version: alpha
name: Tracker
description: Dark iPhone PWA for a food diary. shadcn/ui Zinc with a small dark-blue accent. Colour shows data or the primary action only.
x-zsd:
  profile: "0.1"
  kind: project
  source:
    method: hybrid
    paths:
      - docs/design-brief.md
      - src/index.css
      - src/ui/buttonVariants.ts
      - src/ui/controls.tsx
    date: 2026-12-17
  review:
    status: draft
  intent:
    audience: One person on an iPhone. The app is on the Home Screen and is often used with one hand.
    primary-task: Log food in the diary and read the kcal and macros that remain today.
    character: shadcn/ui Zinc dark. Flat surfaces, hairline borders, one near-white primary action, a dark-blue accent, one colour per section.
    density: comfortable
    theme: dark
    references:
      - shadcn/ui Zinc theme, dark mode (tokens, components, radius, states)
      - iOS tab bar and grouped lists (safe areas, 44 px targets)
  preferences:
    must-use:
      - Near-white primary button with dark text (owner decision A, 2026-12-17).
      - Flat full-width bottom tab bar with a top hairline (owner decision A, 2026-12-17).
      - Blue for the focus ring, the active tab, links and chart series.
      - One fixed category colour per section on a flat tinted icon tile (owner request 2026-12-17, "добавь больше цветов").
      - Macro colours only for protein, fat and carbs data.
      - Visible text labels for controls; 44 px touch targets.
    must-avoid:
      - Gradients on surfaces, buttons or the page background.
      - Glow shadows, coloured shadows and drop shadows on cards.
      - Frosted glass (background blur).
      - Icons with a tinted fill.
      - "Random colours. A section always keeps its one category colour."
    preserve:
      - Dark theme only.
      - Zinc neutral scale.
      - Inter Variable font, shipped with the app.
      - lucide icons.
      - Macro hues validated with the dataviz validator.
      - Phase 7 accessibility (contrast, targets, reduced motion, safe areas).
  implementation:
    token-source: src/index.css
    component-sources:
      - src/ui/button.tsx
      - src/ui/buttonVariants.ts
      - src/ui/controls.tsx
      - src/ui/dialog.tsx
      - src/ui/menu.tsx
      - src/ui/Toast.tsx
      - src/app/BottomNav.tsx
      - src/ui/IconTile.tsx
      - src/ui/tones.ts
    style-sources:
      - src/index.css
    font-assets:
      - "@fontsource-variable/inter (cyrillic and latin woff2)"
    image-assets: []
    icon-assets:
      - lucide-react
  unresolved:
    - Exact blue tint after the owner sees it on the iPhone.
  layout:
    content-max: 512px
    viewport-min: 320px
    tab-bar-height: 56px
  border:
    width-default: 1px
    color-default: "{colors.border}"
  motion:
    duration-fast: 150ms
    easing-standard: ease-out
  accessibility:
    target-min: "{spacing.control-height}"
    focus-width: 2px
    focus-offset: 2px
    focus-color: "{colors.ring}"
colors:
  background: "#09090B"
  on-background: "#FAFAFA"
  surface: "#1C1C20"
  on-surface: "#FAFAFA"
  surface-muted: "#2C2C31"
  on-surface-muted: "#A1A1AA"
  border: "#2F2F35"
  input: "#6A6A73"
  primary: "#E4E4E7"
  primary-hover: "#D4D4D8"
  on-primary: "#18181B"
  accent: "#8AA0E0"
  ring: "#8AA0E0"
  chart: "#6B86D6"
  income: "#27A983"
  protein: "#5B9CF5"
  fat: "#D08528"
  carbs: "#27A983"
  error: "#F87171"
  on-error: "#09090B"
  success: "#4ADE80"
  warning: "#FBBF24"
  category-amber: "#FCD34D"
  category-orange: "#FDBA74"
  category-indigo: "#A5B4FC"
  category-emerald: "#6EE7B7"
  category-sky: "#7DD3FC"
  category-violet: "#C4B5FD"
  category-rose: "#FDA4AF"
typography:
  headline-lg:
    fontFamily: "Inter Variable, -apple-system, system-ui, sans-serif"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Inter Variable, -apple-system, system-ui, sans-serif"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0px
  numeral-lg:
    fontFamily: "Inter Variable, -apple-system, system-ui, sans-serif"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1
    letterSpacing: -1px
  body-md:
    fontFamily: "Inter Variable, -apple-system, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter Variable, -apple-system, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter Variable, -apple-system, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter Variable, -apple-system, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  section: 32px
  control-height: 44px
rounded:
  none: 0px
  sm: 12px
  md: 18px
  lg: 26px
  full: 9999px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.lg}"
    height: "{spacing.control-height}"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.lg}"
    height: "{spacing.control-height}"
  button-secondary:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.lg}"
    height: "{spacing.control-height}"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.lg}"
    height: "{spacing.control-height}"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
    typography: "{typography.body-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.md}"
    height: 48px
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
  tab-bar:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-surface-muted}"
    typography: "{typography.label-sm}"
    height: 56px
  tab-bar-active:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-background}"
    typography: "{typography.label-sm}"
    height: 56px
  macro-protein:
    backgroundColor: "{colors.protein}"
    rounded: "{rounded.full}"
  macro-fat:
    backgroundColor: "{colors.fat}"
    rounded: "{rounded.full}"
  macro-carbs:
    backgroundColor: "{colors.carbs}"
    rounded: "{rounded.full}"
  chart-kcal:
    backgroundColor: "{colors.chart}"
    rounded: "{rounded.full}"
  chart-income:
    backgroundColor: "{colors.income}"
    rounded: "{rounded.full}"
  divider:
    backgroundColor: "{colors.border}"
  input-border:
    backgroundColor: "{colors.input}"
  focus-ring:
    backgroundColor: "{colors.ring}"
  link:
    textColor: "{colors.accent}"
    typography: "{typography.label-md}"
  status-success:
    textColor: "{colors.success}"
    typography: "{typography.body-sm}"
  status-warning:
    textColor: "{colors.warning}"
    typography: "{typography.body-sm}"
  badge-error:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  icon-tile-amber:
    textColor: "{colors.category-amber}"
    rounded: "{rounded.sm}"
    size: 36px
  icon-tile-orange:
    textColor: "{colors.category-orange}"
    rounded: "{rounded.sm}"
    size: 36px
  icon-tile-indigo:
    textColor: "{colors.category-indigo}"
    rounded: "{rounded.sm}"
    size: 36px
  icon-tile-emerald:
    textColor: "{colors.category-emerald}"
    rounded: "{rounded.sm}"
    size: 36px
  icon-tile-sky:
    textColor: "{colors.category-sky}"
    rounded: "{rounded.sm}"
    size: 36px
  icon-tile-violet:
    textColor: "{colors.category-violet}"
    rounded: "{rounded.sm}"
    size: 36px
  icon-tile-rose:
    textColor: "{colors.category-rose}"
    rounded: "{rounded.sm}"
    size: 36px
  icon-tile-blue:
    textColor: "{colors.accent}"
    rounded: "{rounded.sm}"
    size: 36px
  alert-error:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
---

# Tracker

## Overview

Tracker is a food diary for one person on an iPhone.
The look is shadcn/ui Zinc dark with a small dark-blue accent.
Colour shows data, the one primary action and the section of an item.

### Implementation

Read the paths in `x-zsd.implementation` before UI changes.
Tokens live in `src/index.css` (`@theme`). Keep that file and this file the same.
Reuse `Button`, `Card`, `Segmented`, `TextInput`, `ProgressBar` and the dialog, menu and toast parts.

## Colors

- `background`: Use for the page, the tab bar and inputs.
- `on-background`: Use for text on the page.
- `surface`: Use for cards, menus, dialogs and toasts.
- `surface-muted`: Use for secondary buttons, the selected segment and progress tracks.
- `on-surface-muted`: Use for secondary text, units and inactive tabs.
- `border`: Use for card borders, dividers and the tab bar top line.
- `input`: Use for input and outline button borders.
- `primary`: Use for the one primary action on a screen. Text on it is `on-primary`.
- `accent`: Use for links, the active tab icon and inline actions. Do not fill large areas with it.
- `ring`: Use for keyboard focus and focused inputs.
- `chart`: Use for the kcal series in charts and the kcal ring.
- `income`: Use only for earnings next to spending (`chart`) in the money chart.
- `protein`, `fat`, `carbs`: Use only for macro data (dots, bars, chart series). Text near them stays `on-surface`.
- `on-error`: Use for text on an `error` badge.
- `category-amber`, `category-orange`, `category-indigo`, `category-emerald`, `category-sky`, `category-violet`, `category-rose`: Use only as the icon colour of an icon tile. The tile fill is the same hue at 15% opacity.
- `error`, `success`, `warning`: Use for status text and status icons. Show status with an icon and a word too.

## Typography

- `headline-lg`: Use for the page title. One per screen.
- `headline-md`: Use for card titles and dialog titles.
- `numeral-lg`: Use for the main number of a card (kcal left, average kcal). Use tabular figures.
- `body-md`: Use for list rows, input text and descriptions.
- `body-sm`: Use for helper text, secondary rows and formulas.
- `label-md`: Use for button text and field labels. Use sentence case.
- `label-sm`: Use for tab bar labels and small captions. Do not use all caps.

Keep inputs at 16 px so iOS does not zoom.

## Layout

Center content within `x-zsd.layout.content-max`. Use `lg` for page side padding.
Use `md` between cards and `xl` above a new group of cards.

Use `lg` inside cards. Use `sm` between a value and its caption.
Add safe area insets on all sides. Keep the page clear of the tab bar.

### Responsive behavior

The app is for a phone in portrait mode. Support `x-zsd.layout.viewport-min` without horizontal scrolling.
Wrap long food names. Do not cut numbers.

## Elevation & Depth

Use two levels: `background` for the page and `surface` with a `border` line for cards.
Menus, dialogs and toasts use `surface` with a `border` line and a dark overlay for dialogs.
Do not use shadows, glows, blur or gradients.

## Shapes

- `sm`: Use for menu rows.
- `md`: Use for option tiles and calendar days.
- `lg`: Use for cards, menus, dialogs and toasts.
- `full`: Use for buttons, inputs, segmented controls, chips, progress bars, dots and the kcal ring. Capsule controls follow iOS 26 and macOS (owner request 2026-12-17).

## Components

### Button

Use `button-primary` for the main action of a screen or card. Use one per group.
Use `button-secondary` or `button-outline` for other actions. Use a ghost button for icon actions.

On press, darken the fill to `button-primary-hover`. Do not scale or move the button.
Disabled buttons use 50% opacity and do not respond.

### Input

Use `input` with a visible label above it.
On focus, set the border to `ring`. For an invalid value, set the border to `error` and show the message below.

### Card

Use `card` for one group of related data with an optional `headline-md` title.
A card title can start with an icon tile that shows the section.

### Tab bar

Use `tab-bar` for the full-width bottom bar. It has a `border` top line and the bottom safe area below it.
Each tab has an icon and a `label-sm` label. The active tab uses `tab-bar-active` and `accent` for the icon.
The Add tab is a normal tab. It has no filled circle.

### Segmented control

Use a `surface-muted` track and a `background` thumb for the selected item. Do not add shadows.

### Alert

Use `alert-error` and the warning variant for problems. Show an icon, a title and the next action.

### Icon tile

Use `icon-tile-*` to show the section of a row or card. Use `src/ui/IconTile.tsx`.

Use one fixed colour per section. Meals: breakfast amber, lunch orange, dinner indigo, snack emerald.
Other sections: water sky, activity rose, sets violet, own products violet, recipes orange, store products sky, local foods emerald.
Profile links: data blue, Apple Watch rose, norms amber, backup emerald, about violet. Money: emerald. Do not add a gradient, a shadow or a filled icon.

### Macro

Use `macro-protein`, `macro-fat` and `macro-carbs` for 8 px dots, progress fills and chart series of each macro.

### Chart

Use `chart-kcal` for the kcal ring, kcal bars and the weight line. Grid lines use `divider`.
In the money chart, spending uses `chart-kcal` and earnings use `chart-income`. Show a legend. The month not chosen has 50% opacity.

### Divider

Use `divider` for 1 px lines between list rows and card parts.

### Focus

Use `focus-ring` for the 2 px keyboard focus outline and the focused input border. Use `input-border` for idle input borders.

### Link

Use `link` for text actions inside cards, for example "Свой объём".

### Status

Use `status-success` and `status-warning` for status text next to an icon.

### Badge

Use `badge-error` for a small count or "over" label on the error colour.

## Do's and Don'ts

- Do use tokens from `src/index.css` for all colours.
- Do give colour only to data and the primary action.
- Do use tabular figures for numbers in lists and cards.
- Do not add gradients, glows, coloured shadows or background blur.
- Do not change the colour of a section from screen to screen.
- Do not use more than one primary button in a group.
- Do not use colour as the only status signal.
- Do not use all caps for labels.

## Motion

Use `x-zsd.motion.duration-fast` with `x-zsd.motion.easing-standard` for state changes.
Do not animate page entry. With reduced motion, change states immediately.

## Iconography

Use lucide icons at 20 px in lists and 24 px in the tab bar, stroke width 1.75.
Icons are `on-surface-muted`, a category colour in an icon tile, or `accent` for the active tab. Give icon-only buttons an accessible name.

## Accessibility

Keep text contrast at 4.5:1 or more on `background` and `surface`.
Keep touch targets at `x-zsd.accessibility.target-min` or more.
Use `x-zsd.accessibility.focus-width`, `focus-offset` and `focus-color` for keyboard focus.
Support reduced motion and iOS safe areas.
