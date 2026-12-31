# SOLM-99: cofrinhos in the app

Client feedback. `soldi-web`'s D68, D69 and `docs/specs/cards/SOL-286.md` (with SOL-287) are binding. API 0.28.0 is live and `schema.d.ts` matches it: no API change, no new dependency, no native change.

## Rules

- A cofrinho is a conta fixa whose subcategory is the goal. A deposit is a Saída. Money taken back is never an Entrada: it lowers Saída on its day. This replaces the card's first acceptance ("transfers are neutral").
- "Taken back" is an entry with `cofrinho_id`. A deposit has no `cofrinho_id`: it is a `bill` whose category is Economia or a child of it.
- The app has no planilha and no Saída per day, so `withdrawn`, `+100,00 voltou`, `0,00` and `Já descontado da Saída` have no place here. Do not build them, and do not sum on the device.
- `totals.spent` leaves deposits out (`saved` holds them, less resgates) and `totals.income` leaves resgates out. The server already does both.

## 1. Gap

| Behaviour on the web | App today | Change |
|---|---|---|
| Resgate reads `Voltou pra conta`, titled `Resgate › Viagem` | `entities/transaction/ui.tsx:21-22,47`: `Entrada`, titled `Resgate` | Caption and title |
| Deposit reads `Guardado`, titled `Economia › Viagem` | same lines: `Conta`, titled `Viagem` | Caption and title |
| The month figure for `totals.spent` is `Gastos` | `month-overview/hero-card.tsx:71`: `Saídas`, though a deposit does not move it; the split below calls the same number `Gastos` | Label |
| The report total is `Total de gastos` | `spending-report/ui.tsx:195`: `Total de saídas` | Label |
| Editing a deposit offers the cofrinhos | `edit-transaction/ui.tsx:224-250`: label `Categoria`; `pickable` (`entities/category/ui.tsx:58`) hides every cofrinho, so a wrong one cannot be fixed | Cofrinho row and label |
| Editing a resgate has no category, amount named | `edit-transaction/ui.tsx:239-240`: one chip `Resgate`, no word on the cofrinho | Drop the field, name the amount |
| Guardar and Resgatar take a date | `move-cofrinho/ui.tsx:61-62`, `entities/cofrinho/model.ts:53,70`: always today | Date chips |
| Card shows the scheduled deposit | `savings/ui.tsx:64-123` never reads `next_contribution` | One line |
| Card says the deadline has passed | `savings/ui.tsx:54-62` ignores `overdue` | `Faltam` line |
| `Meta batida`, `Reserva Livre` | `savings/ui.tsx:65,80`, `move-cofrinho/ui.tsx:28`: `Meta atingida`, `Sem objetivo` | Copy |
| Cofrinho history | None: `/movements` is never called | New screen |

Already right: Guardar asks no category; Resgatar is off at zero and capped at the balance; Saldo, split, Meu ano and Economia totals come from the server; Desfazer hides the row and deletes only when the toast ends, so it never has to recreate a resgate; a refused delete shows its reason.

## 2. Copy

- Rows: `Guardado`, `Voltou pra conta`; with a series, `Guardado · ↻ 3/12`. Titles `Economia › {nome}`, `Resgate › {nome}`; Reserva Livre's deposit is `Economia`. A note still replaces the title.
- Edit, above the amount: `Valor guardado`, `Valor resgatado`. Deposit field label: `Cofrinho ou categoria`. Resgate, in place of the category: `Saiu do cofrinho {nome}`; Reserva Livre `Saiu da Reserva Livre`; nothing while categories are not loaded.
- Sheets: `Guardar em {nome}`, `Resgatar de {nome}`, both with `Quando foi?`. Buttons stay `Guardar`, `Resgatar`.
- Card: header caption `Até dez 2027` only (the target is already in `R$ A de R$ B`; none without a deadline or when overdue). Missing: `Faltam R$ 300,00 · R$ 50,00/mês`. `Aporte automático: R$ 200,00 todo dia 05`, never `até`. Week: `todo domingo`, `toda segunda` … `toda sexta`, `todo sábado`. Year: `todo ano em 05/03`. Day: `todo dia`. Overdue: `Faltam R$ 300,00 · Prazo vencido em out 2026`.
- History: link `Movimentos` (read as `Movimentos de {nome}`); rows `Guardado`, `Tirado`, `Previsto`; empty `Nada guardado aqui ainda`.
- New refusal `future-guardar`: `Guardar não pode ter data futura.` (the web has no copy for it).

## 3. States

- **No cofrinho, loading, error on Economia:** unchanged. **History:** three row skeletons; `ErrorState` with retry; the empty text.
- **Categories loading or failed:** a deposit row falls back to `Conta` and its category name, a resgate to `Voltou pra conta` and `Resgate`. The list never waits for them.
- **No goal:** balance only. **Goal reached:** `Meta batida`, no `Faltam`; Guardar and Resgatar stay.
- **More than the balance:** `Você tem R$ X neste cofrinho`, no request. A back-dated resgate can fit today's balance and still be refused. In the Resgatar sheet only: `Nessa data o cofrinho ficaria sem saldo suficiente. Escolha outra data ou um valor menor.`, amount and date kept; edit and delete keep the shared copy.
- **Scheduled deposit:** the row stays muted `Previsto`, in the ledger and in the history; the balance does not count it.
- **Known server gaps:** the card shows one: the line can announce an amount whose category has moved elsewhere. Balance and totals are not affected.

## 4. Decisions (architect and ux, 2026-12-31)

