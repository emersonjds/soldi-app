# SOLM-110: Cartões in the app (screen brief)

Source: `soldi-web` `docs/specs/cards/SOL-297.md` (money rules win), D30 (b superseded by D72), D73. Improve `/cards` in place: no new screen, no tab.

**User goal:** in 5 s see, per card, how much leaves the Saldo, when, and until which day purchases still join. Log a purchase on a card in 3 taps plus digits.

## 1. Gate: `useFeature("cards")`

| Surface | Off (everyone, unchanged) | On (owner) |
|---|---|---|
| `/cards` list | name, `Fecha dia · entra dia`, selected month's total, `FaturaStatusPill` | text-line rows (§3), ignores the selected month |
| `/cards` empty body | `Cadastre o cartão para lançar compras nele e ver a fatura.` | `Cadastre seu cartão. Cada compra nele se junta numa fatura só.` |
| Bills card header on Mês | `Ver todas` | `Ver cartões` + `Ver todas`, only when the month has a card row |
| Ajustes `Cartões` row | no caption | caption `Faturas de cada cartão` |
| Card sheet (new and edit) | on edit, closing-day hint; no limit field, request has no `credit_limit` key | same hint, plus the limit field |
| `/cards/[id]` | as today, pencil `Editar cartão` | same screen, same pencil |

The Ajustes row, the routes and the pencil already ship to everyone and stay. No second `Editar cartão` button: the pencil is the app's version of the web text button.

## 2. Flow and taps (on)
- Mês > `Ver cartões` (1 tap), or Ajustes > `Cartões` (2). A month without a fatura row has no link; Ajustes remains.
- Row tap > `/cards/[id]?month=<month of the leading fatura>` (pay, pencil, purchases unchanged).
- `Lançar compra` > `/add-transaction?cardId=<id>`: `Gasto do dia`, today, that card chip selected, keypad ready. Chips stay changeable.
  - Taps: today `+`, card chip, category, `Salvar` = 4 + digits; new `Lançar compra`, category, `Salvar` = 3 + digits.
- Global `+` unchanged (`Saldo` preselected). An unknown or absent `cardId` leaves `Saldo`.
- `+` FAB stays as `Novo cartão`.
- `Ver cartões` sits in the bills card header's trailing slot, `flex-row flex-wrap justify-end gap-x-4`, each link 44 pt high, so large text wraps instead of clipping.

## 3. Row (390 pt)
One card per surface, 12 pt apart, 16 pt margins. Order: the day the leading money leaves, then name (pt-BR).
```
[icon] Nubank                  R$ 240,00
       Sai do saldo dia 10/01 · fatura fechada
       Juntando para 10/02: R$ 80,00
       Entram compras até 02/02
       Limite R$ 5.000,00
[            Lançar compra             ]
```
- Words, line order, leading fatura and rare cases: exactly `web/src/widgets/cards/card-row.ts` (port it, do not rewrite). `· fatura fechada` and `Juntando para` only when a closed fatura waits.
- `dd/mm`; year only when not near (`nearDay`).
- Corrected with the web's review (SOL-297, "Settled in review"):
  - A payment that differs from the fatura total, earlier, later or larger, shows the paid amount next to its day: `R$ 200,00 marcada para 08/01`.
  - A payment marked ahead on an empty closed fatura still leads.
  - A fatura of an earlier month marked for a day after today stays, read from the current month's view.
  - Two closed faturas still to leave: the first to leave leads, the other is a muted line, `Fatura de janeiro marcada para 10/02: R$ 240,00`.
  - `Juntando para` uses the payment date and amount when there is one; a next fatura that already left reads `Fatura de fevereiro saiu dia 04/01: R$ 80,00`.
  - `fora do saldo · passou para` only for a fatura due from the opening date on.
- The top area (all but limit, retry, button) is one pressable; `Lançar compra` (outline, full width, `min-h-11`) is its sibling, never nested.
- Limit: last line, caption muted, only when set. No remaining, percentage, bar, warning or colour. Never on the fatura screen.
- Large text: font scaling stays on. Name up to 2 lines then ellipsis; amount one line, never shrinks, wraps below the name when both do not fit (`flex-wrap`). Other lines wrap, never truncate.
- No tier colour, no red, no pill, no late/owed/unpaid wording. Thermometer colours do not appear on this screen.

## 4. States (on)
| State | Screen |
|---|---|
| Loading (cards, settings, months, faturas first read) | two skeleton rows |
| A card still loading after the first load | its row shows `—` without retry; the other rows stay |
| No card | `Nenhum cartão ainda` / §1 body / `Adicionar cartão`; no FAB |
| One / several | same row; list, no special hero, no summed total |
| No fatura yet (empty) | `R$ 0,00`, `Sai do saldo dia …`, `Entram compras até …`; fatura screen: `Nenhuma compra neste cartão em <mês>.` |
| Marked, already left, paid early, part paid, month removed | lines from `card-row.ts` |
| Card list fails, no cache | existing `ErrorState` with retry |
| A total fails | name, days, limit, button stay; amount `—` (label `valor indisponível`) + `Tentar de novo`, which refetches that card |
| Offline with cache | cached rows stay, even if a refetch errored |
| Offline without cache | same as the error states above |
| No limit | no line, no prompt |
| Archived card | not listed; no `Editar cartão` on its fatura (already so) |
| Saving / save fails | `Salvar` disabled with spinner; existing `Não foi possível salvar. Tente de novo.` |
| Locked | redirect to Mês, as today |
| Biometrics / notification permission | nothing new; reminder links to `/cards/[id]` unchanged |

