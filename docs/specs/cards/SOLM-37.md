# SOLM-37 — Contas fixas: list, pay/unpay, pause/resume, add/edit sheet

Brief: `soldi-web/docs/design/stitch-prompt-mobile-v1.md` screen 8 (CONTAS FIXAS) + `docs/design/stitch-v3/contas-fixas-desktop.png` (desktop, adapted to 375 px). Rules mirror `soldi-web/web/src/entities/bill/bill-queries.ts`, `widgets/bill-list/bill-list.tsx`, `features/pay-bill/pay-bill-sheet.tsx`, `features/edit-bill/edit-bill-sheet.tsx`, only for the parts in scope.

## Data flow

- **Catalog:** `GET /api/bills?include_inactive=true`, query key `["bills"]`, cards dropped (`closing_day != null`; they belong to a Cartões screen).
- **This month's status:** `useMonth()` (`src/entities/month/model.ts`, São Paulo month from `todayISO()`), `bills_of_month` joined on `row.bill_id === bill.id && row.due_date.startsWith(month)`. Rows carried from an earlier month (D17) are ignored here; Mês shows them.
- **Icon/color:** from `useCategories()` by `category_id` (`Bill` has no icon). Unknown category: `CategoryIcon` falls back to its dot.
- Order: active first, then `due_day`, then `name`.

## Panel (product / ux / architect)

1. **Status slot.** Product: pay from this screen (card title). UX: brief chip `Ativa`/`Pausada`. Architect: one pill per row at 375 px. **Winner:** the right column holds this month's payment pill (port of web `BillStatus`): `Pagar`, `Vencido` (overdue, expense-soft) or `✓ Pago` (income-soft, tap undoes). `Pausada` is a muted chip on the name line; active needs no chip. No pill when the month has no row (bill created after its due day, D17, or ended) or the row is `skipped` (D56). Trade-off: `Ativa` chip dropped, the pill already says it.
2. **Pause control.** UX: `⋮` menu or swipe; desktop: a row `Switch`. Architect: a menu needs a portaled Popover (draws over `PrivacyCover`, see SOLM-32) and a switch plus a pill crowds 375 px. **Winner:** row tap opens the edit sheet; the sheet has `Pausar conta` / `Retomar conta` (sends `PATCH { active }` alone, closes the sheet). Pausing first asks inline in the sheet (`Pausar conta` swaps for `Pausar {name}?`, `Ela deixa de entrar nos próximos meses.`, `Cancelar` / `Pausar`, single submit), not a native `Alert.alert`, because native alerts draw over the privacy cover and biometric lock (found in review); resuming later drops overdue months (D17), so an accidental pause costs data. Hidden on a parcelado bill (API refuses). Trade-off: two taps instead of one.
3. **Optimistic vs refetch.** **Winner:** pay/unpay optimistic (the tap-heavy action; brief: "fast and tactile"), port of web `patchRow` on `["month"]` with rollback; create/edit/pause wait for the server (sheet shows `Spinner`). All mutations invalidate `["bills"]` and `["month"]` in the hook-level `onSettled`.
4. **Sheets live at the screen root.** A non-modal Tamagui `Sheet` inside a FlashList cell is clipped and a modal one portals over `PrivacyCover`. The widget owns `editing: Bill | "new" | null` and `paying: BillOfMonth | null` in `useState` (no zustand).

## Money rules carried

