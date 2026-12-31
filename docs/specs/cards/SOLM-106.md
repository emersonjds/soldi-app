# SOLM-106 Conta: delete one month, add it again later

Final decision and build spec. Inputs: panel-ux.md, panel-ia.md, one-month-bill-research.md, SOL-295 (API) and SOL-295-ux.md (web brief).
Cards: SOL-300 (web: W1, W2) and SOLM-106 (app: A1, A2).

Owner's case: delete December's conta, it does not show, launch it in January on the day he pays.

## Decisions

| # | Decision | Losing argument, and why it loses |
|---|---|---|
| D1 | No line in January about December. | IA: he returns where he is, 3 taps instead of typing. Loses: he said it must not show. A line about last month's unpaid conta is a reminder, whatever its words. December's own closed line keeps the linked way back. |
| D2 | `+` untouched: no chip, no guard, no hint line. | IA: his `+` entry is unlinked. Loses: deleted + `+` counts once. Double count needs a second act: opening December and tapping `Pagar`, or `Colocar de volta`, which D5 removes once the day passed. A name match also guesses wrong when January has its own Aluguel. |
| D3 | In a month, name and amount open the same sheet. UX's alternative loses. | UX: Editar conta stays 1 tap from the name. Loses: that sheet's only Excluir ends the series. On web the change is one branch in `openName`; UX's version needs a month row, a paid state and a callback passed into Editar conta. Cost: Editar conta from a month row goes from 1 tap to 2. |
| D4 | A settled conta's entry says `Excluir só de <mês>`, not `Excluir lançamento`. | None (both agree). Faturas keep `Excluir lançamento`. |
| D5 | Removed month: `Pagar` dated today is primary. `Colocar de volta` only when `due_date >= today`. | IA: `Colocar de volta` primary before the day. Loses: one layout, not two. |
| D6 | Series delete reads `Excluir conta de todos os meses`, web and app. | SOL-295-ux kept `Excluir conta fixa`. Loses: beside `Excluir só de` it does not say how far it reaches. |

**Deviation from a point both votes share.** They put `Excluir só de <mês>` in Editar conta too.
- App: yes. The section `Só em <mês>` is already there; the switch becomes a button.
- Web: no. With D3 the only month path to Editar conta passes through the sheet that has just offered the button. The other path is Ajustes > Contas, which has no month. Coordinator can overturn; cost is a prop on `EditBillSheet`.

**Accepted risk.** If he pays once in January, but January's own conta also enters by itself, January shows two Aluguel. Both rows are visible and `Excluir só de janeiro` removes one. Revisit only if he reports it.

## What the code does (read, not run)

API paths are in soldi-api, branch `feat/SOL-295-settle-on-due-day`, being edited now; line numbers may move.

| Question | Answer |
|---|---|
| Pay a skipped month? | Yes, in the same month or later. `POST /bills/{id}/pay?month=YYYY-MM` with any `date` from the opening date: `bills/service.ts:237-276`. No skip check. |
| Which `bill_month`? | The `month` in the query; without it, the month of `date` (`:248`). Clients must always send it. |
| Payment against skip | The payment wins: `months/domain.ts:313-314`, `skipped: false` at `:290`. Same in 0.28.1. Test: `d56_pagar_on_a_skipped_month_books_the_bills_amount_and_wins`, in both. |
| Restore | `DELETE /bills/{id}/months/{month}` (`service.ts:387`). 0.29.0: does nothing useful once due < today. 0.28.1: the month becomes pending and overdue, and never enters by itself. |
| Delete the entry of a settled conta | Marks the month skipped in the same transaction: `transactions/service.ts:448`; 0.28.1 `:472`. Never re-enters: test `sol294_excluir_of_an_auto_payment_skips_its_month`. |
| `PUT skipped: true` on a paid month | 409 `bill-already-paid` (`service.ts:378`). So a settled conta uses `DELETE /transactions/{id}`, one call. |
| `DELETE /pay` | 0.28.1: pending again. 0.29.0: skipped if due <= today. Not used by this flow. |
| Contract change | None. |

