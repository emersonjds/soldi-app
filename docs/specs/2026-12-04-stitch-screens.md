# Stitch screens on mobile, mocked first (SOLM-67)

## 1. Information architecture

Rules applied: the tab bar holds only daily destinations; settings-grade screens push from Ajustes; creation and short edits are sheets; a screen reachable from two places has one canonical route; every pushed screen has native back, every sheet closes by handle/X, every full-screen modal has an explicit exit. Every root route outside `(tabs)` and `(auth)` checks the lock itself, same as `src/app/lancar.tsx`.

Route naming: new files use English slugs (global language rule; `(auth)/sign-in`, `(tabs)/month`, `(tabs)/settings` already do). Q1 decided (§3.3): `lancar` → `add-transaction`, `contas-fixas` → `bills` in SOLM-67; read every `/lancar` and `/contas-fixas` below as the new name.

Sheet rule: a sheet gets its own route only when two or more screens open it (`lancar`, `transaction/[id]`). A sheet owned by one screen is an in-screen Tamagui `Sheet`, no route.

### 1.1 Navigation tree

- `src/app/index.tsx` — redirect only: no session → `(auth)/sign-in`; session and not onboarded → `onboarding`; else `(tabs)/month`.
- `(auth)` — full screen, no tab bar, no lock.
  - Entrar — `src/app/(auth)/sign-in.tsx` — done. Links: "Criar conta", "Esqueci minha senha".
  - Criar conta — stack push — `src/app/(auth)/sign-up.tsx` — from Entrar; back → Entrar; success → `index` redirect — SOLM-69.
  - Redefinir senha — stack push — `src/app/(auth)/reset-password.tsx` — from Entrar; back → Entrar; sent state ("Enviamos um link…") on the same screen, button "Voltar para entrar" — SOLM-69.
- Onboarding — full-screen modal — `src/app/onboarding.tsx` (3 steps as internal state, not routes) — from `index` on first run; no back on step 1, step back on 2–3; "Tudo pronto!" → `tour` — SOLM-39.
- Tour — full-screen modal — `src/app/tour.tsx` — from onboarding end and Ajustes › Ajuda; "Pular"/last card → `router.back()` or `(tabs)/month` on first run — SOLM-39.
- `(tabs)` — 5-item bar: Mês · Para onde vai · [+] · Economia · Ajustes.
  - Mês — tab — `src/app/(tabs)/month.tsx` — default landing — SOLM-68.
  - Para onde vai — tab — `src/app/(tabs)/spending.tsx` — SOLM-35.
  - [+] — not a route; the center button pushes `/lancar`. The current `AddTransactionFab` on Mês is removed (one entry point). Architect picks custom `tabBar` vs `tabBarButton` on a never-rendered route.
  - Economia — tab — `src/app/(tabs)/savings.tsx`, segmented Cofrinhos / Meu ano as local state — SOLM-36.
  - Ajustes — tab — `src/app/(tabs)/settings.tsx` — SOLM-40.
- Lançar — sheet — `src/app/lancar.tsx` — done. From [+], Mês empty state "Lançar agora". Repetir/Parcelar (SOLM-46) and subcategories via "Ver todas" (SOLM-47) live inside the sheet, no route. "Transformar em conta fixa ›" → `router.replace("/contas-fixas?new=1&amount=…&categoryId=…")`.
- Editar lançamento — sheet — `src/app/transaction/[id].tsx` — from a lançamento row (swipe "Editar" or tap) on Mês, Lançamentos, Para onde vai. Lançar form prefilled; when the entry belongs to a series it adds the SOLM-33 block (scope radios, Meses na série, date helper). "Excluir" opens a confirmation step inside the same sheet. Close → `router.back()` — SOLM-33.
- Lançamentos (mês inteiro) — stack push — `src/app/transactions.tsx?categoryId=&day=` — from Mês "Ver o mês inteiro ›", Mês alert "Ver o dia ›" (`day`), Para onde vai "Ver todas as transações de X" (`categoryId`); back → origin — SOLM-68 (filter params SOLM-35).
- Posso comprar isso? — stack push — `src/app/can-i-afford.tsx` — from Mês "Próximos meses" end chip; back → Mês. Writes nothing — SOLM-34.
- Contas fixas — stack push — `src/app/contas-fixas.tsx?new=&amount=&categoryId=` — done. Canonical bill screen: from Ajustes › Organização, Mês "Contas do mês › Ver todas", Lançar "Transformar em conta fixa". Back → origin (`headerBackTitle` must stop being hard-coded "Ajustes"). Add/edit, monthly change/skip (SOLM-61), parcelado/excluir (SOLM-62) are in-screen sheets; summary + filter chips at the top (SOLM-64).
- Cartões — stack push — `src/app/cards/index.tsx` — from Ajustes › Organização; add/edit card is an in-screen sheet — SOLM-63.
  - Fatura — stack push — `src/app/cards/[id].tsx` — from a card row, and from a fatura row in Mês "Contas do mês"; back → origin — SOLM-63.
- Categorias — stack push — `src/app/categories.tsx` — from Ajustes › Organização; "+" sheet (Categoria/Subcategoria) and row "⋮" are in-screen — SOLM-38.
- Termômetro — stack push — `src/app/thermometer.tsx` — from Ajustes; four limits + strip preview, Saldo inicial, Moeda — SOLM-40.
- Minha conta — stack push — `src/app/account.tsx` — from Ajustes › Conta and the header avatar on every tab; nome, e-mail, senha (in-screen sheet), "Excluir conta" (in-screen sheet, password confirmation) — SOLM-40.

Ajustes root holds only rows and two inline controls: Aparência swatches (tap applies, no screen) and Dados › "Apagar lançamentos" (in-screen sheet, mês/ano/tudo + "digite APAGAR"). "Sair" is the last plain red row; the "Sair" link on Mês goes away.

### 1.2 Headers and the selected month

| Screen | Title | Avatar | Month switcher |
|---|---|---|---|
| Mês | "Olá, {nome}" left | right → `account` | yes, pill under header |
| Para onde vai | "Para onde vai" left | right → `account` | yes |
| Economia › Cofrinhos | "Economia" left | right → `account` | no (balances are now) |
| Economia › Meu ano | "Economia" left | right → `account` | year pill "‹ 2026 ›" |
| Ajustes | "Ajustes" left | no (Conta row is right there) | no |
| Pushed screens | native header, title + back | no | no; they read the shared month |

Selected month is **shared across tabs** (one client-only zustand store, `entities/month`, default = São Paulo today): "Ver tudo" from Mês must land on the same month in Para onde vai, Contas fixas and Lançamentos, so no screen needs a `month` param. Meu ano's year starts at the shared month's year and stays local.

### 1.3 Content order (top → bottom) and primary action

