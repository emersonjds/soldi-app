# SOLM-68 — Mês home to Stitch fidelity

Brief: `docs/specs/2026-12-04-stitch-screens.md` §1.2–1.4, §2.0, §2.1a (order, strings, mock, interactions), §2.1 Shared components, §3.1 (hooks, keys), §3.2, §3.5 item 2. Frame: `docs/design/stitch/mes-mobile-home.png` (+ `.html`). Strings are not repeated here: use §2.1a verbatim. Mês reads **real** data; fixtures are imported by tests only.

## Acceptance

- [ ] §2.1a "Acceptance" (6 items) verbatim.
- [ ] Each card loads (card-height `Skeleton`) and fails on its own: inline `ErrorState variant="card-inline"` + "Tentar de novo" refetches only that query; the other cards stay.
- [ ] Pull-to-refresh refetches every query on the screen and keeps the content (native `RefreshControl`).
- [ ] Próximos meses tile tap: sets the shared month, scrolls to top, `Haptics.selectionAsync()`.
- [ ] Every money figure is a Decimal string until `formatBRL`/`Money`; every derived figure (split, %, lowest day, threshold) is computed in integer cents (`cents`/`fromCents` in `src/shared/lib/tier.ts`).

## Data

| Hook | Endpoint → type (`schema.d.ts`) | Key (§3.1) | Copy from (web `../soldi-web/web/src/…`) |
|---|---|---|---|
| `useMonth(month)` (exists) | `GET /api/months/{month}` → `MonthView` | `["month", month]` | — |
| `useTransactions(month, categoryId?)` | `GET /api/transactions?month&category_id` → `Transaction[]` | `["transactions", month, categoryId ?? null]` | `entities/transaction/transaction-queries.ts` `transactionsQuery` |
| `useForecast()` | `GET /api/forecast` → `Forecast { today, days: ForecastDay[] }` | `["forecast"]`, `staleTime` 5 min | `entities/forecast/forecast-query.ts` |
| `useCategoryReport(month)` | `GET /api/reports/categories?month` → `CategoryReport` | `["report", "categories", month]` | `entities/report/report-query.ts` (that hook only) |
| `useCofrinhos(month)` | `GET /api/cofrinhos?month` → `Cofrinhos { total_saved, items: Cofrinho[] }` | `["cofrinhos", month]` | `entities/cofrinho/cofrinho-queries.ts` (that hook only) |
| `useSettings()` (exists) | `GET /api/settings` → `Settings` (tier bounds) | `["settings"]` | — |
| `useSession()` (exists) | `User.name` for "Olá, {first word}" | `["session"]` | — |

Mobile model for every new hook: `src/entities/month/model.ts` + `model.test.tsx` (`jest.spyOn(api, "GET")`, `createWrapper()`).

Invalidation (§3.1 "refresh() add ["forecast"]"): `src/entities/transaction/model.ts` `useCreateTransaction` invalidates `["month"]`, `["transactions"]`, `["report"]`, `["cofrinhos"]`, `["forecast"]` (web `transaction-queries.ts` `refresh` + forecast); `src/entities/bill/model.ts` `refresh` adds `["transactions"]` (a payment is a transaction, web `bill-queries.ts`) and `["forecast"]`. `patchRow` stays on `["month"]` only.

**Where every figure comes from (no invented money rule):**

| Figure | Source |
|---|---|
| Saldo hoje / Fechou o mês com + tier | API `balance_today`, `balance_today_tier`; label "Fechou o mês com" when `month < todayISO().slice(0, 7)` |
| Entradas / Saídas / Projetado + tier | API `totals.income`, `totals.spent`, `projected_balance`, `projected_tier` |
| Alert day + balance | client: port `forecastAlert` (web `entities/month/forecast-alert.ts`, that function only): first `days[]` with `is_today \|\| is_future` and `projected_tier === "red"`; shows `firstRed.date` / `firstRed.balance`. Past month → none |
| Para onde foi a entrada | client: port `splitOf` (web `entities/month/split.ts` + `split.test.ts`) from `totals`, cents; `null` (no entrada) → bar hidden. Legend % = `wholeShare(segmentCents, totalCents)` whole percent (port web `shared/lib/percent.ts`) |
| Day grouping, last 3 days | client: `groupByDay(transactions)` by `date`, newest first; `recentDays(groups, today)` = the 3 newest groups dated ≤ today, or the 3 oldest when none is (future month) |
| Day balance pill | API `MonthView.days[date].projected_tier` (web `widgets/ledger/ledger.tsx` uses `projected_*`) |
| Next-threshold sentence | client: `nextTierDown(tier, bounds)` from `Settings`: green→`tier_green`/light_green, light_green→`tier_yellow`/yellow, yellow→`tier_zero`/light_red, light_red→`tier_red`/red, red→`null` (sentence ends after the first part). Same bounds as `tierOf` |
| Próximos meses tiles | client: port `monthsAhead(forecast, 12)` (web `entities/forecast/months-ahead.ts` + test, that function only); `low === null` (before opening date) → tile with month only; first `lowest === "red"` tile gets the Crítico border |
| Para onde vai % / bar | API `CategoryShare.pct` (display via `formatPct`, never recomputed); top 4 of `spending` by `cents(amount)` desc |
| Economia | API `total_saved`; `items[0..1]` in API order, `balance` "de" `target` · `progress_pct` (no target → balance only) |

