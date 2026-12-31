# SOLM-102: pay a conta fixa or fatura on any date
Goal: pay a gas bill due 04/01 on 30/12 and still say it is January's. Money rules and copy: `soldi-api` and `soldi-web` SOL-290 (API 0.28.0).
## Decisions
| Question | Winner | Trade-off |
|---|---|---|
| Fixed bill, another date | Row, `Só em {mês}`, `Pagar em outra data ou valor` (replaces `Pagar outro valor`) | One entry for date and amount; one-tap pill unchanged |
| Fatura, another date | Link `Pagar em outra data` under `Pagar fatura`, same sheet | One sheet for both; `Pagar fatura` stays one tap |
| Variable bill | Its sheet gains the date chips | No new tap for today; taller sheet |
| Carried row (December shown in January) | Row press passes `month` to the edit sheet | One route param; without it December is unreachable from January |
| Date control | `DateChips` gains `min`/`max`, keeps Ontem | `range` would remove Ontem |
| Undo | Same pill undoes; toast `Desfazer` for a sheet payment dated ahead | No confirm dialog |
| Reminders | No code change: `reminders.ts` already skips `paid` rows | Test only |
| Month switcher | No change | Nothing blocks 2027 |

Taps: fixed bill default date 1 (today 1); variable 2 (2); fatura, inside its screen, 1 (1); fixed bill on a picked date: impossible today, new 5 (row, link, `Escolher data`, day, `Pagar`), 6 to change the month.
Same as web: month question, default date (`payDateOf`), limits, statuses, refusals, undo by bill and month.
## Pay sheet
One `ScrollView`: header (`Pagar {nome}` / `Pagar fatura`), amount (`min-h-24` becomes `min-h-16`), date legend and chips, month question, helper, keypad, errors, button. On 375x667 it scrolls to the button, inline iOS picker open included.
- Date: `useSettings().opening_date` to `2100-12-31`, default `payDateOf(row)`. Legend `Quando pagou?`; after today: `Quando vai pagar?`.
- Button `Pagar`; after today: `Marcar para 04/01`. Same rule as the web's `nearDay`: a December bill dated in January reads `04/01`; the year (`04/12/2027`) shows only 12 or more months away. Captions keep the year when it differs from the viewed month's.
- `Esta conta é de qual mês?` (`Esta fatura é de qual mês?`): only when the date is in a later month the bill also owes. Chips `dezembro`, `janeiro`; row's month preselected.
- Disabled chips: `janeiro · já paga`, `janeiro · já marcada`, `janeiro · pulada`.
- Helper when months differ: `Paga a conta de dezembro. O dinheiro sai em 04/01/2027.`
- Choosing the other month loads its amount (fatura: its total) unless the user typed one.
- Toast, after today: `Gás de janeiro marcada para 04/01` (`Fatura marcada para 04/01`), with `Desfazer`.
## Edit sheet (payment: `recurring_bill_id` set)
- Same limits and question. Chips: stored month (`bill_month`, else the date's) and the new date's; asked only when the other one is owed.
- Preselected: month whose due date (`due_day`, clamped) is nearest the new date; tie: stored. Never a paid, scheduled or skipped month.
- `Salvar` always sends `bill_month`. The bill lookup includes inactive bills (`include_inactive`).
## Dated ahead (`paid` and `payment_date` after today)
| Place | Reads |
|---|---|
| `Contas do mês` | Caption `Marcada para 04/01`; the pill shows only a clock icon (the text broke into three lines at 375 on the web); counts in `a pagar` and `A pagar`, not `Pagas`. Earlier month's row: caption `Conta de outubro · Marcada para 20/11` |
| Contas fixas | Same caption and pill; summary counts it in `Falta`, not `Pago (n%)` |
| Cartão | Status pill `Marcada para 04/01` with clock icon; `Pagar fatura` disabled |
| Ledger rows | `Previsto`, plus ` · Conta de dezembro` when `bill_month` differs from the date's month |

Paid outside its month, not ahead: `Paga em 04/01`; ledger keeps its caption plus ` · Conta de dezembro`.
## States
| State | Behavior |
|---|---|
| Sheet loading, load error | Existing `BillLookup` |
| Other month loading / failed | Button disabled with spinner / no question, send the row's month (Editar: stored), helper names it |
| Submitting | Button disabled with spinner, second tap ignored |
| Paid, scheduled, skipped row | No pay link; pill undoes (`Pulada`: no action) |
| 409 / 422 `bill-ended` | `A conta de janeiro já está paga.` / `Esta conta termina antes de janeiro.` |
| 422 `before-opening-date` | `Escolha uma data a partir de 01/12/2026.` |
| Offline, other error | `Não foi possível atualizar o pagamento. Tente de novo.`; row rolls back, sheet stays (Editar keeps its message) |
| Empty, permissions | No new state, no new permission |

A11y: targets 44pt (pill: 32pt plus `hitSlop` 6). Pill labels `Pago, Gás`, `Desfazer pagamento marcado para 04/01, Gás`. Disabled chips expose `disabled` and full text. Question is one labelled group; helper is an always-mounted polite live region. Large text: month chips wrap; sheet scrolls.
## Files (app under `src/`; web under `soldi-web-rel/web/src/`)
### Slice A: model, Pagar, rows
Built in two steps: A1 is the model, the question, the sheet, the date chips and the fatura; A2 is the lists, the edit-bill link and the simulator.
| File | Change | Web mirror |
|---|---|---|
| `entities/bill/model.ts` | Send chosen month; optimistic patch sets `payment_date`; `scheduled(row, today)`; refusal copy | `entities/bill/bill-queries.ts`, `bill-status.tsx` |
| `entities/bill/month-question.tsx` (new, shared by Pagar and Editar), `features/pay-bill/ui.tsx` | Question; date, button, toast, scheduled pill, fatura variant | `entities/bill/month-question.tsx`, `features/pay-bill/pay-bill-sheet.tsx` |
| `shared/ui/date-chips.tsx` | `min`, `max` | same sheet |
| `features/edit-bill/this-month.tsx` | New link label, `month` param | `widgets/bills-of-month/bills-of-month.tsx` |
| `features/pay-fatura/ui.tsx`, `widgets/card-fatura/ui.tsx`, `entities/bill/fatura.ts` | Link, scheduled status, row matched by due month, toast | `entities/bill/bill-status.tsx` |
| `widgets/month-overview/bills-card.tsx` | Key `bill_id` + `due_date`; counts, filters, captions, `month` param | `widgets/bills-of-month/bills-of-month.tsx` |
| `widgets/bill-list/ui.tsx` | Summary excludes scheduled | same |
| `widgets/purchase-simulator` | Verify an earlier month's paid row does not mark this month's fatura paid | `purchase-simulator.tsx` |
### Slice B: edit form, ledger, reminders
| File | Change | Web mirror |
|---|---|---|
| `features/edit-transaction/model.ts`, `ui.tsx` | Limits, question, `bill_month` | `features/add-transaction/transaction-sheet.tsx` |
| `entities/transaction/ui.tsx` | `Conta de {mês}` caption | `widgets/ledger/ledger.tsx` |
| `entities/bill/reminders.test.ts` | Settled month, no reminder | none |
## Acceptance
1. Jest: fixed bill pill pays with one press, no sheet.
2. Jest: December sheet, date 2027-01-04, January owed: question shown, `dezembro` selected; request has `month=2026-12`, `date=2027-01-04`.
3. Jest: choosing `janeiro` sends `month=2027-01` and shows January's amount; a typed amount is kept.
4. Jest: no question for a same or earlier month, or when January is not owed.
5. Jest: paid, scheduled and skipped months are disabled chips with their suffix.
6. Jest: other month pending disables the button; failed shows no question and sends the row's month.
7. Jest: date after today shows `Quando vai pagar?` and `Marcar para 04/01`; `Desfazer` calls DELETE with the settled month.
8. Jest: picker bounds are opening date and 2100-12-31; `Ontem` present.
9. Jest: 409, `bill-ended`, `before-opening-date`, network error show the copy above and roll back.
10. Jest: scheduled row reads `Marcada para 04/01`, is in `A pagar`, not `Pagas`, not in the paid sum.
11. Jest: January lists December's scheduled row and its own without duplicate keys; pressing December's opens December.
12. Jest: fatura dated ahead reads `Marcada para`, never `Paga`; `Pagar fatura` still one press.
13. Jest (B): edit 30/12 to 04/01 preselects the nearest due month; PATCH always has `bill_month`.
14. Jest (B): payment with December `bill_month` dated in January shows `Conta de dezembro`.
15. Jest (B): `planReminders` returns nothing for a row paid with a future date.
16. Maestro: open a fixed bill, `Pagar em outra data ou valor`, pick a day next month, `Marcar para`, see `Marcada para`; switch months into 2027.

## After the review
- A payment edited or deleted plans the reminders again, as paying and undoing already did.
- The pay sheet reports its outcome in a toast when it was closed before the server answered.
- When the bill cannot be loaded, the note says "fatura" from the payment's category.
- `Alert` no longer hands its container classes to its text: the toast drew a second shadow behind the message.
- Checked on the iPhone 17e simulator with `pay-any-date`, `bills` and `edit-transaction`. Android not run.