Where a deleted conta still shows:
- Web: only the closed line (`bills-of-month.tsx:602-615`). Lista, Planilha and simulator read `lands_on`, which is null; Próximo Vencimento filters it (`bill-list.tsx:216`).
- App, Contas do mês: still a normal row, pill `Pulada`, and still counted in `n contas · n a pagar` (`bills-card.tsx:49-61`; the filter at `:21` ignores `skipped`). **Bug against "it must not show".**
- App, Contas fixas: row with pill `Pulada` (`pay-bill/ui.tsx:54-59`). Its totals already leave it out (`bill-list/ui.tsx:57`).

Other findings:
- Web, bug today: `Desfazer` after deleting a conta payment makes a loose entry (`entry-actions.tsx:50-55,69`). The month stays deleted and the link is lost.
- Web: a paid conta's amount opens a sheet with no delete at all (`bills-of-month.tsx:650` passes no `onDelete`). A paid variable amount is not a button (`:352`).
- App, `Pular` today: a switch in Editar conta (`this-month.tsx:88-95`) sends `PUT skipped: true`, toast `pulada em`, `Desfazer` works. The section is hidden when paid (`:110`); A1 changes that.
- App, deleting an entry: the request waits for the toast to expire (`edit-transaction/model.ts:181-191`), so `Desfazer` sends nothing and loses nothing. Leaving the app sends it at once.
- Reminders: none for a deleted month. `reminders.ts:56` drops it and each bill change replans (`entities/bill/model.ts:49`). One made on another device still fires until this app next replans.
- Month question: with `date` in January, December stays preselected (`askMonth`, pay mode, both clients).

## Flows

1. **Before the day.** Contas a pagar > name or amount > `Excluir só de dezembro`. 2 taps. Toast with `Desfazer`.
2. **After the day.** Same 2 taps; the sheet is the payment's. Saldo goes up. It never comes back by itself.
3. **Next month, his way.** `+`, value, day paid. Nothing asked. December is not touched.
4. **Next month, linked (optional).** Go back to December > closed line > conta > `Pagar`, today selected. Stays December's; leaves the balance on the day paid.
5. **Changed his mind.** `Desfazer` for 5 s. Later, day still ahead: closed line > conta > `Colocar de volta`.

## Copy (pt-BR, same on web and app)

| State | Text |
|---|---|
| Month sheet and settled entry, button | `Excluir só de dezembro` |
| Toast | `Aluguel saiu de dezembro` · `Desfazer` |
| Parcela toast | `Parcela 3 saiu de novembro` when the row has `installment`; from an entry, the conta's name |
| Closed line | `Fora do saldo de dezembro (1)`, closed by default, no total |
| Removed sheet | title `Aluguel · dezembro`; `Fora do saldo de dezembro.`; `Quando pagou?`; `Pagar`; `Editar conta`; `Colocar de volta` (day ahead or today) |
| Put back | `Aluguel voltou para dezembro` · `Desfazer` |
| Delete failed | `Não foi possível excluir deste mês. Tente de novo.` |
| Put back failed | `Não foi possível colocar de volta. Tente de novo.` |
| Undo failed | `Não foi possível desfazer. Tente de novo.` |
| Series delete | `Excluir conta de todos os meses`; line below: `Sai de todos os meses; os pagamentos já feitos continuam nos lançamentos.` |
| Month question, app | `fora do saldo` replaces `pulada` |
| Contas fixas pill, app | `Fora do saldo` replaces `Pulada` |
| Paid month in Editar conta, app | `Ver pagamento de dezembro`: the tap opens the payment, it does not delete |
| Retired | `Pular`, `Pulada`, `pulada em`, `volta a cobrar` |

Never: `atrasada`, `venceu`, `deve`, red or a badge on a removed conta. Offline: the same error toasts, nothing queued. Pending: buttons disabled.

## W1 (web): delete from anywhere, undo that really undoes

Repo `soldi-web-rel/web/src`.