## Kit (`src/shared/ui`, Tamagui first)

| Component | Props | Built on / copy |
|---|---|---|
| `ListRow` | `icon`, `color`, `title`, `caption?`, `trailing?: ReactNode`, `muted?`, `tint?: "overdue"` | Tamagui `ListItem` (`icon`, `title`, `subTitle`, `iconAfter`) with `CategoryIcon size={40}`; layout from `BillRow` in `src/widgets/bill-list/ui.tsx` L33–70 |
| `DayHeader` | `label`, `tier?: Tier` | copy `section-header.tsx`; opaque `background` bg (sticky); compact `TierPill` |
| `AlertBanner` | `text`, `linkLabel`, `onLinkPress` | copy `card.tsx` `overdue` tint; lucide `TriangleAlert`; link ≥ 44 pt (`hitSlop`) |
| `ThermometerStrip` | `tier: Tier` | copy `tier-pill.tsx` `TOKEN` map; 5 segments `TIER_ORDER`, words under, current taller + "Hoje" marker; a11y "Termômetro: faixa {label}" |
| `StackedBar` | `segments: StackedSegment[]` (`{ label, amount, tone: "bills" \| "saved" \| "free" }`, type exported here, `split.ts` imports it) | copy web `shared/ui/split-bar.tsx`; widths `flexGrow = cents(amount)`; tones `primary` / `cat-11` / `muted`+border |
| `ProgressBar` | `value: string` (pct), `tone?: "brand" \| "income"` | Tamagui `Progress` + `Progress.Indicator`, `max={100}`, `value={Number(value)}` (display only), 6 pt |

Skipped (YAGNI): `ThermometerStrip` preview mode (SOLM-40), `AlertBanner` warning (SOLM-34), `ProgressBar` tier tone/label, `ListRow` swipe/press (SOLM-33).

## Widget `src/widgets/month-overview`

Web model `../soldi-web/web/src/widgets/month-overview/month-overview.tsx`. One file per card, each owns its query, skeleton and inline retry:

- `ui.tsx` `MonthOverview`: `ScrollView` + `RefreshControl`, `ScreenHeader` ("Olá, {first name}", no avatar), `MonthSwitcher`, cards in §2.1a order; `onPickMonth` = `setMonth` + `scrollRef.scrollTo({ y: 0 })` + selection haptic.
- `hero-card.tsx` (hero + strip card + `AlertBanner` + `StackedBar`; `useMonth` failing → one inline retry here, and the month-backed cards below are not rendered).
- `bills-card.tsx`: `bills_of_month` sorted by `due_date`, chips Todas / A pagar (`!paid`) / Pagas, max 5, caption counts over all rows; row = `ListRow` + `BillPayPill`/`PayAmountSheet` from `src/features/pay-bill/ui.tsx`; overdue → `tint="overdue"`, clock icon caption; `is_card` → caption "Fatura · vence dia …", amount only.
- `thermometer-card.tsx` (`useMonth` + `useSettings`; not rendered for a past month).
- `transactions-card.tsx` (`useTransactions(month)`; empty → `EmptyState variant="card-inline"`).
- `months-ahead-card.tsx` (horizontal `ScrollView`, 12 tiles, bounded), `spending-card.tsx` (not rendered when `spending` is empty), `savings-card.tsx` (whole card pressable).

`TransactionRow` lives in `src/entities/transaction/ui.tsx` (entity UI, precedent `src/entities/category/ui.tsx`) so the Mês card and the `/transactions` list share it without a sideways widget import.

## Screens