1. **Hero label is `Gastos`.** The web's word; adding `saved` on the device would recompute money.
2. **Guardar gains the date only.** The keypad fills the sheet; a repeating deposit is made on the web.
3. **History ships here, read-only.** It is where she sees money go in and come back. No link on Reserva Livre: the API answers Economia's id with every cofrinho's movements.
4. **No `até` in the automatic line** (ux over architect). Next to the goal's deadline a second `até` confuses, and the server can name a wrong month.
5. **`Aporte automático` stays** (ux proposed `Programado`). The owner approved the word on the web; both clients say the same.

## 5. Acceptance

1. `entities/transaction/ui.test.tsx`: deposit in a child, deposit in Economia, resgate, deposit in a series, future deposit (`Previsto`), no `categories`, note as title. A plain `bill` and a plain income keep `Conta` and `Entrada`.
2. `/transactions` and the Mês card show `Voltou pra conta` for a resgate, and no row with `cofrinho_id` reads `Entrada`.
3. Hero: `Entradas`, `Gastos`, `Projetado`; `Saídas` is gone. Report: `Total de gastos`.
4. Editing a deposit lists every cofrinho under `Cofrinho ou categoria`, with its own selected; picking another sends that `category_id`; picking a plain category works too, and is one-way: the entry becomes a plain bill, whose sheet lists no cofrinho (way back: delete it and Guardar).
5. Editing a resgate shows `Valor resgatado`, `Saiu do cofrinho {nome}` and no category; saving still sends its stored `category_id`.
6. Guardar and Resgatar send the picked date, today by default. The picker is bounded by the opening date and today. `future-guardar` shows its copy.
7. Card: the line for each `every`, never `até`, absent without `next_contribution`; the overdue line; `Meta batida`; `Reserva Livre`.
8. History: `Guardado`, `Tirado`, `Previsto`, note, empty, error with retry, skeleton. It refetches after Guardar, Resgatar, an edit and a delete. The route opens from the card and redirects when locked.
9. With a history cached, Guardar still moves the card and the total at once, and rolls back on failure.
10. Typecheck, lint, coverage above 90%.

## 6. Slices

**Slice 1, what the entry is (15 min).** Models: `src/entities/transaction/ui.tsx:17-33` (caption helpers), `src/widgets/transaction-list/ui.tsx:40,91` (`useCategories` next to the row), `src/features/pay-bill/ui.tsx:109,190-192` (date label, chips, opening date). Red: acceptance 1 to 6.
- `TransactionRow` gains an optional `categories`; `isDeposit(transaction, categories)` is exported beside it and used by the edit sheet too. Pass it in `transaction-list` and `transactions-card`. A fatura never holds these entries; the report's `Últimos gastos` receives them from the API and drops deposits, as its total does.
- Edit sheet: for a deposit, `CategoryChips` with Economia (`is_savings`, kind `bill`) and its children, then the `CategoryPicker` as it is.
- `move-cofrinho/ui.tsx`: `date` state and `DateChips`; `Move` in `entities/cofrinho/model.ts:14` gains `date`. Two labels, one `RULE_COPY` line.
- Traps: `category.is_savings` is true only on Economia, so a child needs the list. There are two Economia-side parents: `Resgate` is income with `is_savings`, never list it. Test the deposit on the **stored** category, or the cofrinho row vanishes when another is picked. Do not loosen `pickable`: Lançar uses it. `Gastos` now appears twice in the hero test. `edit-transaction/ui.test.tsx:246` asserts the old resgate chip and must change.

**Slice 2, the cofrinho card and its history (15 min).** Models: `src/widgets/savings/ui.tsx:47-62` (captions), `src/widgets/card-fatura/ui.tsx:88-118` (FlashList, empty text, title from data), `src/app/transactions.tsx:19-24` and `src/app/_layout.tsx:90` (route, lock, native header), web `widgets/cofrinhos/cofrinho-card.tsx:119-148` (cadence words). Red: acceptance 7 to 9.
- `useMovements(categoryId)` in `entities/transaction/model.ts`, key `["transactions", "movements", categoryId]`, `limit: 200`, same `pendingIds` filter as `useTransactions`.
- `src/widgets/cofrinho-movements/ui.tsx` and `src/app/cofrinhos/[id]/movements.tsx`, `nativeHeader`, title the cofrinho's name, else `Movimentos`. Rows are `ListRow`, not pressable; caption `nearDay(date, today)` and the note; a resgate has the income tone.
- `TextLink` `Movimentos` under the card buttons, goals only.
- Traps: do not key it under `["cofrinhos"]` as the web does: `patchBalance` (`entities/cofrinho/model.ts:17-32`) rewrites every query there and would crash on an array. Under `["transactions"]` every existing refresh reaches it. The API returns future series entries first: without `Previsto` they read as money already saved. It is a pushed screen, not a form sheet, because FlashList would be stretched by the sheet. Weekday comes from `getUTCDay()`.

## 7. By hand, iPhone 17e

Guardar with the calendar open: the button is reachable by scrolling. Deposit 100, take back 100: Economia, Saldo and `Gastos` end where they started, and the two rows read `Guardado` and `Voltou pra conta`. Move a deposit to another cofrinho. Long cofrinho name in the row title and the history header. Escuro once on the card and the history. `.maestro/savings.yaml` still passes.

## After the review

The Resgatar sheet keeps its cofrinho once seen, because emptying Reserva Livre drops it from the list. An unknown id in the history reads `Cofrinho não encontrado`. A past deadline without a target reads `Prazo vencido em out 2025`: the server marks `overdue` only with a target. The history shows the latest 200 movements and does not say when it cuts.

## Out of scope

Planilha, repeat and note in Guardar, `Foco atual` and the other web badges, filters, Meta Global, `este mês` line, editing or deleting a cofrinho from Economia (Ajustes › Categorias does it), the two server gaps.