Pull to refresh refetches cards, settings, months and faturas.

## 5. Card sheet
- On, after the two day fields and the hint: label `Limite (opcional)`, hint `Só um lembrete. O Soldi não calcula quanto sobra.`, placeholder `Ex.: 5.000,00`.
- `Input`, `number-pad`, digits fill from the cents (`500000` shows `5.000,00`), at most 12 digits, text >= 16 px. Empty or zero = no limit. No new error.
- Edit prefills `card.credit_limit`. Send: on and filled = decimal string; on and empty = `null`; off = key absent (create and edit), so a saved limit is never erased.
- Everyone, with the feature on or off (decided after the brief: the days move past faturas for every user). Edit only, under the day fields: `Vale também para compras já anotadas. Faturas que já saíram podem mudar, e o Saldo junto.` No dialog.
- Button stays `Salvar`; name and two days are enough.

## 6. Screen reader
- Row: `Nubank: R$ 240,00, sai do saldo dia 10/01. Abrir fatura`; closed: `…, fatura fechada; juntando R$ 80,00 para 10/02. Abrir fatura`. `accessibilityHint` = the `Entram compras até` line and notes (the label hides them on iOS).
- Limit: separate readable text, not in the row label. Card icon decorative.
- `Lançar compra no Nubank`, `Tentar de novo no Nubank`, `Novo cartão`, `Editar cartão`, `Ver cartões`, input `Limite (opcional)`.

## 7. Session read on return to the app
Today `useFeature` returns `!session.isError && (…)`, so a network drop during the foreground refetch hides the feature. Change to `session.data?.features?.includes(feature) ?? false`: TanStack Query keeps the last data on a failed refetch. Still off when never read, on 401 or sign-out (data `null`), and when the API omits the field. Applies to every feature; update its comment and the test that expects off after a failed refetch.

## 8. Decisions (vote)
| Question | Winner and trade-off |
|---|---|
| Second edit button on the fatura | Pencil only: less discoverable than text, but no duplicate action |
| Limit input | Cents mask: no decimal parsing or float, but unlike the web's free typing |
| Large text | `flex-wrap`: no `fontScale` branch; wrap point varies by name |
| `Ver cartões` place | Header, wrapping: matches the web spec; header can grow to two lines |

## 9. Files and model to copy
| File | Change | Copy from |
|---|---|---|
| `src/entities/session/model.ts` | §7 | in place |
| `src/widgets/card-list/card-row.ts` (new) | rows and order | web `widgets/cards/card-row.ts` + its test |
| `src/widgets/card-list/ui.tsx` | on/off branch, queries, row | web `widgets/cards/cards.tsx` (`useCardRows`); off branch as is |
| `src/entities/month/model.ts` | export `monthQuery` options | `entities/bill/queries.ts` `faturaQuery` |
| `src/app/add-transaction.tsx`, `features/add-transaction/{ui.tsx,model.ts}` | `cardId` param as default value | `useLocalSearchParams` in `src/app/cards/[id]/index.tsx` |
| `src/features/edit-card/{ui.tsx,model.ts}` | §5 | existing name field |
| `src/widgets/month-overview/bills-card.tsx` | link | existing `Ver todas` |
| `src/widgets/settings-menu/ui.tsx` | caption | `MenuRow` `caption` prop |
| `src/shared/api/schema.d.ts` | `gen:api` at the API tag with `credit_limit` (pin moves from `v0.30.0` to `v0.31.0`) | `package.json` script |

`FaturaStatusPill` stays for the off branch.

## 10. Acceptance criteria (Jest)
1. Off: `/cards` renders today's caption and pill, no `Lançar compra`, no `Limite`; existing tests pass unchanged.
2. Off: create and edit bodies have no `credit_limit` key; no limit field; the closing-day hint shows on edit, as for everyone; no `Ver cartões`, no Ajustes caption.
3. On: a gathering card shows amount, `Sai do saldo dia`, `Entram compras até` and no pill.
4. On: a waiting closed fatura leads, with `· fatura fechada` and `Juntando para dd/mm: R$ …`.
5. On: rows are ordered by leaving date, then name; changing the selected month changes nothing.
6. On: an empty card shows `R$ 0,00`; no card shows the new empty copy and `Adicionar cartão`.
7. On: `Limite R$ 5.000,00` only when set; a total above it adds no text.
8. On: a failed fatura read shows `—`, `valor indisponível` and `Tentar de novo`; a failed cards refetch with cache keeps the rows.
9. Row press pushes `/cards/[id]` with the leading month; button press pushes `/add-transaction` with `cardId` and not the fatura.
10. Add sheet with `cardId` has that chip selected and saves `card_id`; without it, `Saldo`.
11. On: limit `500000` sends `"5000.00"`; empty or `0` sends `null`; edit prefills; the hint shows on edit only.
12. On: `Ver cartões` appears only when the month has a card row and pushes `/cards`.
13. Accessibility labels of §6 are present.
14. `useFeature` stays true after a failed refetch; false with no data, `null` session or missing field.

## 11. Build slices (15 min each)
1. Gate and list: `gen:api`, §7, `card-row.ts`, `monthQuery`, `card-list` on/off with rows, limit line and states. Criteria 1, 3-8, row part of 9 and 13, 14.
2. Actions: card sheet, `cardId` prefill, `Ver cartões`, Ajustes caption. Criteria 2, 9-13.

Out of scope: the SOL-296 toast `Anotado no …` (the app does not have it; SOLM-105 covers it). The existing `Fatura de … passou para …` toast stays.