| File | Change |
|---|---|
| `features/pay-bill/use-remove-payment.ts` (new) | Takes a transaction. Undefined when its `recurring_bill_id` has no bill in `useBills({ includeInactive: true })` (archived), so today's path stays. Returns `label` and `remove`. Month = `(bill_month ?? date).slice(0, 7)`. `remove` = `useDeleteTransaction`; `Desfazer` = `usePayBill` with that month, date and amount, then `useUpdateTransaction` with `note` if there was one. A fatura keeps label `Excluir lançamento` and toast `Lançamento excluído`; only its undo changes. |
| `features/add-transaction/transaction-sheet.tsx:879` | Prop `deleteLabel`, default `Excluir lançamento`. Series unchanged. |
| `widgets/ledger/entry-actions.tsx:58-76` | Bill payment: use the hook's label and `remove`. Everything else keeps `recreate`. |
| `widgets/bills-of-month/bills-of-month.tsx` | `openName` (478): card = fatura sheet, as now; paid = payment sheet; else `adjust(bill)`. Label `Abrir <conta>` replaces `Editar`. Paid variable amount becomes the same button as paid fixed (341-352). Payment sheet (650) gets `onDelete`, `deleteLabel` and `billSheet`, so Editar conta stays reachable. Remove the direct name path to `EditBillSheet`; keep the one from `PayBillSheet`. |
| `features/edit-bill/edit-bill-sheet.tsx:524` | Copy of D6. Cards keep `Excluir cartão`. |

Model to copy: toast and undo from `pay-bill-sheet.tsx:238-261`; paying again from `bills-of-month.tsx:444-462`.

Failing tests first:
1. `use-remove-payment.test.tsx`: undo sends `POST /bills/{id}/pay?month=` with the old date and amount and never `POST /transactions`; the note comes back; archived conta returns undefined; fatura keeps its label.
2. `entry-actions.test.tsx`: conta entry shows `Excluir só de novembro`; plain entry and fatura show `Excluir lançamento`.
3. `bills-of-month.test.tsx`: name and amount of an unpaid conta open the same dialog; paid fixed and paid variable open the payment with the month delete; card name still opens the fatura.
4. `edit-bill-sheet.test.tsx`: new series label. Update `bill-list`, `ajustes/contas` tests and e2e that look for `Editar <conta>` or `Excluir conta fixa`.

## W2 (web): the removed sheet pays

This is §5 of SOL-295-ux.md. Build it here and strike it from the SOL-295 web slice; nobody builds it twice.

`features/pay-bill/pay-bill-sheet.tsx:282-298`: a removed conta renders `PayForm` with the date starting at `todayISO()`, no `Excluir só de`, no `Salvar valor de`, and `Colocar de volta` as a text button only when `due_date >= todayISO()`. `useSetBillMonth` unchanged. In `usePayBill.onMutate` (`bill-queries.ts`) add `skipped: false`, or the paid row stays in the closed line until the refetch.

Failing tests first: past month has `Pagar`, today selected, no `Colocar de volta`; day ahead has both; `Pagar` sends the deleted `month` with today's date; the row leaves the closed line at once.
e2e, extend `one-occurrence.spec.ts`: delete, pay from the closed line, one entry only; delete a settled conta, reload, still out; delete then `Desfazer`, still linked.

## A1 (app): the month sheet

Repo `soldi-app/src`.

| File | Change |
|---|---|
| `entities/bill/change-month.ts` (new) | Move `useChangeMonth` from `features/edit-bill/this-month.tsx:33-49`: two features need it and features cannot import each other. Failure message becomes a parameter. |
| `features/pay-bill/ui.tsx` | `PayBillById` (229) accepts a removed conta; a removed fatura stays out. `PayAmountSheet`, conta only: ghost buttons `Excluir só de <mês>`, `Editar conta`; removed: the sheet of the copy table, date today. Pill text at 57. |
| `features/edit-bill/this-month.tsx` | Switch (88-95) becomes an `ActionRow`: `Excluir só de <mês>`, or `Colocar de volta` when removed and due >= today. `Pagar em outra data ou valor` also shows when removed. When paid, the section holds one row, `Ver pagamento de <mês>`, which opens `/transaction/[id]` in the month of `payment_date`: the month delete lives there, with no second delete path. Hidden while that delete waits on its toast. |
| `features/edit-bill/ui.tsx:271` | Copy of D6, with its line below. |
| `entities/bill/month-question.tsx:15,20` | `fora do saldo`. |
| `entities/bill/model.ts:149` | `skipped: false` in `usePayBill.onMutate`, as on web. |

