# SOLM-64 Contas fixas: month summary

Decisions taken while building, for the next card that touches the bills screen.

- **Reference frame over brief §2.1l (owner decision).** The summary follows `docs/design/reference/contas-fixas.png`: the paid amount large, "pagas de R$ Y" beside it, a progress bar, "Pago (N%)" and "Falta R$ Z" below, then "Próximo vencimento: {nome}, dia {d}". The older §2.1l layout is superseded for this card.
- **Money rule.** Everything is summed in integer cents from the API's Decimal strings, never floats. Total = the selected month's rows of the listed bills; a skipped month counts 0. A paid row counts its paid amount (the row's `amount` once paid). Cards (D28, a closing day) and rows carried from an earlier month (D17) stay out; a paused bill counts only a row the month view still sends for it (the client does not filter on `active`). Hidden while the total is 0.
- **Percent.** Whole percent, half to even, then capped: 100% only when nothing is left, 0% only while nothing is paid (99% and 1% otherwise).
- **Próximo vencimento** shows only for the current São Paulo month or a later one; a past month has no next due date.
- **Delete window.** There is no unarchive endpoint, so `DELETE /api/bills/{id}` waits for the 5 s undo toast; the bill hides at once (`pendingIds`) on Contas fixas and on Mês. The app killed inside those 5 s keeps the bill.
