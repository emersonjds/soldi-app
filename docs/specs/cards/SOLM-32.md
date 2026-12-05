# SOLM-32 — Lançar bottom sheet: amount keypad, category, date, tier preview

Brief: `soldi/docs/design/stitch-prompt-mobile-v1.md` screen 2 (LANÇAR). Behaviour mirrors `soldi/web/src/features/add-transaction/transaction-sheet.tsx` for the parts in scope.

## Decisions

- **Tamagui is the default component library** (owner rule, 2026-12-01). NativeWind stays allowed for styling. A piece is built from scratch only when Tamagui has nothing for it.
- **One source of color.** `tamagui.config.ts` reads the colors from `src/shared/config/palette.json` (SOLM-45; the same file `tailwind.config.js` reads), kebab-case keys turned into camelCase tokens, tier colors included. No hex literal in `tamagui.config.ts`.
- **Unused Tamagui packages go.** Keep only what is imported. `Sheet` comes from `tamagui`, so `@tamagui/sheet` is dropped if `tamagui` re-exports it, and `@tamagui/toast` is dropped (no toast in this card). All `@tamagui/*` packages must be on versions compatible with `tamagui@3.3.3`, and `bunx expo-doctor` must pass.
- **Icons come from `lucide-react-native`.** Tamagui v3 ships no icon package, so lucide-react-native is used directly (same icon family as web).
- **Tests mock the API client, not the network.** `msw` and `src/shared/testing/msw-fetch.ts` are removed. Tests use `jest.spyOn(api, "GET" | "POST")` from `@/shared/api/client` and resolve `{ data, error, response }`. The `_probe*.test.ts` and `_debug.test.tsx` files are deleted.

## Presentation

- Route `src/app/lancar.tsx` is a `containedTransparentModal` (`_layout.tsx`) that renders an open Tamagui `Sheet` (not `modal`: the route already is the modal, and a portaled sheet would draw over `PrivacyCover`; `Sheet.Overlay`, `Sheet.Handle`, `Sheet.Container` (Tamagui v3 name), near full height: one snap point at 92%). Closing the sheet (drag down, overlay tap or "Fechar") calls `router.back()`, or `router.replace("/(tabs)/month")` when there is no history (deep link).
- The route honours the biometric lock: while `useLockStore` is locked it redirects to `/(tabs)/month`, whose layout shows the lock screen (a `soldiapp://lancar` deep link never skips Face ID). `PrivacyCover` renders after `AppProviders` so nothing paints over it.
- `AddTransactionFab` (`src/widgets/app-shell/add-transaction-fab.tsx`) becomes a Tamagui `Button` (circular, brand, `Plus` icon, `accessibilityLabel="Lançar"`, 56 px).
- "Salvar" is pinned in a footer below the scroll area.

## Form (top to bottom), copy in pt-BR

1. **Kind**: Tamagui `ToggleGroup` (single, not deselectable): `Entrada` (income), `Conta` (bill), `Diário` (daily). Default `Diário`. Changing kind clears the category if it no longer matches.
2. **Amount**: a large display (`R$ 0,00` in `formatBRL`) above a 4×3 keypad made of Tamagui `Button`s: `1`–`9`, `00`, `0`, backspace (lucide `Delete`, `accessibilityLabel="Apagar"`). Entry fills from the right in cents: typing `1 8 4 3 1` shows `R$ 184,31`. The value is kept as integer cents and sent as an API decimal via `fromCents` (`"184.31"`). Max 10 digits. No system keyboard and no float math.
3. **Category**: chips in a wrapping `XStack`, one Tamagui `Button` per category (icon circle in the category color + name). Show categories with `kind === selected kind`, `parent_id == null`, `!is_card_group` and `!is_savings`. The selected chip uses the brand theme. Icons: port `soldi/web/src/shared/ui/category-icon.tsx` to `src/shared/ui/category-icon.tsx` with `lucide-react-native`. Unknown icon names fall back to a color dot.
4. **Date**: `ToggleGroup` with `Hoje`, `Ontem` and `Escolher data`. "Escolher data" opens the native picker from `@react-native-community/datetimepicker` (installed with `bunx expo install`; Tamagui has no date picker). Once a date is picked, the chip label becomes `dd/mm`. "Today" comes from `todayISO()` (São Paulo).
5. **Observação**: Tamagui `Input`, optional, max 500, `fontSize` 16.
6. **Tier preview**: shown once the amount is > 0 and the month and settings have loaded: `Saldo em {dd/mm} fica {formatBRL(balance)}` followed by a tier pill (soft background and foreground tier colors, plus the tier word: color is never the only signal, D22).
   - Base: `projected_balance` of the entry's date in `useMonth(date.slice(0, 7))`.
   - Signed amount: `+` for income, `−` for bill and daily. `balance = fromCents(cents(base) ± amountCents)`.
   - Tier: `tierOf(balance, settings)` with the settings from the new `src/entities/settings/model.ts` (`useSettings`, `GET /api/settings`, `staleTime` 5 min, same shape as `src/entities/category/model.ts`).
   - Port `soldi/web/src/shared/lib/tier.ts` (`TIER_ORDER`, `TIER_LABEL`, `cents`, `fromCents`, `tierOf`; drop `TIER_STYLE`) and its test `tier.test.ts` 1:1 to `src/shared/lib/`.
   - No preview while loading, and no preview when the date has no day row (a month outside the API's range).
7. **Salvar**: Tamagui `Button`, brand theme, full width, 48 px, `Spinner` while pending, disabled while pending. It sends `POST /api/transactions` (`amount`, `category_id`, `kind`, `date`, `note | null`). On success, invalidate `["month"]` (already done in `useCreateTransaction`) and close the sheet.

## Validation and errors

- Zod schema in `src/features/add-transaction/model.ts`: amount > 0 → `Informe um valor`; category required → `Escolha uma categoria`. Errors render under their field once Salvar has been pressed.
- An API error shows the Problem `detail` above Salvar in the destructive color. If there is no detail (a bare status text such as `Bad Gateway` never reaches the screen): `Não foi possível salvar. Tente de novo.` Salvar sends one request per save: a second tap while the first is validating or in flight is ignored. The sheet stays open and the input is kept.

## Out of scope (follow-up cards)

Repetir (series), Parcelar, "Transformar em conta fixa", subcategories ("Ver mais"), card (cartão) spends, editing an existing entry (SOLM-33).

## Acceptance

- [ ] FAB on Mês opens the sheet; drag down / Fechar closes it.
- [ ] Keypad fills cents from the right; backspace removes the last digit; no float anywhere in the amount path.
- [ ] Category chips filter by kind; the selection is cleared on a kind change when it no longer matches.
- [ ] Hoje / Ontem / Escolher data set the date; the picked date shows as `dd/mm`.
- [ ] Tier preview matches `tierOf` for income and spending, and is hidden while loading.
- [ ] Successful save posts the right body, invalidates the month and closes the sheet; an API error keeps the sheet open with the message.
- [ ] Only Tamagui components for UI pieces (plus the native date picker); no hex outside `src/shared/config/palette.json`.
- [ ] `bun run typecheck`, `bun run lint`, `bun run test -- --coverage` (≥ 90% four metrics) and `bunx expo-doctor` all green.