Model: web `PayForm` and `Tertiary` for order; `MonthAmountSheet` in `this-month.tsx` for buttons.
Failing tests first: pay sheet deletes the month and closes; `Desfazer` restores the previous state, own amount included; removed past month has no `Colocar de volta`; fatura sheet has no month delete; no `Pular` or `pulada` in `this-month.test.tsx`, `pay-bill/ui.test.tsx`, `month-question.test.tsx`.

## A2 (app): lists and the settled entry

| File | Change |
|---|---|
| `widgets/month-overview/bills-card.tsx` | Removed rows leave the list, the chips and both counts. Below: a closed line, `Pressable` with `useState` and `accessibilityState.expanded`; no new dependency. Row tap: card as now; paid = `/transaction/[id]` with `transaction_id` and the month of `payment_date`; else `/bills/[id]/pay`. Also hide a row whose `transaction_id` is in `pendingIds`. All removed: no rows, closed line stays. A conta removed from another month is in neither. |
| `widgets/bill-list/ui.tsx` | A row whose `transaction_id` is in `pendingIds` reads as removed: pill `Fora do saldo`, out of the totals. The row stays. |
| `shared/ui/undo-toast.tsx` | A waiting delete is sent on `background`, once, and its toast goes. Not on `inactive`: iOS reports it for the control centre and always reports `background` before suspending. |
| `features/edit-transaction/ui.tsx:320`, `model.ts:182` | Conta payment: label `Excluir só de <mês>` and toast `<conta> saiu de <mês>`. Fatura and archived conta unchanged. |

Failing tests first: a removed conta is in no filter and no count; the closed line opens it; unpaid row pushes the pay route and paid row the entry route (replaces `bills-card.test.tsx:98`); undo before expiry sends no request; expiry sends one `DELETE`. Update `.maestro/bills.yaml`.

## Acceptance

1. Name or amount > `Excluir só de <mês>`: 2 taps, before and after the day, web and app. Other months do not change.
2. Deleted after its day: Saldo rises by the amount; reload and the next day do not bring it back.
3. `Desfazer` returns the row and, if it was paid, the linked payment with its date, amount and note.
4. A removed conta is only in that month's closed line (and in the Contas fixas registry). Never in January, a count, a total or a reminder.
5. `Pagar` on a removed conta: one entry, `bill_month` = the deleted month, dated the day paid.
6. After the delete, a `+` entry in January saves with no question, and January's own conta still enters once.
7. From a month, no screen shows a series delete before the month delete.
8. Web at 375, 1024, 1280, 1440: `expectNoClipped`, no sideways scroll, targets >= 44 px. App at 390x844: targets >= 44 pt, long name wraps to 2 lines, sheet buttons reachable with the keypad showing.
9. Typecheck, lint and suite green; coverage >= 90% on the four metrics, both repos.

## Release order

- **Now, on API 0.28.1:** all four slices. W1, W2, then A1, A2; web and app may run in parallel (no shared contract).
- **With or after 0.29.0:** nothing in this spec. The rest of SOL-295 web (static `✓ Pago`, no `Venceu`, no `Não paguei`, fatura lines) stays in that card.
- W2 should be live before 0.29.0: from then on every unpaid past month reads `skipped`, and the old sheet would offer only `Colocar de volta`, which does nothing there.
- Gap until 0.29.0: a month put back on its own due day stays pending instead of entering by itself. Same as today.
- W1 and the SOL-295 web slice both edit `bills-of-month.tsx`: W1 merges first.

## Out of scope

`Pagar depois`; a line in the next month; suggestion or guard in `+`; trash or history screen; month delete for a fatura (D56); linking an existing `+` entry to a past month; app copy for `Vence`/`Venceu` and reminder text (app half of SOL-295); any API change.