- Amounts are Decimal strings; the keypad holds integer cents, sent via `fromCents`; display via `formatBRL`. No float math.
- Row amount = month row `amount` when present (what was paid, or this month's own amount), else `bill.amount`. A bill paid with a different amount (on web, or a variable one) shows the paid value.
- **Fixed bill (D55):** paid automatically on its due day; the pill may read `✓ Pago` with no tap. `Pagar` sends `POST /api/bills/{id}/pay?month=` with `{ date: todayISO() }` (amount omitted: the API uses the month's own amount, then the bill's). `✓ Pago` sends `DELETE …/pay?month=`; accessibility label `Pago, {name}: não paguei`.
- **Variable bill (D44):** amount prefixed `≈ ` while unpaid; caption `valor variável`. `Pagar` opens `PayAmountSheet`: title `Pagar {name}`, keypad prefilled with `cents(row.amount)`, button `Pagar`, amount > 0 (`Informe um valor`), sends `{ date: todayISO(), amount }`.
- Not carried (follow-ups): D56 month adjust/skip, paying a fixed bill with another amount, parcelado, cards/fatura.

## Non-CRUD cases

- **Double tap:** each pill owns its own `usePayBill`/`useUnpayBill` instance and is disabled while `isPending`; sheets guard submit with a `useRef` flag like `useAddTransactionForm`.
- **Paused bill in the current month:** `active: false` still owes this month; its row keeps the payment pill next to the `Pausada` chip.
- **409 / any pay error:** rollback, then `Alert.alert("Não foi possível atualizar o pagamento. Tente de novo.")`; `onSettled` refetches.
- **Navigation away mid-mutation:** invalidation sits in `useMutation` options (runs after unmount); closing the sheet sits in `mutate`'s `onSuccess` (skipped if unmounted).
- **Lock gate:** `src/app/contas-fixas.tsx` redirects to `/(tabs)/month` while `useLockStore` is locked, same as `src/app/lancar.tsx`.

## States (pt-BR, fixed text, never server text)

Loading: centered `Spinner`. Bills error/offline: `Não foi possível carregar as contas.` + `Tentar de novo`. Empty: `Nenhuma conta fixa ainda` + `Nova conta fixa`. Month error: rows without pills + `Não foi possível carregar os pagamentos do mês.` + `Tentar de novo`. Save/pause error: `Não foi possível salvar. Tente de novo.` above the button, sheet stays open, input kept. Pull-to-refresh (`refreshing`/`onRefresh` on FlashList v2, no `estimatedItemSize`) refetches bills and month.

## Tasks

1. **Entity `src/entities/bill/model.ts` + `model.test.ts`.** Copy the shape of `src/entities/transaction/model.ts`; rules from web `bill-queries.ts`. Exports `Bill`, `BillOfMonth`, `useBills`, `useCreateBill`, `useUpdateBill` (`{ id, ...UpdateBill }`), `usePayBill` / `useUnpayBill` (`{ billId, month, amount? }`, optimistic patch + rollback, no fatura map). Add `okOrThrow` to `src/shared/api/client.ts` (web's 3 lines; 204 has no data) + case in `client.test.ts`. Tests: query params, bodies, optimistic patch, rollback on error, invalidations.
2. **Feature `src/features/pay-bill/` (`ui.tsx`, `ui.test.tsx`).** `BillPayPill({ row, name, onPayVariable })` (Tamagui `Button`, 44 px target, labels `Pagar {name}`, `Pagar {name}, vencida`, `Pago, {name}` / `…: não paguei`) and `PayAmountSheet({ row, onClose })`. Move `src/features/add-transaction/amount-keypad.tsx` + test to `src/shared/ui/amount-keypad.tsx` (`git mv`, fix the import in `add-transaction/ui.tsx`). Sheet model: `src/features/add-transaction/ui.tsx` (Overlay, Handle, Container, footer button).
3. **Feature `src/features/edit-bill/` (`model.ts`, `ui.tsx`, tests).** Form model copies `src/features/add-transaction/model.ts`: zod `name` 1–100 (`Informe o nome`), `amountCents` > 0 (`Informe um valor`), `dueDay` int 1–31 (`Escolha um dia de 1 a 31`), `categoryId` (`Escolha uma categoria`), `variable`. `EditBillSheet({ bill?, onClose })`: title `Nova conta fixa` / `Editar conta fixa`; `Nome` `Input` (fontSize 16), `AmountKeypad` (label `Valor estimado` if variable, else `Valor mensal`), `Valor varia todo mês` `Switch` with caption `O valor fica como estimativa e você ajusta ao pagar.` / `Paga sozinha no dia do vencimento.`, `Dia do vencimento` `Input` `keyboardType="number-pad"`, category chips, `Salvar` → `POST /api/bills` or `PATCH /api/bills/{id}`; pause button (decision 2). Extract the chip row from `add-transaction/ui.tsx` to `src/entities/category/ui.tsx` (`CategoryChips({ categories, selectedId, onSelect })`); both features pass the filter `kind === "bill" && parent_id == null && !is_card_group && !is_savings`.
4. **Widget + route `src/widgets/bill-list/` (`ui.tsx`, `ui.test.tsx`), `src/app/contas-fixas.tsx`, `src/app/_layout.tsx`, `src/app/(tabs)/settings.tsx`.** `BillList` renders the joined rows in `FlashList` (row: 40 px `CategoryIcon`, name 2 lines, `vence dia 05` (+ ` · valor variável`), `Pausada` chip, amount over pill; row press `Editar {name}`), the header button `Nova conta fixa`, the states, and both sheets. Route copies `src/app/lancar.tsx` (lock gate); `Stack.Screen name="contas-fixas"` with `headerShown: true`, `title: "Contas fixas"`, `headerBackTitle: "Ajustes"`. Ajustes replaces `Em breve.` with a `Contas fixas` Tamagui `Button` (`ChevronRight`, 48 px) → `router.push("/contas-fixas")`. Route test extends `src/__tests__/routes/app.test.tsx` (locked → redirect).

Tests mock the client (`jest.spyOn(api, "GET" | "POST" | "PATCH" | "DELETE")`, `src/shared/testing/providers.tsx`), like `src/features/add-transaction/ui.test.tsx`.

## Out of scope / follow-ups

1. D56 per-month adjust or skip (`PUT/DELETE /api/bills/{id}/months/{month}`) and paying a fixed bill with another amount. (SOLM-61)
2. Parcelado in the sheet (`installments`, `last_month`, "Parcela atual", `até mmm`). (SOLM-62)
3. Excluir conta fixa (`DELETE /api/bills/{id}`) with undo. (SOLM-62)
4. Cartões screen (`closing_day` bills, fatura pay). (SOLM-63)
5. Summary cards (Total de despesas fixas, Próximo vencimento) and the Todas/Ativas/Pausadas filter. (SOLM-64)
6. Subcategories and Economia in the bill category picker. (SOLM-47)
7. Maestro `contas-fixas.yaml`: the e2e seed has no bills and the API's `SOLDI_TODAY` (2026-11-10) differs from the device month, so the status pill is not deterministic yet. (SOLM-65)
8. "Receitas fixas" from the desktop mock: the API only takes `bill` categories. No card until the API takes income categories.

## Acceptance

- [ ] Ajustes → `Contas fixas` pushes the screen; locked app redirects to Mês.
- [ ] Rows: active first by due day, paused muted with `Pausada`; cards absent; icon from the category.
- [ ] `Pagar` on a fixed bill flips to `✓ Pago` at once and posts `{ date }`; tap again unpays; error rolls back and alerts.
- [ ] `Pagar` on a variable bill opens the amount sheet prefilled with the estimate; posts the typed amount as a Decimal string.
- [ ] A paused bill still owed this month keeps its pill; a month without a row or a skipped row shows none.
- [ ] Add and edit post/patch the right body; validation texts show after Salvar; one request per tap; error keeps the sheet open.
- [ ] Pausar asks for confirmation, then `PATCH { active: false }`; Retomar sends `{ active: true }`; hidden on a parcelado bill.
- [ ] Loading, error, empty, month-error and pull-to-refresh behave as listed.
- [ ] Tamagui components only (plus native `Alert`), no hex outside `palette.json`, 44 px targets, inputs at 16 px, no float in any amount path.
- [ ] `bun run typecheck`, `bun run lint`, `bun run test -- --coverage` (≥ 90% four metrics), `bunx expo-doctor` green.
