# SOLM-63 Cartões: card list, fatura, edit card

Decisions taken while building, for the next card that touches cards.

- **Day fields are number-pad inputs, 1 to 31.** A select popup draws under the native form sheet on iOS, so closing and due days are typed (`keyboardType="number-pad"`) and validated by zod.
- **"+" floats like Contas fixas.** Novo cartão is the same bottom-right brand button as the bills list, not a header action.
- **Fatura rows reuse `TransactionRow`**, grouped by day with `DayHeader`, in a `FlashList`; a tap opens the transaction editor.
- **Status words are computed client-side** (`entities/bill/fatura.ts`), the inverse of the API's `faturaDue`: Paga and Vencida from the month's row, else Aberta before the closing day and Fechada from it. The pill and Pagar fatura wait for the month query; when it fails, an inline retry shows.
- **Delete archives.** `DELETE /api/bills/{id}` archives the card: it leaves the list, its unpaid faturas stay payable. The editor leaves on success before the list refetches, so "Conta não encontrada" never flashes. An archived card's fatura is titled from the month's row ("Fatura de Nubank", or "Fatura de cartão excluído" without a row) with the row's due day.
- **Pay date** follows web `payDateFor` (`payDateOf` in `entities/bill/model.ts`): today inside the row's month, its due date otherwise; one rule for bills and faturas.
