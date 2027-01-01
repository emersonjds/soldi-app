# SOLM-105 Card purchases in Lançar

The app half of D71. Rules and copy: L1 to L5 of `SOL-296.md` in `soldi-web`; model `web/src/features/add-transaction/use-fatura-change.ts`.

| # | App before | Now |
|---|---|---|
| L1 | Met: `Pagar com`, `Saldo` first and preselected | Unchanged; up to 4 choices are segments, 5 or more wrap as chips |
| L2 | Missing | `Sai do saldo só no dia da fatura.` under the choices while a card is chosen, in Lançar and in the edit sheet |
| L3 | Missing: no card, no field (D25) | `Pagou no cartão? Cadastrar cartão` opens `/cards/new` over Lançar; the draft stays and the new card comes selected |
| L4 | Only a settled fatura had a toast | The toast below |
| L5 | Chips met; a series on a card could show two toasts | A series or parcelas shows only `N lançamentos criados` |

## Toast of one purchase on a card

| Fatura | Toast |
|---|---|
| Day ahead | `Anotado no C6. Fatura de janeiro: R$ 240,00. Sai do saldo dia 10/01.` |
| Paid in full | `Fatura de janeiro passou para R$ 240,00`, plus `. Sai do saldo dia 08/01.` while its payment is ahead |
| Past, not paid in full | `Anotado no C6.` |

- The sheet closes on the save. The fatura and its month are read after it, together, for 2 seconds at most; the app had no such cap.
- No fatura: no total. No month: no day, as on the web, since only the month tells whether the fatura was paid in part or moved on. Offline both are out: `Anotado no C6.`
- The fatura comes from `faturaDue` on the saved entry's date; the names and days from `nearMonth` and `nearDay`.
- A toast that still offers Desfazer stays in place, as before. Editing and deleting keep `Fatura de … passou para …`.

## The card's other half

"The row shows the fatura receiving purchases today" shipped in SOLM-110 behind the `cards` feature. Without the feature the card list stays exactly as it is.