- `src/app/(tabs)/month.tsx` → `<MonthOverview />` only (route file, no logic).
- `src/app/transactions.tsx`: reads `useLocalSearchParams<{ day?: string; categoryId?: string }>()`, renders `TransactionList` from new `src/widgets/transaction-list/ui.tsx` (shared month, `useTransactions(month, categoryId)` + client `day` filter, `useMonth(month)` for day pills, `useCategories` for the chip name). FlashList v2 flattened `[{ type: "day" }, { type: "row" }]`, `stickyHeaderIndices` = day indices, `getItemType`. Clear chip → `router.replace("/transactions")`.
- `src/app/_layout.tsx`: `<Stack.Screen name="transactions" options={{ headerShown: true, title: "Lançamentos" }} />`.

## Tasks (sequential, one agent run each, TDD red → green in the report)

**T1 — lib helpers (`mobile`).** `src/shared/lib/percent.ts` + `percent.test.ts` (copy web `shared/lib/percent.ts` + test: `wholeShare`, `formatPct(pct)` = `Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 })` on `Number(pct)`, no cast). `tier.ts` + `tier.test.ts`: `nextTierDown` (light_green with `tier_yellow "1000.00"` → `{ below: "1000.00", tier: "yellow" }`; red → `null`; all 5 tiers). `date.ts` + `date.test.ts`: `monthName("2026-11")` "novembro", `monthShort` "nov 2026", `dayLabel(date, today)` "Hoje, 10 nov" / "Ontem, 9 nov" / "sex, 7 nov" (weekday table, not `Intl`; across a month boundary "Ontem, 31 out").

**T2 — kit A (`designer`).** `list-row.tsx`, `day-header.tsx`, `alert-banner.tsx` + tests. Cases: muted row uses `mutedForeground`; overdue tint; trailing renders; `DayHeader` without tier shows no pill; banner link fires `onLinkPress`, has icon and a11y.

**T3 — kit B (`designer`).** `thermometer-strip.tsx`, `stacked-bar.tsx`, `progress-bar.tsx` + tests. Cases: all 5 words always shown, marker on `light_green`; bar legend "R$ 2.259,56 · 35%" from cents; zero/negative segment dropped; `ProgressBar value="32.0"` indicator at 32%, `"100.0"` full.

**T4 — month helpers + fixture (`mobile`).** `src/entities/month/split.ts` + test (port web + test, label "Livre", `StackedSegment` from T3); `forecast-alert.ts` + test (port `forecastAlert` and its 4 tests); `fixtures.ts` (`monthViewFixture`, §2.1a Nov 2026, `Schemas["MonthView"]`, day 23 red `-675.00`, projected `-312.40` light_red). Cases: no red day ahead → `null`; past month → `null`; red today → `today: true`.

**T5 — forecast entity (`mobile`).** `src/entities/forecast/model.ts` + `model.test.tsx` (key `["forecast"]`), `months-ahead.ts` + test (port `monthsAhead` and its 4 tests), `fixtures.ts` (today 2026-11-10 → out 2027, março 2027 low `-420.00` red). Cases: 12 tiles from current month; month before opening date → `low: null`.

**T6 — transaction data (`mobile`).** `src/entities/transaction/model.ts` (+ `useTransactions`, wider invalidation) + `model.test.tsx`; `day-groups.ts` + test; `fixtures.ts` (14 entries over 5 days, Netflix series 3/12, salary `6361.60` on 05/11, 2 future); `src/entities/bill/model.ts` `refresh` + `model.test.ts` assertion. Cases: key `["transactions", "2026-11", null]` and with category; `recentDays` current month → 10, 9, 7 nov (future rows excluded), past month → last 3, future month → first 3, empty → `[]`; create invalidates `["forecast"]`.

**T7 — report + cofrinho entities (`mobile`).** `src/entities/report/model.ts` + test + `fixtures.ts`; `src/entities/cofrinho/model.ts` + test + `fixtures.ts` (3 cofrinhos, first `3200.00` of `10000.00` · `32.0`). Cases: request query params; key carries month.

**T8 — hero + termômetro cards (`mobile`).** `src/widgets/month-overview/hero-card.tsx`, `thermometer-card.tsx` + tests. Cases: Nov mock figures + tier words; past month "Fechou o mês com", future month "Saldo hoje"; no red day → no banner; "Ver o dia ›" calls `router.push({ pathname: "/transactions", params: { day: "2026-11-23" } })`; no income → no bar; settings failing → inline retry in Termômetro only; red tier → first sentence only; past month → no Termômetro.

