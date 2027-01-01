# SOLM-107: contas and faturas settle on their day

App half of SOL-295 (web spec `docs/specs/cards/SOL-295.md` in `soldi-web`, decision D72). API 0.29.0 settles every conta and fatura on its due day, so nothing in the app is late.

## App rules

- No round check. The `Pagar` / `✓ Pago` pill is the only action of a row; once settled by its day the pill is static text.
- The amount of every settled row (fixed, variable, fatura) is a 44 pt pressable that opens the payment.
- Sheets stay form sheets; toasts with `Desfazer` sit above the tab bar.
- Past-due reminders are removed. A reminder before the due day stays.
- `Não paguei` is removed; the API keeps the endpoint for older builds.
- `Desfazer` after deleting a card purchase keeps `card_id`. It is not offered when the card is archived (the API takes no new entry on it), nor after `Colocar de volta` on the due day (the conta settles at once and the API answers 409).
- `Desfazer` after deleting a payment pays the same conta or fatura again, archived ones included; when the API answers 404 it creates a loose entry.
- A card's month is never written (`PUT` or `DELETE` on it answers 422 `card-month`).
- Cofrinho late states are out of scope.

The wording below was written for the web; it applies here except where the rules above differ. Widths of 1024 px and more do not apply.

## 1. Conta row (375 px; 1440 same words)

| State | Caption | Right side |
|---|---|---|
| Before day, fixed | `Dia 10 · entra sozinha` | amount + `Pagar` (books today, 1 tap, as now) |
| Before day, variable | `Dia 10 · entra sozinha` + `valor variável` | `≈` amount + `Pagar` (opens sheet, as now) |
| Paid early (day still ahead) | `Pago dia 3` | `✓ Pago`, tap = undo (toast `Pagamento desfeito` · `Desfazer`, as now) |
| On its day and after | `Pago dia 10` | `✓ Pago` as static text, not a button; amount is a button |
| Scheduled (D69) | `Marcada para 15/11` | unchanged |
| Deleted month | `Fora do saldo de novembro` | amount struck, no check; tap amount opens sheet (§5) |
| Deleted parcela | `Parcela 3/10 · fora do saldo` | same |

- `entra sozinha` shows at every width (today desktop only). Payment in another month: `Paga em 02/12`, as now.
- Round check (>=1024): acts only while day is ahead (pay / undo). Settled by day: static ✓ icon, no button, no hover.
- Gone: `Atrasada desde`, `Venceu`, `Vence`, `Vencido`, `!`, red row, red amount, `Não paguei`, `Pago no prazo`, `Pago com atraso`, `· venceu em outubro`, `N vencidas`.
- Never colour alone: settled = ✓ + word `Pago`; out = strike + words.
- Loading, fetch error, offline, saving: unchanged (button disabled while busy). Failure toast: `Não foi possível marcar como paga.` Long name: 2 lines, as now.

## 2. Variable conta settled at estimate
- Tap the amount (same as fixed today, SOL-186; extend to variable and fatura rows) -> payment sheet -> type -> `Salvar`. 2 taps + digits. Today: `✓ Pago` + `Pagar` + digits + `Pagar` = 3 taps.
- aria-label: `R$ 180,00: ajustar valor pago de Luz`. Caption keeps `valor variável`. No `≈`, no hint, no toast, no nag.
- Estimate never changes.

## 3. Fatura (row + sheet)

| State | Sheet line under total |
|---|---|
| Open or closed, day ahead | `Entra dia 15/11` (row: `Dia 15 · entra sozinha`) |
| Settled | `Paga` |
| Part paid | `Pagou R$ 300,00 · R$ 200,00 vai para a fatura de dezembro` |
| Scheduled | `Marcada para ...` unchanged |
| Deleted | row `Fora do saldo de novembro`; sheet `R$ 500,00 foi para a fatura de dezembro` |
| Next fatura line | `Restante da fatura de novembro` (keep) |

- No separate "closed" state: nothing for the person to do differently.
- Late purchase / edit / delete changes a settled-in-full fatura, toast on save: `Fatura de janeiro passou para R$ 520,00`. Same toast when lower, including `R$ 0,00`. Part paid: no toast.
- Purchase simulator: remove `Essa fatura já foi paga.`
- Part paid comes only from editing the payment amount or the Pagar sheet; same sheets as today.

## 4. Excluir (one month)
No dialog: undo over confirm, and single entries already delete at once with `Desfazer` (5 s).

| From | Button | Toast |
|---|---|---|
| Conta sheet, day ahead (replaces `Pular novembro`) | `Excluir só de novembro` | `Luz saiu de novembro` · `Desfazer` |
| Settled conta, payment sheet | `Excluir lançamento` (as now) | `Luz saiu de novembro` · `Desfazer` |
| Fatura payment sheet | `Excluir lançamento` | `R$ 500,00 passou para a fatura de dezembro` · `Desfazer` |
| Fatura payment deleted before due day | same | `Pagamento desfeito` · `Desfazer` |