- **Mês** — header; month pill; hero (Saldo hoje + tier pill, Projetado + tier pill, alert banner "Dia 23 fica no vermelho · Ver o dia ›" when present); Entradas / Saídas / Projetado strip; "Para onde foi a entrada" bar; Contas do mês (filter chips, rows with inline Pagar); Termômetro do mês; Lançamentos (last days, "Ver o mês inteiro ›"); Próximos meses (12 tiles + "Posso comprar isso? ›"); Para onde vai mini ("Ver tudo ›"); Economia mini. Primary: [+] Lançar. Empty month: hero stays, "Nenhum lançamento ainda" + "Lançar agora".
- **Lançar** — handle + "Novo registro" + X; Entrada / Saída / Diário; amount; categoria row + "Ver todas"; Quando foi? chips; Observação; Repetir; Parcelar; "Transformar em conta fixa ›"; keypad; pinned "Salvar". Primary: Salvar.
- **Editar lançamento** — same as Lançar, prefilled; series header "Parte de uma série de 12" and scope radios above the amount; footer "Salvar" + "Excluir". Primary: Salvar.
- **Lançamentos** — active filter chip (category or day) with clear; day-grouped list (FlashList) with sticky day headers and day balance pill. Primary: row → Editar.
- **Posso comprar isso?** — amount; À vista / Parcelado (+ stepper); date; result card (before/after mini chart, verdict banner). Primary: "Simular".
- **Para onde vai** — header; month pill; donut with total; Detalhamento legend (tap filters, "Ver todas as categorias" reset chip); filtered Lançamentos preview + "Ver todas as transações de X ›". Primary: tap a category.
- **Economia › Cofrinhos** — segmented Cofrinhos / Meu ano; hero Guardado; cofrinho cards (progress, Guardar / Resgatar → in-screen sheet); "Sem objetivo" card; "Criar cofrinho". Primary: Guardar.
- **Economia › Meu ano** — segmented; year pill; annual total card; 12-row month table. Primary: none (read-only).
- **Ajustes** — Organização (Contas fixas, Cartões, Categorias); Termômetro (one row → screen); Aparência (swatches inline); Dados (Apagar lançamentos); Ajuda (Tour de boas-vindas); Conta (Minha conta); "Sair". Primary: none.
- **Contas fixas** — month summary (total, pago, pendente) + filter chips; list; "+" → add sheet. Primary: Pagar on row.
- **Cartões** — card list (name, fatura do mês, vencimento); "+" add sheet. **Fatura** — total + due date + status; month's entries. Primary: Pagar fatura.
- **Categorias** — sections Entrada / Conta / Diário / Economia, subcategories indented; "+" sheet. Primary: "+".
- **Onboarding** — step dots; one question per step; "Continuar"; "Pular por agora" on step 2. **Tour** — 4 swipe cards, page dots, "Pular" / "Começar".
- **Auth** — logo dots + wordmark + "Seu mês no verde."; fields; primary button; secondary link.

### 1.4 Cross-screen links

| From | Element | Target | Params |
|---|---|---|---|
| any tab header | avatar | `/account` | — |
| Mês | alert "Ver o dia ›" | `/transactions` | `day=YYYY-MM-DD` |
| Mês | Contas do mês "Ver todas" | `/contas-fixas` | — |
| Mês | fatura row in Contas do mês | `/cards/[id]` | `id` |
| Mês | lançamento row | `/transaction/[id]` | `id` |
| Mês | "Ver o mês inteiro ›" | `/transactions` | — |
| Mês | Próximos meses tile | stays on Mês, sets shared month | — |
| Mês | "Posso comprar isso? ›" | `/can-i-afford` | — |
| Mês | Para onde vai "Ver tudo ›" | `/(tabs)/spending` | — |
| Mês | Economia mini card | `/(tabs)/savings` | — |
| Mês empty | "Lançar agora" | `/lancar` | — |
| Para onde vai | "Ver todas as transações de X" | `/transactions` | `categoryId` |
| Lançar | "Transformar em conta fixa ›" | `/contas-fixas` (replace) | `new=1&amount&categoryId` |
| Ajustes | Tour de boas-vindas | `/tour` | — |

### 1.5 Departures from the brief and frames

- **One header row, no wordmark bar.** Frames stack "• Soldi · Title · avatar" above a greeting/hero; that pushes the balance ~56px down on the daily path. Nubank, Inter and PicPay homes open on greeting + avatar with the balance right under it.
- **Avatar pushes Minha conta, no profile menu.** A menu would duplicate Ajustes › Conta and "Sair" (two routes for one thing). Nubank, Inter and PicPay all open the profile screen straight from the avatar.
- **Ajuda keeps one row** (tour replay); "Como funciona" with no content of its own would be an orphan.
- Out by rule: bell, "Plano Pro" badge, CDI card, "Dica inteligente", "Mantendo este ritmo" copy, Notificações screen (12).

### 1.6 Open questions (ux, architect)

1. Rename `lancar` → `add-transaction` and `contas-fixas` → `bills` now, before more links point at them? **Vote yes.** Cost: one redirect + a few `href`s and tests; later it's every new link.
2. Drop Para onde vai "Top categorias" bars? They repeat the legend's %. **Vote drop.** Loses a quick visual rank; the donut already shows it.
3. One edit route `transaction/[id]` for every entry vs a separate series-only sheet? **Vote one route.** One form to keep in sync; slightly busier sheet for series members.
4. Fatura: row in Mês "Contas do mês" + Cartões in Ajustes vs a Cartões block on Mês. **Vote row + Ajustes.** Keeps Mês length; a heavy card user scrolls one row less than they would like.
5. Pushed screens over tabs hide the tab bar (root `Stack`). **Vote keep hidden.** Native-standard and frees space; user must go back to switch tabs.

## 2. Screen briefs

Mocked screens carry no "dados de exemplo" marker (owner); the mock must look like a real November 2026 for "Emerson". Money in mocks is a Decimal string (`"1842.10"`); any derived figure (Posso comprar, %, totals) is computed in integer cents, never float.

### 2.0 Rules every screen inherits (not repeated below)

| Topic | Rule |
|---|---|
| Loading | `Skeleton` shaped like the real layout (same card heights), shimmer; never a centered spinner on a full screen. Pull-to-refresh keeps content and shows the native refresh control. |
| Error (whole screen) | `ErrorState`: "Não deu para carregar" / "Confira a internet e tente de novo." / button "Tentar de novo". Offline (network failure, no HTTP status): "Sem internet" / "Quando a conexão voltar, toque em Tentar de novo." Never server text. |
| Error (one card on a multi-card screen) | Inline in the card: "Não deu para carregar esta parte." + link "Tentar de novo"; the rest of the screen stays. |
| Save error | Toast "Não foi possível salvar. Tente de novo."; optimistic change rolls back; sheet keeps input. |
| Undo | Reversible destructive actions (excluir lançamento/conta fixa/categoria, pular mês, pagar) run optimistic and show `UndoToast` "{O que aconteceu} · Desfazer" for 5 s. Delete is deferred: the request fires when the toast expires (app killed = nothing deleted). Typed confirmation only for bulk/irreversible: Apagar lançamentos ("APAGAR"); Excluir conta asks for the password (API rule). |
| Haptics | Selection: chip, segmented, month change, switch. Light impact: [+], primary buttons. Success notification: Pagar, Guardar, save done. Warning notification: undo toast of a delete. Error notification: failed save. |
| Tier | Always `TierPill` (word + dot); never a bare color. Icons on red/amber states (alert triangle, clock) in addition to color. |
| Targets/inputs | ≥ 44 pt hit area (pill-sized controls get `hitSlop`); text inputs 16 pt; money entry is the in-app keypad (SOLM-32), never the system numeric keyboard. |
| A11y | Every icon-only button has the label given below; money reads as "1.842 reais e 10 centavos" via the `Money` label; tier pills read "faixa Confortável". |

### 2.1a Mês home — SOLM-68

Order: header "Olá, {nome}" + avatar · `MonthSwitcher` · hero card · strip card · Contas do mês · Termômetro do mês · Lançamentos · Próximos meses · Para onde vai mini · Economia mini. Primary: [+].

