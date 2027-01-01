# Year picker: web and app

Goal: go back to 2026 (any year since the opening month) by picking it from a list. No year arrows.

## Shared rules

- Years: `yearOf(opening_date)` to `yearOf(current month + 11)` (the web's `planilhaSpan` upper bound). Newest first.
- Month opened on pick: current year opens the current month; any other year opens `YYYY-01`, clamped to the opening month. Same as the web's `goToYear`.
- One year only: no picker, screen unchanged.
- Trigger shows the year only (`2026`) plus a chevron. Options are plain years.

## Web (`/mes`, `Lançamentos`)

| Question | Decision | Why |
|---|---|---|
| Modes | Lista and Tabela | One control that does not appear and disappear with the toggle. |
| Place | Right after the `Lançamentos` title, same group, at 375 and 1440; only with the section open | Where the owner asked; a collapsed section would show no effect. |
| 375 width | Below `lg`, `Como funciona?` moves to its own line under Lista/Tabela; at `lg` it stays | Title, year, help and collapse do not fit in about 311 px. |
| Component | shadcn `Select`; the Toolbar year `Switcher` is removed | Already the design system. |
| Accessible name | `Ano dos lançamentos` (value is read by the select) | Says what the year controls. |
| Scrolling Tabela | Trigger follows the year of the first month in view; `?m=` does not change | Keeps today's SOL-307 behavior. |
| Keyboard | Select default: Enter/Space opens, arrows, Enter picks, Esc closes, focus returns | Nothing custom. |

Lista shows the year of the page month. Picking changes the page month (`?m=`).

## App (iOS and Android)

| Question | Decision | Why |
|---|---|---|
| Place | In `MonthSwitcher`'s pill: `‹ [novembro] [2026 ⌄] ›` | The month at the top drives the whole screen; `Lançamentos` is a card far below it. No duplicated year, no extra row. |
| Month tap | Unchanged: goes back to the current month | No extra tap on today's flow. |
| Screens | Mês and Relatório. Not the cofrinho goal month field | Those are the screens that browse history. Pass `openingDate` to enable; without it the switcher is unchanged. |
| `Lançamentos` card and `/transactions` | No new control; they follow the shared month | One place to change time. |
| Component | RNR `Select` (`src/shared/ui/select.tsx`); `PortalHost` already mounted | No new dependency. |
| iOS vs Android | Same UI. iOS uses `FullWindowOverlay` (already in the primitive); Android back closes the list | Nothing platform-specific to write. |
| Targets | 44 pt iOS; 48 dp Android via `hitSlop` | Platform minimums. |
| Feedback | `Haptics.selectionAsync` when the month changes (existing `change()`) | Same as the arrows. |
| Dark mode | Theme tokens only (`bg-card`, `text-foreground`, `bg-popover`) | Nothing extra. |
| Screen reader | Trigger: `Ano, 2026`, hint `Escolher o ano`; option: `2026`, selected state announced. Month button keeps `novembro de 2026` to assistive tech | Month label alone stays complete. |

## Acceptance criteria

1. Opening month in 2026, today in 2027: both platforms show the trigger; options are `2027`, `2026`.
2. Only one year in range: no trigger; web header and app pill look as today.
3. Picking 2026 opens January 2026, or the opening month if later.
4. Picking the current year opens the current month.
5. Web Tabela: picking a year places that month even if `?m=` already equals it (user had scrolled away).
6. Web Tabela: scrolling across December/January updates the trigger; the URL does not change.
7. Web Lista: picking a year updates the page month and the list.
8. Web at 375 and 1440: no clipping and no horizontal page scroll; trigger height at least 44 px.
9. Web: the year control works by keyboard only and is named `Ano dos lançamentos`; no year arrows remain.
10. App: picking a year on Mês updates every card and `/transactions`; Relatório follows the same shared month it uses today.
11. App: tapping the month name still returns to the current month in one tap.
12. App at 375 pt with `fevereiro`: pill fits on one line.
13. App: VoiceOver and TalkBack read the labels above; Android back closes the list without leaving the screen.
14. App: cofrinho goal month field has no year trigger.

## Risks

- Web: the year state lives inside `Planilha`; the header needs it lifted (pick callback plus scroll-reported year). Setting `?m=` alone breaks criterion 5.
- App: the month arrows have no bounds today, so they can leave the picker's range. Out of scope; the trigger still shows the shown month's year.
- App: `Select` inside the pill and TalkBack/back behavior need a device check on both platforms.
