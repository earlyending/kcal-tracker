# Design brief: Tracker redesign 2 (shadcn, no generated look)

Status: approved by the owner (decisions A and A). Date: 2026-12-17. Method: zero-slop-design `define-design`.
Result: `DESIGN.md` (project root).

## Audience and primary task

- Audience: one person (the owner), on an iPhone, Home Screen PWA, often with one hand. Source: `CLAUDE.md`.
- Primary task: log food in the diary fast and read how many kcal and macros remain today. Source: `docs/SPEC.md`.
- Secondary tasks: look at weekly and monthly statistics, weight, profile norms, data backup.

## References

| Reference | Function to use | Source |
|---|---|---|
| shadcn/ui, theme Zinc, dark mode | Tokens, component shapes, borders, radius, states | Owner instruction 2026-12-17 ("снова Shadcn") |
| iOS system screens (Settings, Health) | Grouped lists, tab bar, safe areas, 44 px targets | `docs/ARCHITECTURE.md`, iOS PWA section |

## Selections to keep (owner decisions)

1. Dark theme only. Source: earlier redesign, owner approved.
2. Zinc neutral scale. Source: owner, 2026-12-17.
3. A small dark-blue tint as the accent. Source: owner, 2026-12-17 ("Zinc с тёмно-синим акцентом, небольшой оттенок"). The amount of blue is unresolved (see below).
4. Inter font, shipped with the app (offline). Source: phase 6 redesign.
5. lucide icons. Source: current code.
6. Macro colours: protein blue, fat orange, carbs green. They are validated with the dataviz validator. Source: `src/index.css`.
7. All accessibility work of phase 7: 44 px targets, contrast 4.5:1, reduced motion, safe areas.
8. Screen structure and all functions stay the same. Only the look changes.

## Selections to prevent (the "generated look")

Found in the current interface (screenshots 2026-12-17, 390x844, dark):

1. Radial blue glow at the top of each page (`body` background).
2. Gradient fill and coloured glow shadow on primary buttons.
3. Frosted glass (`backdrop-filter`) on the floating bottom bar, menus and toasts.
4. "Duotone" icons (icons with a tinted fill).
5. Coloured rounded squares behind icons (meal icons, quick links, water, profile avatar).
6. Large corner radius on all cards (18 px) and card "top highlight" inner shadow.
7. Gradient card for the day summary and the stats summary.
8. Floating pill-shaped bottom bar with a separate filled "+" button that has a glow.
9. Too many accent colours on one screen (yellow, amber, teal, violet, blue) with no data function.

Rule: a colour must show data (macro, status) or the one primary action. Decoration gets no colour.

## Owner decisions (2026-12-17)

1. Primary button colour: **A**, shadcn standard (near-white button, dark text). Blue only for focus, active tab, links and charts.
2. Bottom bar: **A**, flat full-width bar with a top hairline (iOS tab bar).

## Unresolved

1. Exact blue tint after the owner sees it on the iPhone.

## Values

Final token values live only in `DESIGN.md` (YAML) and `src/index.css` (`@theme`). Card `#18181B` with border `#27272A` on page `#09090B`; primary `#E4E4E7` with text `#18181B`; input border `#66666F` (3.5:1); radius 10 px controls, 12 px cards; no shadows.