**T9 — bills card (`mobile`).** `bills-card.tsx` + test, copy row shape from `src/widgets/bill-list/ui.tsx`. Cases: caption "5 contas · 3 a pagar"; A pagar hides Aluguel; Seguro Auto tinted + "Venceu dia 02/11" + "Vencido"; fatura row has no pay pill and no link; 7 rows → 5 shown; "Ver todas" → `/bills`.

**T10 — Lançamentos card (`mobile`).** `src/entities/transaction/ui.tsx` (`TransactionRow`) + test; `transactions-card.tsx` + test. Cases: income "+R$ 6.361,60"; series "↻ 3/12"; future row muted "Previsto"; day pill tier from `MonthView.days`; empty → "Nenhum lançamento ainda", "Lançar agora" → `/add-transaction`; "Ver o mês inteiro ›" → `/transactions`; transactions failing → inline retry here only.

**T11 — mini cards (`mobile`).** `months-ahead-card.tsx`, `spending-card.tsx`, `savings-card.tsx` + tests. Cases: 12 tiles, março 2027 has border + icon, `onPickMonth("2027-03")`; tile with `low: null` shows month only; report with 2 categories → 2 rows; no spending → card absent; "Ver tudo ›" → `/(tabs)/spending`; cofrinhos empty → Guardado only; card press → `/(tabs)/savings`.

**T12 — compose + Mês route (`mobile`).** `src/widgets/month-overview/ui.tsx` + test, `src/app/(tabs)/month.tsx`, `src/__tests__/routes/app.test.tsx` (path-based `api.GET` mock replacing the single `mockResolvedValue`). Route cases: "shows the hero and every card of the month" (replaces "shows the balance of today…"); "keeps the other cards when the forecast fails"; "picks a month from Próximos meses" (label + haptic); "opens Lançar from the empty month's Lançar agora"; "opens Contas fixas from Ver todas"; existing "keeps the month picked on Mês when opening Para onde vai"; "offers a retry…" now expects the inline text.

**T13 — Lançamentos screen (`mobile`).** `src/widgets/transaction-list/ui.tsx` + test, `src/app/transactions.tsx`, `src/app/_layout.tsx`, route tests. Cases: "opens Lançamentos filtered to the red day from the alert" (chip "Dia 23", only day-23 rows); "opens Lançamentos unfiltered on the same month"; "clears the filter with Tirar filtro"; deep link `?day=2026-11-04` → "Nada neste dia."; `?categoryId` with no entries → "Nada nesta categoria em novembro."; sticky indices equal the header positions.

## Deviations

1. Avatar off on Mês (`ScreenHeader` without `onAvatarPress`); SOLM-40 wires `/account`.
2. Lançamento rows not pressable; `/transaction/[id]` and swipe Editar/Excluir land in SOLM-33.
3. "Posso comprar isso? ›" chip lands in SOLM-34. Fatura row shows with no chevron, no link and no pay pill (a chevron promises a tap; Pagar fatura is SOLM-63).
4. Paths follow SOLM-67's rename: §1.4 `/contas-fixas` → `/bills`, `/lancar` → `/add-transaction`.
5. Contas do mês does not import `widgets/bill-list` (sideways import; `BillRow` needs a `Bill`, card rows have none): `ListRow` + the shipped `BillPayPill`/`PayAmountSheet`.
6. Alert banner uses web's D16 rule (first **red-tier** day ahead), not "< 0"; a light_red day below zero shows no banner.
7. "Last 3 days" rule above (future rows show on the full list, and on a future month's card).
8. Para onde vai mini hidden with no spending; Termômetro card hidden on a past month ("Hoje" would be false); no new copy invented for either.
9. Split legend says "Livre" (§2.1a) where web says "Livre restante".
10. Greeting uses the first word of `User.name`; empty name → "Olá".

## Out of scope / follow-ups

SOLM-33 (edit, swipe, undo), SOLM-34 (Posso comprar, `isFlat`/`withDraft`), SOLM-35/36 (full tabs), SOLM-40 (avatar), SOLM-63 (fatura link/pay). Follow-up card: `/bills` reads the shared month (§1.2; `BillList` still uses `todayISO()`). Not ported: `causeOf`, `topOutflows`, banner cause names.

## Gate (§3.6) and review

`bun run typecheck` · `bun run lint` · `bun run test -- --coverage` (≥ 90% four metrics) · `bunx expo-doctor`. `qa` (diff > 150 lines, money derivations); `pixel` on Mês at 375 and 428, light (new kit components), including the 390×844 above-the-fold check.