**Strings.** Avatar a11y "Minha conta". Switcher a11y "Mês anterior" / "Próximo mês"; label "Novembro 2026" (tap → current month, a11y hint "Voltar para o mês atual").
- Hero: "Saldo hoje", `Money` hero, `TierPill`. Past month: label "Fechou o mês com" (`balance_today` is the month-end balance when the month is over). Future month: label stays "Saldo hoje" (`balance_today` is today's real balance for any month not yet over; the API has no month-start figure) — corrected, §3.2.
- Strip card (3 columns, icon + label + money): "Entradas" (arrow up, income text), "Saídas" (arrow down), "Projetado" (trend icon) + `TierPill`. Caption under Projetado: "no fim do mês".
- Alert banner inside strip card when a future day < 0: triangle icon + "Dia 23 fica no vermelho: R$ -675,00" + link "Ver o dia ›".
- "Para onde foi a entrada" bar, legend "Gastos", "Guardado", "Livre", each "R$ 2.259,56 · 35%" (D54 split from `totals`, port of `soldi-web` `entities/month/split.ts`; the frame's Contas/Diário cut is not a D54 figure) — corrected, §3.2.
- Contas do mês: title "Contas do mês", caption "5 contas · 3 a pagar", link "Ver todas"; chips "Todas" / "A pagar" / "Pagas"; rows = SOLM-37 `BillRow` (caption "Vence dia 10/11"; overdue: clock icon + "Venceu dia 02/11", pill "Vencido", tinted row); fatura row caption "Fatura · vence dia 15/11", chevron. Max 5 rows.
- Termômetro do mês: title "Termômetro do mês"; 5-segment strip with each word under its segment; marker "Hoje"; one line "Hoje você está em Confortável. Abaixo de R$ 1.000,00 vira Apertado." (teaches the next threshold; no Entradas/Gastos repeat).
- Lançamentos: title "Lançamentos"; day headers "Hoje, 10 nov" / "Ontem, 9 nov" / "sex, 7 nov" with compact `TierPill` of the day's balance; row caption "Diário" / "Conta" / "Entrada"; series badge "↻ 3/12"; income amount "+R$ 6.361,60"; future rows muted with caption "Previsto"; last 3 days; footer "Ver o mês inteiro ›".
- Próximos meses: title "Próximos meses"; 12 tiles from the current month (`GET /api/forecast` runs today → end of month +11; web `monthsAhead(forecast, 12)`), tile "nov 2026" + the month's lowest projected balance + compact `TierPill` — corrected, §3.2; first red tile: 2 px Crítico border + triangle icon; end chip "Posso comprar isso? ›".
- Para onde vai mini: title "Para onde vai", top 4 rows (icon, name, money, "45%", thin bar), link "Ver tudo ›".
- Economia mini: title "Economia", "Guardado" + money, top 2 cofrinhos "R$ 3.200,00 de R$ 10.000,00 · 32%".
- Empty month: hero and strip stay; Lançamentos card = `EmptyState` "Nenhum lançamento ainda" / "Lance o que entrou e o que saiu, e o Soldi projeta o fim do mês." / "Lançar agora".

**Lançamentos (mês inteiro)** pushed screen (same card): native title "Lançamentos"; filter chip "Dia 23 ✕" or "Mercado ✕" (a11y "Tirar filtro"); FlashList, sticky day headers with day balance pill; empty filter: "Nada neste dia." / "Nada nesta categoria em novembro."

**Interactions.** Tap lançamento → `/transaction/[id]`. Swipe left on lançamento → "Editar" / "Excluir" (undo toast "Lançamento excluído · Desfazer"). Tap Pagar → optimistic "✓ Pago", success haptic, tap again unpays (SOLM-37). Tap Próximos meses tile → sets shared month, scrolls to top, selection haptic. Pull-to-refresh. Each card loads/fails independently.

**Mock.** Nov 2026, today 10/11. Saldo hoje R$ 1.842,10 (Confortável); Entradas R$ 6.361,60; Saídas R$ 4.256,50; Projetado R$ -312,40 (Atenção); day 23 at R$ -675,00 (Crítico). Bills: Aluguel R$ 2.259,56 pago; Luz (Enel) ≈ R$ 284,10 variável; Internet Fibra R$ 149,90; fatura Nubank R$ 1.562,94; Seguro Auto R$ 380,00 vencido em 02/11. 14 lançamentos over 5 days incl. Netflix "↻ 3/12", salary +R$ 6.361,60 on 05/11, 2 future "Previsto". 12 tiles nov 2026 → out 2027, março 2027 first red (R$ -420,00). 3 cofrinhos.

**Acceptance.**
- [ ] At 390×844 the Saldo hoje figure and the Projetado figure with its tier word are both visible without scrolling.
- [ ] Every balance colored by tier also shows the tier word; alert banner has an icon and the day number.
- [ ] "Ver o dia ›" opens Lançamentos filtered to that day; "Ver o mês inteiro ›" opens it unfiltered on the same month.
- [ ] Changing month on Mês then opening Para onde vai shows the same month.
- [ ] Empty month shows "Nenhum lançamento ainda" and "Lançar agora" opens the Lançar sheet.
- [ ] Failing one card's query shows the inline retry in that card only.

### 2.1b Para onde vai — SOLM-35

Order: header "Para onde vai" + avatar · `MonthSwitcher` · donut card · "Detalhamento" · filtered list. Primary: tap a category. Frame's dark banner, "Composição de Gastos", "Dentro da média" and "Top categorias" are out (Q2).

**Strings.** Donut center "Total de saídas" + `Money` hero. Legend title "Detalhamento", caption "Toque para filtrar". Row: name, caption "53,1% das saídas", `DeltaChip` "▲ 18%" (expense text on expense-soft) / "▼ 6%" (income text) / "= 0%" (muted) / "novo" (no last month), money. Row a11y "Cartão Nubank, R$ 1.562,94, 36,7% das saídas, 18% a mais que outubro". Selected row: brand-soft background + check icon. Reset chip "Ver todas as categorias". List title unfiltered "Últimos gastos", filtered "Lançamentos de Mercado" + chip "3 lançamentos"; CTA "Ver todas as transações de Mercado ›". Empty: "Nenhum gasto em novembro" / "Quando você lançar uma saída, ela aparece aqui por categoria." / "Lançar gasto".

**Interactions.** Tap slice or legend row → filter (selection haptic), tap again or reset chip → clear. Filter is local state, cleared on month change. Lançamento row tap/swipe same as Mês. Pull-to-refresh.

**Mock.** 8 categories: Aluguel & Condomínio 45% (> 40%), Cartão Nubank 31% (+18%), Mercado 9% (-6%), Energia 6% (+4%), Transporte 4%, Lazer 3% (novo), Saúde 1,2%, Farmácia 0,8%; donut groups < 2% as "Outras". Mercado has 3 entries (Pão de Açúcar R$ 184,31, Feira Livre R$ 42,50, Hortifruti R$ 56,80).

**Acceptance.**
- [ ] Percentages are the server's `pct` (`CategoryShare`/`CategoryGroup`), shown as sent; the client computes none — corrected, §3.2.
- [ ] Every delta chip shows arrow + sign + number, not color alone.
- [ ] Tapping a category filters the list and shows the reset chip; reset restores "Últimos gastos".
- [ ] "Ver todas as transações de X" opens Lançamentos filtered by that category, same month.
- [ ] Empty month shows the empty state and its CTA opens Lançar.

### 2.1c Economia (Cofrinhos + Meu ano) — SOLM-36

Header "Economia" + avatar; `Segmented` "Cofrinhos" / "Meu ano" (local state, keeps last choice in session).

**Cofrinhos.** Hero "Guardado" + `Money` hero, caption "em 3 cofrinhos". Card: color dot, name, caption "Meta R$ 10.000,00 · até out 2027", `ProgressBar` + "R$ 3.200,00 de R$ 10.000,00 · 32%", caption "Faltam R$ 6.800,00 · R$ 566,67/mês até out 2027"; buttons "Guardar" (brand) / "Resgatar" (outline). Goal reached: pill "Meta atingida" with check. "Sem objetivo" card (the `parent: true` item; the API omits it at zero balance, so no zero card): caption "Guardado fora dos cofrinhos". Hero = `Cofrinhos.total_saved`; progress, "Meta atingida" and "/mês" come from `progress_pct`, `done`, `monthly_suggestion` (server), not client math — corrected, §3.2. Footer button "Criar cofrinho". Sheets: "Guardar em {nome}" / "Resgatar de {nome}", keypad, button "Guardar" / "Resgatar", errors "Informe um valor", "Você tem R$ 3.200,00 neste cofrinho". Create sheet "Novo cofrinho": "Nome", "Meta (opcional)", "Até quando? (opcional)", "Cor", button "Criar". Empty: "Nenhum cofrinho ainda" / "Separe dinheiro para um objetivo e veja quanto falta." / "Criar cofrinho". Primary: Guardar (empty: Criar cofrinho).

**Meu ano.** Year pill "‹ 2026 ›" (a11y "Ano anterior" / "Próximo ano"; next disabled at current year). Total card "Guardado em 2026" + `Money` hero, caption "8,5% das entradas do ano". Legend "Quanto da entrada foi guardado": dot + "menos de 5%", "5% a 15%", "mais de 15%". Rows newest first up to current month: month name, badge "Atual", caption "Entradas: R$ 6.500,00", money, dot + "11,9%". Future months not listed. Empty year: "Nada guardado em 2025" / "Quando você guardar em um cofrinho, o mês aparece aqui." (no CTA: read-only). Out by rule: Meta anual, Dica inteligente, Consistência, CDI.

**Interactions.** Guardar/Resgatar optimistic on card + hero, success haptic; failure rolls back. Swipe between segments not allowed (conflicts with back gesture). Pull-to-refresh both views.

**Mock.** Guardado R$ 5.416,53: Reserva de emergência 3.200,00/10.000,00 até out 2027; Viagem Chile 1.450,00/4.000,00; Notebook 766,53/766,53 (Meta atingida); Sem objetivo R$ 0,00 (so not listed). Meu ano: 11 months, Jan R$ 210,00 (3,6%), Jun R$ 1.150,00 (16,0%), Nov R$ 776,13 (11,9%).

**Acceptance.**
- [ ] Progress % is the server's `progress_pct`; "Faltam" = `target` − `balance` in cents.
- [ ] Resgatar above the cofrinho balance is blocked with the copy above.
- [ ] Each Meu ano rate shows dot + number; legend explains the three bands.
- [ ] Next-year arrow is disabled on the current year with a11y "Próximo ano, indisponível".
- [ ] Zero cofrinhos shows the empty state; "Criar cofrinho" opens the sheet.

### 2.1d Ajustes — SOLM-40

Header "Ajustes" (no avatar). Grouped list, chevron rows. Primary: none.
- "Organização": "Contas fixas", "Cartões", "Categorias".
- "Termômetro": "Faixas e saldo inicial" (caption "Crítico abaixo de R$ -500,00").
- "Aparência": "Cor do app" + 8 swatches inline (a11y "Mel e menta, selecionada" / "Violeta"); tap applies at once, selection haptic.
- "Dados": "Apagar lançamentos" (destructive text). Sheet: title "Apagar lançamentos"; `Segmented` "Este mês" / "Este ano" / "Tudo"; body "Apaga 42 lançamentos de novembro de 2026. Não dá para desfazer."; field "Digite APAGAR para confirmar"; button "Apagar" (destructive, disabled until exact match); success toast "Lançamentos apagados".
- "Ajuda": "Tour de boas-vindas".
- "Conta": "Minha conta" (caption = e-mail).
- Row "Sair" (destructive, no card) → native action sheet "Sair da conta?" / "Sair" / "Cancelar" (no undo possible; one confirm accepted).
- Footer caption "Versão 1.4.0".

**Acceptance.**
- [ ] Every row ≥ 44 pt and pushes its screen with native back titled "Ajustes".
- [ ] Swatch tap recolors brand surfaces without leaving the screen; selected swatch has a check, not only a ring.
- [ ] "Apagar" stays disabled until "APAGAR" is typed exactly; count in the body matches the scope.
- [ ] "Sair" asks once and lands on Entrar.

### 2.1e Termômetro — SOLM-40

Native title "Termômetro". Intro "O saldo de cada dia ganha uma cor conforme estas faixas." Live `ThermometerStrip` preview (words under segments) updates while typing. Four money rows: "Crítico abaixo de" R$ -500,00; "Atenção abaixo de" R$ 0,00; "Apertado abaixo de" R$ 1.000,00; "Confortável abaixo de" R$ 2.000,00; caption "Acima disso: Folga". Keypad sheet has "−/+" key (a11y "Inverter sinal"). Error: "Cada faixa precisa ser maior que a anterior." Section "Saldo inicial": field + helper "Quanto você tinha quando começou a usar o Soldi." Section "Moeda": "Real" selected; "Dólar", "Libra", "Euro" disabled with caption "em breve". Pinned "Salvar" (enabled only when changed); toast "Faixas salvas". Back with unsaved changes: discard silently is wrong → native alert "Descartar alterações?" / "Descartar" / "Continuar editando".

**Acceptance.**
- [ ] Out-of-order limits block Salvar and show the error under the offending row.
- [ ] Preview strip moves as values change, words always visible.
- [ ] Disabled currencies read "em breve" to VoiceOver and cannot be selected.

### 2.1f Minha conta — SOLM-40

Native title "Minha conta". Avatar initial (64 pt). Rows: "Nome" (tap → inline field + "Salvar"), "E-mail" (read-only), "Senha" → sheet "Alterar senha": "Senha atual", "Nova senha" (helper "Pelo menos 8 caracteres"), eye button a11y "Mostrar senha" / "Ocultar senha", button "Alterar senha", toast "Senha alterada", errors "Senha atual incorreta", "A senha precisa de pelo menos 8 caracteres". Destructive row "Excluir conta" → sheet: "Excluir conta" / "Apaga sua conta e todos os seus lançamentos. Não dá para desfazer." / field "Sua senha" (secure, eye toggle; `DELETE /api/me` requires `{ password }`, so the password replaces the typed word — corrected, §3.2) / button "Excluir conta" → Entrar. Wrong password: "Senha incorreta".

**Acceptance.**
- [ ] Avatar on any tab opens this screen; back returns to that tab.
- [ ] "Excluir conta" disabled until the password field is filled; a wrong password keeps the sheet open with "Senha incorreta".
- [ ] Password fields have secure entry and the show/hide toggle.

### 2.1g Categorias — SOLM-38

Native title "Categorias", header "+" (a11y "Nova categoria"). Sections "Entrada", "Conta", "Diário", "Economia"; row = `CategoryIcon` + name + caption "12 lançamentos"; subcategories indented with connector line, same color as parent. Row "⋮" (a11y "Opções de {nome}") → action sheet "Editar" / "Excluir"; swipe left gives the same two. Excluir = archive (`DELETE /api/categories/{id}` → 204, entries kept) → undo toast "Categoria excluída · Desfazer". Corrected, §3.2: `CategoryKind` is only `income`/`bill`/`daily`; "Economia" is the `is_savings` group (kind `bill`), its children are the cofrinhos. Delete is blocked only on a cofrinho: with balance (422 `cofrinho-not-empty`, "Esvazie o cofrinho antes de excluir.") or with a conta fixa pointed at it (422 `cofrinho-has-bill`, "Uma conta fixa usa este cofrinho."), D57. D59 lives in Editar, not Excluir: moving a used category under Economia (`category-has-entries`) or a cofrinho out of it (`cofrinho-stays`) — the "Dentro de" picker disables those targets with caption "Tem lançamentos: não dá para mover para Economia." Add sheet "Nova categoria": `Segmented` "Categoria" / "Subcategoria"; "Nome" (1–50); "Tipo" chips (Entrada/Conta/Diário) or "Dentro de" picker (Economia there creates a cofrinho); "Cor" (24 swatches = tokens `cat-1`…`cat-24`, hidden for sub; caption "Usa a cor de {pai}"); "Ícone" (lucide name); button "Criar". Empty section: caption "Nenhuma categoria de Conta." + link "Criar".

**Mock.** 4 kinds, 18 categories, Diário › Mercado with 2 subs (Hortifruti, Padaria), one category with 0 entries.

**Acceptance.**
- [ ] Subcategory rows are indented, show the parent color and no own color picker.
- [ ] Excluir shows the undo toast; Desfazer restores the row in place.
- [ ] ⋮ and swipe both reach Editar/Excluir; ⋮ target ≥ 44 pt.

### 2.1h Cartões e fatura — SOLM-63

**Cartões.** Native title "Cartões", header "+" (a11y "Novo cartão"). Row: card icon, "Nubank", caption "Fecha dia 8 · vence dia 15", right money "R$ 1.562,94" + `StatusPill` "Aberta" / "Fechada" (lock icon) / "Paga" (check) / "Vencida" (clock). Sheet "Novo cartão" / "Editar cartão": "Nome", "Dia que fecha", "Dia que vence" (1–31 wheel), button "Salvar". Empty: "Nenhum cartão ainda" / "Cadastre o cartão para lançar compras nele e ver a fatura." / "Adicionar cartão".
**Fatura.** Native title = card name. Hero "Fatura de novembro" + `Money` hero + `StatusPill` + caption "Vence dia 15/11 · fecha dia 08/11". FlashList of compras by day, parcel badge "2/10". Pinned primary "Pagar fatura" → optimistic "Paga", success haptic, toast "Fatura paga · Desfazer". Empty: "Nenhuma compra neste cartão em novembro."

**Data (corrected, §3.2).** No cards endpoint: a card is a `Bill` with `closing_day` (D28) from `GET /api/bills` (`useBills` already filters them out; Cartões selects the opposite), created/edited with the existing `useCreateBill`/`useUpdateBill`. Fatura = `GET /api/months/{month}/faturas/{card_id}` → `CardFatura` (`total`, `carried`, `paid`, `entries`, `ahead`); status word derived client-side, port `soldi-web` `entities/bill/fatura-due.ts`; "Pagar fatura" = existing `usePayBill` on the card's bill.

**Mock.** Nubank 1.562,94 Fechada; Inter 312,40 Aberta; Itaú 0,00 Paga. Nubank fatura: 11 compras, 2 parcelados (2/10, 5/6).

**Acceptance.**
- [ ] Status always shows icon + word.
- [ ] Fatura row on Mês and card row here open the same Fatura screen; back returns to origin.
- [ ] "Pagar fatura" flips status immediately and Desfazer reverts it.
- [ ] Day fields reject values outside 1–31.

### 2.1i Posso comprar isso? — SOLM-34

Native title "Posso comprar isso?". Caption "Simule uma compra. Nada é lançado." "Quanto custa?" amount (keypad). `Segmented` "À vista" / "Parcelado"; parcelado shows stepper "Parcelas" (a11y "Menos uma parcela" / "Mais uma parcela") + helper "10× R$ 100,00 (última R$ 100,01)". "Quando?" chips "Hoje" / "Escolher data". Primary "Simular". Result card: verdict banner green with check "Cabe no seu mês" + caption "O mês mais apertado fica em R$ 820,00 (Apertado)", or red with triangle "Em março você fica no vermelho: R$ -420,00"; mini chart 12 months, two series with legend "Sem a compra" (muted) / "Com a compra" (brand), red month marked by icon. After the first Simular, input changes re-simulate live (no extra tap). Error (projection fetch): standard ErrorState in the result area.

**Mock.** Projection = Mês's 12 tiles; R$ 1.000,00 em 10× fits; R$ 4.000,00 à vista turns março red.

**Acceptance.**
- [ ] Nothing is written (no POST) in any path.
- [ ] Installment split in cents: last installment absorbs the remainder.
- [ ] Verdict has icon + text; red verdict names the first negative month and value.
- [ ] Simular disabled until amount > 0.

### 2.1j Editar lançamento / série — SOLM-33

Sheet title "Editar lançamento"; Lançar form prefilled. Series block above amount: "Parte de uma série de 12" + badge "↻ 3/12"; radios "Só este" / "Este e os próximos" / "Toda a série" (third only on member 1). "Meses na série" stepper (a11y "Menos um mês" / "Mais um mês"), helper "+3× R$ 99,90 · até jan 2028" or "Remove os 6 últimos". Date helper "Os próximos também vão para o dia 10." (daily: "Só este pode mudar de dia; os próximos ficam no mesmo dia."). Footer "Salvar" (primary) + text button "Excluir" (destructive). Excluir: single entry → closes sheet, undo toast "Lançamento excluído · Desfazer"; series member → in-sheet step "Excluir quais?" with the same radios + button "Excluir 10 lançamentos" → undo toast. Toasts "Lançamento salvo", "Série ajustada para 6 meses", "Série movida para o dia 10".

**Mock.** Netflix R$ 39,90 mensal 3/12; Café R$ 8,50 diária 4/20; Notebook parcelado 10× R$ 100,00 (última R$ 100,01).

**Acceptance.**
- [ ] "Toda a série" appears only on the first member.
- [ ] Stepper helper updates per tap with count and end month.
- [ ] Series delete button names the count for the chosen scope; Desfazer within 5 s sends no DELETE.
- [ ] Non-series entry shows no series block.

### 2.1k Lançar extras — SOLM-46 (Repetir, Parcelar, conta fixa), SOLM-47 (subcategorias)

Additions to the SOLM-32 sheet, below Observação. Switch "Repetir" → chips "Mensal" / "Semanal" / "Anual" / "Diária"; "Quantas vezes?" chips "2x" "3x" "6x" "12x" "Outro" (Outro → stepper); helper "12× R$ 39,90 · até out 2027". Switch "Parcelar" (amount = total) → same count chips; helper "10× R$ 100,00 (última R$ 100,01)". Repetir and Parcelar are exclusive: turning one on turns the other off (selection haptic), no error. Link (Saída/Conta only) "Prefere uma conta fixa? Transformar em conta fixa ›" → replaces sheet with Contas fixas add sheet prefilled (amount, category). Category "Ver todas" → in-sheet list grouped by parent with search field "Buscar categoria"; picking a sub shows chip "Mercado › Hortifruti". "Salvar" label stays; toast "12 lançamentos criados" for series.

**Acceptance.**
- [ ] Only one of Repetir/Parcelar can be on.
- [ ] Helpers recompute from cents; last parcel carries the remainder.
- [ ] Transformar keeps amount and category in the bill sheet; back from Contas fixas does not reopen Lançar.
- [ ] Subcategory pick round-trips into the chip and the payload.

### 2.1l Contas fixas extras — SOLM-61, SOLM-62, SOLM-64

- **SOLM-64 summary + filters.** Top card: "Total do mês" `Money` card-size; `ProgressBar` "Pago R$ 2.259,56 · Falta R$ 2.376,94"; caption "Próximo vencimento: Luz, dia 10". Chips "Todas" / "Ativas" / "Pausadas"; empty filter "Nenhuma conta pausada." / "Nenhuma conta ativa."
- **SOLM-61 this month only.** Edit sheet gains a top section "Só em novembro": rows "Mudar o valor deste mês" (keypad sheet "{Aluguel} em novembro", button "Salvar para novembro") and "Pular novembro" → optimistic row pill "Pulada" + toast "Luz pulada em novembro · Desfazer". Swipe left on row = shortcuts "Este mês" / "Editar". Fixed bill paid with another value: same sheet, row "Pagar outro valor".
- **SOLM-62 parcelada + excluir.** Sheet switch "É parcelada" → steppers "Parcelas" and "Parcela atual", helper "até mar 2027"; row caption "Parcela 3 de 10 · até mar 2027". Footer text button "Excluir esta conta fixa" → closes sheet, undo toast "Conta fixa excluída · Desfazer".

**Mock.** 7 bills: 5 active, 1 paused (Academia), 1 parcelada (Notebook 3/10), one skipped month.

**Acceptance.**
- [ ] Summary totals equal the sum of the visible month's rows in cents; Pago + Falta = Total.
- [ ] Skip shows "Pulada" (word, not only muted color) and Desfazer restores the pill.
- [ ] Parcelada caption shows current/total and end month.
- [ ] Delete copy says "conta fixa", never "Excluir conta" (that is account deletion).

### 2.1m Onboarding + tour — SOLM-39

Step dots (a11y "Passo 1 de 3"); back chevron on steps 2–3 (a11y "Voltar").
1. "Quanto você tem hoje?" / "Some o que está na conta e na carteira. Dá para mudar depois." Keypad + "−/+" key; "Continuar".
2. "Suas contas fixas" / "Aluguel, luz, internet… o Soldi já conta com elas no mês." Suggestion chips "Aluguel" "Luz" "Internet" "Celular" "Academia" (tap → inline row: valor + "Dia"); "Adicionar outra"; added rows removable (a11y "Remover {nome}"); link "Pular por agora"; "Continuar".
3. "Tudo pronto!" check animation; "Seu saldo hoje é R$ 1.842,10 e o mês já está projetado."; "Continuar" → tour.
Tour: "Pular" top right; 4 swipe cards with page dots (a11y "Página 1 de 4"): "Entradas" — "Lance o que entra. O saldo de cada dia se atualiza sozinho."; "Saídas" — "Contas fixas e gastos do dia, cada um no seu lugar."; "Projeção" — "Se um dia vai ficar no vermelho, você fica sabendo antes."; "Economia" — "Separe dinheiro em cofrinhos e veja quanto falta." Buttons "Próximo" / last "Começar".

**Acceptance.**
- [ ] Step 1 has no back; Android back on step 1 does nothing harmful (no exit to sign-in).
- [ ] "Pular por agora" reaches step 3 with zero bills.
- [ ] Tour from Ajustes ends with back to Ajustes; first run ends on Mês.
- [ ] Relaunch after finishing never shows onboarding again.

### 2.1n Criar conta + Redefinir senha — SOLM-69

Shared top: 5 logo dots + "Soldi" + "Seu mês no verde.".
- **Criar conta.** Title "Criar conta"; "Nome", "E-mail", "Senha" (helper "Pelo menos 8 caracteres", eye toggle); primary "Criar conta"; link "Já tem conta? Entrar". Errors: "Informe seu nome", "E-mail inválido", "A senha precisa de pelo menos 8 caracteres", "Este e-mail já tem conta." + link "Entrar", fallback "Não foi possível criar a conta. Tente de novo." Success → onboarding.
- **Redefinir senha.** Title "Redefinir senha"; "Digite seu e-mail e enviamos um link para criar uma senha nova."; "E-mail"; primary "Enviar link". Sent state (always, whether the e-mail exists or not): mail icon, "Enviamos um link para {e-mail}", "Abra o e-mail no celular. Não chegou? Veja o spam."; primary "Voltar para entrar"; secondary "Enviar de novo" (cooldown label "Enviar de novo em 30 s").

**Acceptance.**
- [ ] Keyboard types: e-mail keyboard, autocomplete `email`/`new-password`; Enter moves to next field, last submits.
- [ ] Sent state is identical for known and unknown e-mails.
- [ ] Primary button shows spinner and ignores a second tap while pending.

## 2.1 Shared components

| Component | Variants / props | Used by |
|---|---|---|
| `Money` | size hero (44, cents ~55%, raised) / card (28) / row (body); tone neutral / income ("+") / expense / muted; a11y spoken value | all |
| `TierPill` | tier × size default / compact (dot + word, never dot only) | Mês, Lançamentos, Próximos meses, Termômetro |
| `StatusPill` | Pago / Pagar (button) / Vencido / Pausada / Pulada / Aberta / Fechada / Paga / Vencida / Meta atingida / Atual; each icon + word | bills, cards, cofrinhos, Meu ano |
| `DeltaChip` | up (expense) / down (income) / flat / novo; arrow + sign + % | Para onde vai |
| `Card` | default (border) / tinted (overdue, selected) / pressable | all |
| `Chip` | filter (single select) / suggestion / removable (✕) / link ("… ›") | Mês, Para onde vai, Lançar, onboarding |
| `Segmented` | 2–4 options, pill, brand fill selected | Lançar, Economia, Apagar, Posso comprar, Categorias |
| `MonthSwitcher` | month / year; disabled arrow state; tap label → current | Mês, Para onde vai, Meu ano |
| `ProgressBar` | 6 pt; tone brand / tier / income; optional label | cofrinhos, Contas fixas summary, Para onde vai mini |
| `StackedBar` | "Para onde foi a entrada" 4 segments + legend | Mês |
| `ThermometerStrip` | 5 segments + words; marker optional; preview mode | Mês, Termômetro |
| `DonutChart` | slices + center slot; selected slice | Para onde vai |
| `MiniLineChart` | two series + legend | Posso comprar |
| `ListRow` | 40 pt `CategoryIcon` + title + caption + trailing (Money / pill / chevron / ⋮); swipe actions; muted "Previsto" | all lists |
| `CategoryIcon` | 40 / 32 pt; category color fill, white line icon; selected check | lists, Lançar |
| `SectionHeader` | title + caption + trailing link/chip | all cards |
| `DayHeader` | "Hoje, 10 nov" + compact TierPill; sticky in FlashList | Lançamentos |
| `EmptyState` | icon + title + body + optional CTA; card-inline / full-screen | all |
| `ErrorState` | generic / offline; full-screen / card-inline | all |
| `Skeleton` | block / line / circle; screen recipes per tab | all |
| `ScreenHeader` | title left + avatar right (tab) / title only (Ajustes) | tabs |
| `UndoToast` | message + "Desfazer", 5 s, warning haptic | deletes, skip, pay |
| `Stepper` | − value +, labelled buttons, min/max | Parcelas, Meses na série, onboarding |
| ~~`TypedConfirmSheet`~~ | dropped (§3.2): one user left (Apagar lançamentos), built inline in SOLM-40 | — |
| `AlertBanner` | danger / warning; icon + text + link | Mês, Posso comprar |
| `ActionSheet` | native action sheet wrapper | ⋮ menus, Sair |
| `TabBar` center `[+]` | 48 pt brand circle inside the bar (a raised button loses touches on Android) | tabs |

Already shipped and reused as-is: keypad, `BillRow`, `PayAmountSheet` (SOLM-32/37).

## 2.2 Votes (ux)

1. Rename routes now — **yes**: invisible to users, but every future deep link/notification target is cheaper; cost one redirect.
2. Drop "Top categorias" — **drop**: legend already ranks with %; loses a glanceable bar, the donut covers it.
3. One `transaction/[id]` route — **one route**: one form to learn; series members get a busier header, acceptable.
4. Fatura as Mês row + Cartões in Ajustes — **row + Ajustes**: Mês stays scannable; heavy card users pay one extra push.
5. Hide tab bar on pushed screens — **hide**: native standard, more room; switching tabs needs a back first.
6. Center [+] — `tabBarButton` on a never-rendered route, 48 pt brand circle inside the bar (a raised button loses touches on Android), `Plus` icon, a11y "Lançar", no text label, never "selected", light-impact haptic, opens `/lancar` from every tab: one entry point everywhere; costs a custom button to test.

## 3. Architecture and plan

### 3.1 Mock layer

**Scope rule (architect, challenges the "mock everything not wired" premise).** Every endpoint the Stitch screens need already exists in `schema.d.ts` (soldi-api v0.18.0), and a real read hook is the same one line as a fixture hook (copied from `soldi-web` `web/src/entities/*`). One hook per entity, so a hook Mês reads is real everywhere (owner: Mês stays real):

- **Real from day one (reads):** `useMonth`, `useTransactions`, `useForecast`, `useCategoryReport`, `useCofrinhos`, `useSettings`, `useCategories`, `useBills`, `useSession`. So Para onde vai, Cofrinhos, Posso comprar, Termômetro, Categorias and Cartões read real data.
- **Real from day one (writes on the daily path):** Lançar (+ SOLM-46/47), Contas fixas (+ SOLM-61/62/64), Editar lançamento (SOLM-33), Pagar fatura (`usePayBill`), card add/edit (`useCreateBill`/`useUpdateBill`). A mocked write over a real query is undone by the next refetch, so these never start mocked.
- **Mocked at first:** reads no real screen uses — `useSavingsYear` (Meu ano), `useFatura` (Fatura), `useTransactionCount` (Apagar) — and the writes whose rule errors/undo are not wired yet: cofrinho Guardar/Resgatar/Criar, category create/edit/archive, settings save, account name/password/delete, Apagar lançamentos, sign-up, password reset, onboarding, tour-seen.

Trade-off: fewer screens show the designed November than the owner pictured; the ones that read real data show the dev account's data (empty states included). In exchange nothing is ever wired twice and Mês, Para onde vai and Economia always agree.

**Mechanism.**

- `src/shared/api/mock.ts`, the only helper:
  ```ts
  // ponytail: stand-in for an endpoint not wired yet; scripts/check-release.sh fails a production build while any caller remains.
  export const mockResponse = async <Data>(data: Data): Promise<Data> => data;
  ```
- `src/entities/<name>/fixtures.ts`: typed fixtures (`export const savingsYearFixture = (year: number): Schemas["SavingsYear"] => ({ … })`), annotated with `Schemas["X"]` so a contract change fails `bun run typecheck`. Money as Decimal strings, the §2 November 2026 data. Fixtures stay after wiring: tests use them.
- The hook in `src/entities/<name>/model.ts` is the final hook with the final query key (the `soldi-web` key, see table); only `queryFn`/`mutationFn` differ. Wiring is a one-line swap:
  ```ts
  queryFn: () => mockResponse(savingsYearFixture(year)),
  // wired:
  queryFn: async () => dataOrThrow(await api.GET("/api/reports/savings", { params: { query: { year: String(year) } } })),
  ```
- Mocked mutation: `mutationFn: (input) => mockResponse(resultFixture(input))`; `onMutate` holds the optimistic cache patch (the code that stays, same shape as `patchRow` in `src/entities/bill/model.ts`); `onError` rolls back; **no `onSettled` invalidation while mocked** (it would refetch the fixture and erase the patch). Wiring = swap `mutationFn` + add `onSettled: () => refresh(client)`.

| Hook | Entity file | Query key | State |
|---|---|---|---|
| `useTransactions(month, categoryId?)` | `entities/transaction/model.ts` | `["transactions", month, categoryId ?? null]` | real |
| `useForecast()` | `entities/forecast/model.ts` | `["forecast"]` | real |
| `useCategoryReport(month)` | `entities/report/model.ts` | `["report", "categories", month]` | real |
| `useSavingsYear(year)` | `entities/report/model.ts` | `["report", "savings", year]` | mock |
| `useCofrinhos(month)` | `entities/cofrinho/model.ts` | `["cofrinhos", month]` | real |
| `useFatura(month, cardId)` | `entities/bill/model.ts` | `["month", month, "fatura", cardId]` | mock |
| `useTransactionCount(period)` | `entities/transaction/model.ts` | `["transactions", "count", period]` | mock |

`["forecast"]` departs from web's `["month", "forecast"]` on purpose: `patchRow` rewrites every `["month"]` query as a `MonthView`, and a `Forecast` under that prefix would crash it. Bill and transaction `refresh()` add `["forecast"]` when SOLM-68 lands. `useFatura` sits under `["month", month]` so paying/unpaying refreshes it; `patchRow` must then filter by `query.queryKey.length === 2` (SOLM-63).

**Test rule.** A fixture hook is tested exactly like a real one: `renderHook` + `createWrapper()` (`src/shared/testing/providers.tsx`), asserting `data` equals the fixture, and for mutations the optimistic patch and the rollback, as in `src/entities/bill/model.test.ts`. Wiring then only adds the `jest.spyOn(api, "GET")` call assertion (`src/entities/month/model.test.tsx`).

### 3.2 ux guesses checked against `schema.d.ts` and `../soldi-api`

| Item | Verdict |
|---|---|
| Mês hero past month "Fechou o mês com" | confirmed: `balance_today` = balance at `min(today, month end)` |
| Mês hero future month "Começa o mês com" | corrected: same rule makes it today's balance; label stays "Saldo hoje" |
| "Para onde foi a entrada" 4 segments | corrected: D54 split is Gastos / Guardado / Livre from `totals` (web `entities/month/split.ts`) |
| Próximos meses dez 2026 → nov 2027, month-end value | corrected: `/api/forecast` (no params) runs today → end of month +11; tiles start at the current month and show the month's lowest projected balance (web `monthsAhead`) |
| Password minimum 8 | confirmed: 8–128 characters (`auth/domain.ts`); wrong current password = 422 `urn:soldi:error:wrong-password`, map by `ApiError.type` |
| Excluir conta typed "EXCLUIR" | corrected: `DELETE /api/me` body `{ password }`; password field replaces the typed word |
| Sign-up name required | client-only rule (`SignUp.name` optional server-side); keep "Informe seu nome"; 409 = e-mail taken confirmed |
| Redefinir senha same sent state | confirmed: `POST /api/auth/password-reset` → 202 for any e-mail; 429 drives the cooldown |
| D59 blocks category delete | corrected: delete is archive (204); only a cofrinho blocks it (`cofrinho-not-empty`, `cofrinho-has-bill`, D57); D59 blocks *moving* in Editar |
| Category "Tipo" Economia | corrected: `CategoryKind` = `income`/`bill`/`daily`; Economia is the `is_savings` group; colors are `cat-1`…`cat-24`, icons lucide names |
| Cofrinhos shape | confirmed with corrections: `Cofrinhos { total_saved, saved_this_month, items }`; progress, done, `monthly_suggestion` from server; "Sem objetivo" omitted at zero; Resgatar = `POST /api/cofrinhos/{category_id}/withdraw`; Guardar = `POST /api/transactions` on the cofrinho category (confirm against web `withdraw-cofrinho`/`add-transaction` when wiring) |
| Cartões endpoint | corrected: none; card = `Bill` with `closing_day` (D28); Fatura = `GET /api/months/{month}/faturas/{card_id}` |
| Para onde vai % and deltas | corrected: `pct` and `delta_pct` come from `CategoryReport`; client never rounds; `delta_pct` null + `previous_amount` 0 → "novo" |
| Meu ano | confirmed: `GET /api/reports/savings?year` → `SavingsYear` (`saved_total`, `rate_pct`, `months[].rate_pct`, `forecast` flag) |
| Apagar lançamentos count | confirmed: `GET /api/transactions/count?period=` + `DELETE /api/transactions?period=`; the `period` format is read from `soldi-api` `transactions` in SOLM-40 |
| Editar série | confirmed: `Transaction.series { position, total, every, open_ended }`, `Scope` = `this`/`following`/`all` |
| Onboarding / tour | confirmed: `POST /api/onboarding { opening_balance, opening_date, currency, bills }`, `User.onboarded`/`tour_seen`, `POST /api/me/tour-seen` |
| Lançamentos `day` filter | client-side: `GET /api/transactions` filters by `month` and `category_id` only |

### 3.3 Open items decided

1. **Route rename: yes, in SOLM-67.** `lancar` → `add-transaction`, `contas-fixas` → `bills`. Churn measured: 8 references (2 routes, `_layout.tsx`, `settings.tsx`, the FAB and `src/__tests__/routes/app.test.tsx`). No redirect: no build is in a store yet (SOLM-42 open), so no outside link points at the old names.
2. **Center [+]: `tabBarButton` on a never-rendered route.** `src/app/(tabs)/add.tsx` returns `null`; its `Tabs.Screen` sets `tabBarButton: () => <TabAddButton />`, a button that ignores the tab props and calls `router.push("/add-transaction")`, so the tab is never focused. A custom `tabBar` would re-implement the four normal tabs for one button.
3. **Selected month: zustand, named here as the brief requires.** `src/entities/month/selected-month.ts`, `useSelectedMonth` (`month`, `setMonth`), default `todayISO().slice(0, 7)`, memory only (relaunch = current month). Same shape as `src/entities/session/lock.ts`. Meu ano's year stays local state.
4. **Tab bar on pushed screens: hidden, nothing to build.** Pushed routes are siblings of `(tabs)` in the root `Stack` (`src/app/_layout.tsx`). `headerBackTitle: "Ajustes"` on `bills` is dropped so back names the origin.
5. **SOLM-66 folds into SOLM-46.** Both touch the Lançar save path; SOLM-46 adds the series/installment errors and maps every save error to "Não foi possível salvar. Tente de novo." or a field message, never `ApiError.detail`.

### 3.4 Release guard

A production build never ships a mocked screen: `scripts/check-release.sh` fails when `EAS_BUILD_PROFILE` is `production` and any non-test file outside `src/shared/api/mock.ts` still calls `mockResponse`; `package.json` runs it as `"eas-build-pre-install": "bash scripts/check-release.sh"` (EAS npm hook), and preview/development builds pass.

```bash
#!/usr/bin/env bash
[ "$EAS_BUILD_PROFILE" = "production" ] || exit 0
if grep -rl "mockResponse" src --include='*.ts' --include='*.tsx' | grep -vE '(\.test\.tsx?|/mock\.ts)$'; then
  echo "Mocked screens listed above: wire them before a production build." >&2
  exit 1
fi
```

### 3.5 Cards and SOLM-67 plan

Order (user value, then dependency):

1. **SOLM-67** shell, kit, mock helper, month store (plan below).
2. **SOLM-68** Mês: `(tabs)/month.tsx`, `transactions.tsx`; real `useTransactions`, `useForecast` (+ port `months-ahead.ts`), `useCategoryReport`, `useCofrinhos`, `entities/month/split.ts`; widget `month-overview`; kit adds `ListRow`, `DayHeader`, `ThermometerStrip`, `StackedBar`, `ProgressBar`, `AlertBanner`. Model: web `widgets/month-overview`, `entities/forecast/*`, `entities/report/report-query.ts`, `entities/cofrinho/cofrinho-queries.ts`; mobile `src/entities/bill/model.ts`. Fixtures test-only.
3. **SOLM-33** Editar: `transaction/[id].tsx`; real `useUpdateTransaction`/`useDeleteTransaction` (scope); kit `Stepper`, `UndoToast` (Mês swipe Excluir lands here). Model: `src/features/add-transaction/ui.tsx`, web `features/add-transaction/transaction-sheet.tsx`.
4. **SOLM-35** Para onde vai: `(tabs)/spending.tsx`; real `useCategoryReport`; kit `DonutChart`, `DeltaChip`. Model: web report widget, mobile `src/widgets/bill-list/ui.tsx`.
5. **SOLM-36** Economia: `(tabs)/savings.tsx`; real `useCofrinhos`, mocked `useSavingsYear`, mocked deposit/withdraw/create (`entities/cofrinho/fixtures.ts`, `entities/report/fixtures.ts`). Model: web `widgets/cofrinhos`, `entities/cofrinho/cofrinho-queries.ts`.
6. **SOLM-40** Ajustes, Termômetro, Minha conta: `account.tsx`, `thermometer.tsx`; real `useSettings`/`useSession`; mocked settings save, account writes, count/Apagar (`entities/settings/fixtures.ts`, `entities/session/fixtures.ts`); wires the header avatar. Model: web `features/edit-settings`, `edit-account`, `delete-account`, `delete-entries`.
7. **SOLM-46** (+ SOLM-66) Lançar Repetir/Parcelar/Transformar: real, `src/features/add-transaction/*`.
8. **SOLM-34** Posso comprar: `can-i-afford.tsx`; real `useForecast`, port `withDraft`; kit `MiniLineChart`. Model: web `widgets/purchase-simulator`.
9. **SOLM-63** Cartões + Fatura: `cards/index.tsx`, `cards/[id].tsx`; real `useBills` (cards select), mocked `useFatura` (`entities/bill/fixtures.ts`); kit `StatusPill`. Model: web `features/card-fatura`, `entities/bill/fatura-due.ts`.
10. **SOLM-64, SOLM-61, SOLM-62** Contas fixas extras: real, `src/widgets/bill-list/ui.tsx`, `src/features/edit-bill/*`.
11. **SOLM-38** Categorias: `categories.tsx`; real `useCategories`, mocked create/edit/archive (`entities/category/fixtures.ts`). Model: `src/entities/category/ui.tsx`.
12. **SOLM-47** Lançar subcategories: real, `src/features/add-transaction/*`.
13. **SOLM-69** Criar conta + Redefinir senha: `(auth)/sign-up.tsx`, `(auth)/reset-password.tsx`; mocked writes (`entities/session/fixtures.ts`). Model: `src/features/sign-in/*`.
14. **SOLM-39** Onboarding + tour: `onboarding.tsx`, `tour.tsx`; mocked onboarding/tour-seen; `index.tsx` redirect reads `User.onboarded`. Model: web `features/onboarding`, `welcome-tour`.

**SOLM-67 tasks** (one agent run each, in order; every task TDD, red then green in the report):

**T1 — mock helper, release guard, selected month (`mobile`).**
- Create `src/shared/api/mock.ts` (§3.1) + `mock.test.ts` (resolves to the same object). Copy test style from `src/shared/lib/format-brl.test.ts`.
- Create `scripts/check-release.sh` (§3.4); `package.json` script `eas-build-pre-install`. Check: `EAS_BUILD_PROFILE=production bash scripts/check-release.sh` exits 0 now and 1 with a temp file calling `mockResponse`.
- Create `src/entities/month/selected-month.ts` copying `src/entities/session/lock.ts` (state `month`, action `setMonth`) + `selected-month.test.ts` copying `lock.test.ts`: default is the São Paulo month (fake timers at 2026-11-30 23:30 local -03 stays `2026-11`), `setMonth` updates.

**T2 — kit A, display (`designer`).** `src/shared/ui/money.tsx`, `tier-pill.tsx`, `card.tsx`, `section-header.tsx`, `screen-header.tsx`, each with a `.test.tsx`. Copy `src/shared/ui/category-icon.tsx` (+ test), changing the content. `Money` formats with `formatBRL`, sizes hero/card/row, tones neutral/income/expense/muted, a11y label "1.842 reais e 10 centavos"; `TierPill` uses `TIER_LABEL` from `src/shared/lib/tier.ts`, default/compact, dot + word; `ScreenHeader` title left, avatar only when `onAvatarPress` is given (SOLM-40 adds `/account`). Tamagui first (`XStack`, `YStack`, `Text`, `Button`).

**T3 — kit B, controls and states (`designer`).** `src/shared/ui/chip.tsx`, `segmented.tsx` (Tamagui `ToggleGroup`, check its v3 API with context7), `month-switcher.tsx`, `empty-state.tsx`, `error-state.tsx`, `skeleton.tsx`, each with a test. `MonthSwitcher` props `month`, `onChange`; copy the arrows from `src/app/(tabs)/month.tsx` lines 20–38, label `monthLong`, tap label → current month, `Haptics.selectionAsync()` on change. `ErrorState` offline variant when the error is not an `ApiError` (`src/shared/api/client.ts`); copy per §2.0.

**T4 — route rename and Sair in Ajustes (`mobile`).** `git mv src/app/lancar.tsx src/app/add-transaction.tsx`, `git mv src/app/contas-fixas.tsx src/app/bills.tsx` (component names `AddTransactionScreen`, `BillsScreen`); `src/app/_layout.tsx` screen names, drop `headerBackTitle`; `src/app/(tabs)/settings.tsx` pushes `/bills` and gains the plain red "Sair" row (`useSignOut`), removed from `month.tsx`; `src/__tests__/routes/app.test.tsx`: new paths, sign-out tests move to the settings describe.

**T5 — 5-tab bar, [+], month store on screens (`mobile`).** `src/app/(tabs)/_layout.tsx`: screens `month`, `spending`, `add`, `savings`, `settings`, lucide icons replacing the emoji map; `add` uses `tabBarButton` (§3.3). `git mv src/widgets/app-shell/add-transaction-fab.tsx tab-add-button.tsx` (+ test): drop absolute position, push `/add-transaction`, `Haptics.impactAsync(Light)`, a11y "Lançar"; remove the FAB from `month.tsx`. Create `src/app/(tabs)/add.tsx` (`null`), `spending.tsx` and `savings.tsx` (`ScreenHeader` + `MonthSwitcher` on spending, replaced by SOLM-35/36). `month.tsx` reads `useSelectedMonth` and renders `MonthSwitcher`. Route tests: five tabs; [+] opens the Lançar sheet from every tab; changing month on Mês then opening Para onde vai shows the same month.

### 3.6 Gate per card

`bun run typecheck` · `bun run lint` (Biome; `bun run format` fixes) · `bun run test -- --coverage` (≥ 90% statements, branches, functions, lines) · `bunx expo-doctor`. SOLM-67 also runs the §3.4 check with `EAS_BUILD_PROFILE=production`.