- `Desfazer` on a bill payment MUST call bill pay (bill, month, date, amount). Today `recreate()` makes a loose entry: month stays deleted, link lost.
- Failure: `Não foi possível excluir o lançamento.` Undo failure: `Não foi possível desfazer. Tente de novo.`
- Parcela: `Parcela 3 saiu de novembro`; numbering unchanged.
- `Excluir conta fixa` (whole series, Editar conta) unchanged; the month button says `só de` to tell them apart.

## 5. Paid later (deleted month)
- Where: Contas a pagar of THAT month -> tap the amount. (Deleted rows do not follow into the current month.)
- Sheet title `Luz · novembro`; line `Fora do saldo de novembro.`; amount prefilled with month amount; `Quando pagou?` default **today**; button `Pagar`. Below, text buttons: `Editar conta`; current/future month also `Colocar de volta` (replaces `Voltar a cobrar`), toast `Luz voltou para novembro`.
- Past month: no `Colocar de volta` (would do nothing). `Excluir só de` never on a deleted month.
- Future date: button `Marcar para 15/12`, as now.
- Keeps its month (D69). Double count: paying here books once. A loose `+` entry after Excluir also counts once, so the owner's habit works; no warning needed.

## 6. Contas a pagar and counters
- Title, `2 de 5 pagas`, `falta R$ 380,00`, `Próxima: dia 20 · R$ 180,00`, day chips: keep. Delete the `vencidas` counter in header and group summary.
- All settled: `Todas as contas do mês pagas` (keep).
- Every row deleted: header line `Nada a pagar neste mês`; hide the `0 de 0 pagas` pill.
- No bills at all: card hidden, as now. Ajustes > Contas empty `Nenhuma conta fixa ainda` unchanged.
- Próximo Vencimento: only due >= today, not deleted. Remove `Vencida`. Keep `Hoje`, `Amanhã`, `Em N dias`; none: `Nada a vencer este mês`.

## Other places
- Ledger due rows: `a pagar` (future) or `fora do saldo de novembro`; remove `venceu dia`/`venceu em` and red.
- Fatura sheet and Pagar sheet descriptions: no `Venceu`; `Conta fixa · dia 10`, `Parcela 3/10 · dia 10`, `Valor variável · confira o boleto`.
- Welcome tour and month overview: `contas em aberto` -> `contas que ainda vêm`.
- Landing feature: `O Soldi lembra do que falta pagar e conta isso na projeção.` -> `O Soldi mostra o que ainda vem e conta isso na projeção.`
- Check: `shared/api/client.ts` `fatura-paid` message (drop if API stops sending it).
- Cofrinho `Prazo vencido`: OUT of scope. A goal the person set, not money owed; follow-up card if the owner dislikes it.


## Acceptance
1. With an unpaid past-due fixture, no screen shows `atrasad`, `venc(eu|ido|ida)`, `Não paguei` or expense colour on a conta/fatura row (cofrinho excepted).
2. Future fixed row reads `Dia N · entra sozinha`; `Pagar` books in 1 tap; `✓ Pago` undoes while day is ahead.
3. On and after its day the row reads `Pago dia N`; `✓ Pago` and round check are not buttons.
4. Amount on every settled row (fixed, variable, fatura) opens its payment; saving changes Saldo, not the estimate.
5. Day-ahead conta sheet: `Excluir só de <mês>`, toast `<nome> saiu de <mês>`, `Desfazer` restores.
6. Deleting a settled payment then `Desfazer` restores a bill-linked payment (row `Pago`), no loose entry.
7. Deleted row reads `Fora do saldo de <mês>`, struck, no check.
8. Deleted past month: sheet has `Pagar` with today selected, no `Colocar de volta`; after pay the row is `Pago` in the same month, counted once.
9. Current/future deleted month: `Colocar de volta` returns it.
10. Fatura part paid shows the `Pagou … vai para a fatura de <mês>` line; deleted payment shows toast and `foi para` line, next fatura rises by the total.
11. Late purchase on a settled fatura toasts `Fatura de <mês> passou para R$ X`.
12. Simulator never shows `Essa fatura já foi paga.`
13. No `vencidas` counter; all-deleted month shows `Nada a pagar neste mês` and no `0 de 0` pill.
14. 375/1024/1280/1440: no clipping, targets >= 44 px, light and dark; state readable in greyscale.

## Review outcome

Fixed: the paid fatura screen links `Ajustar valor pago`, because the amount nested in a list row is out of VoiceOver's reach; the removal toast never names more than the fatura's total; `✓ Pago` tapped after its due day came opens the payment instead of deleting it; a removed fatura's pay link opens its card.

Accepted:
- A series of purchases announces only the first fatura it changes.
- The removal toast also shows when the part paid fatura had nothing left to move but the deleted payment.
- A settled conta's sheet says `Excluir só de <mês>`, the same words as before its day; only a fatura's payment says `Excluir lançamento`.
- The row seen before a payment is kept for the session, since `Desfazer` twice in a row still needs it.
