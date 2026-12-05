# Interface v2 — competitor research (2026-12-05)

Scope: how Mobills, Organizze, YNAB, Monarch, Copilot Money, Nubank and Inter solve each
Soldi screen on native mobile (not their web dashboards). Soldi already has the mental
model (income/bills/daily, running balance, tiers); this is input for speed and native
feel, not new concepts.

## 1. Competitor research

### Mês home (daily balance + tiers)
| | |
|---|---|
| Mobills/Nubank | Balance at top, income/expense strip under it; Nubank opens on avatar + balance + quick actions, no greeting card. |
| Copy | Nubank's "balance first, no scroll" above the fold — Soldi's hero already does this. |
| Avoid | Mobills mixes a future-dated entry into the "real" balance without a label (reviewers flag this as confusing forecast vs actual) — Soldi's `TierPill` + "Previsto" caption already guards this; keep it on every projected figure. |
| Simplest | Hero + tier word, zero taps to read today's number — already the brief. |

### Lançar (add transaction)
| | |
|---|---|
| YNAB/Organizze | YNAB: amount via numpad first, everything else after; Android long-press app icon jumps straight to entry. Organizze: form opens mostly pre-filled (from notification import), user only fills the gap. |
| Copy | Amount-first keypad (YNAB) — matches Soldi's brief already (SOLM-32). |
| Avoid | YNAB reviews call the app "unnecessarily complicated" after feature creep — don't let Repetir/Parcelar/subcategoria add visible steps when unused (Soldi already makes them opt-in switches, keep it that way). |
| Simplest | Amount → category → save, three taps; everything else collapsed behind a switch. |

### Editar lançamento / série
| | |
|---|---|
| Monarch | Detects recurring merchants automatically and lets the user review/edit before it joins the recurring list; bulk-edit only exists on web, not mobile. |
| Copy | Auto-detecting "this looks recurring" (Monarch) is a nice-to-have, not now — Soldi's series block (badge + scope radios) already covers the edit case without ML. |
| Avoid | Monarch's bulk edit lives only on web — don't bring a multi-select table to mobile; the one-row scope picker Soldi has is the mobile-right answer. |
| Simplest | One sheet, one series-scope radio group — no separate "manage series" screen. |

### Contas fixas (+ pagar, nova/editar)
| | |
|---|---|
| Copilot Money/Inter | Copilot auto-surfaces bills/subscriptions in their own section with paid/remaining split; Inter's fatura screen was redesigned around "pay now" as the one dominant action but reviewers still report difficulty finding "pay the full amount" button. |
| Copy | Copilot's paid-vs-remaining split in one card — Soldi's SOLM-64 summary (Pago/Falta) already does this. |
| Avoid | Inter's complaint: the primary pay action gets buried among partial/advance/Pix options — Soldi should keep exactly one "Pagar" per row, no payment-method branching. |
| Simplest | One Pagar tap per row with optimistic check + undo — no payment-method sheet. |

### Para onde vai (spending by category)
| | |
|---|---|
| Copilot Money/Nubank | Copilot's dashboard shows month-to-date spend as one glanceable block, no drill-down required to see the shape. |
| Copy | Donut + legend as one screen (no dedicated "reports" tab to open first). |
| Avoid | Nothing specific found; the risk is over-decorating with secondary bars Soldi already voted to drop (Q2, "Top categorias"). |
| Simplest | Tap a slice to filter, tap again to clear — no separate filter sheet. |

### Economia / Cofrinhos
| | |
|---|---|
| Mobills | "Metas" link a goal to a category (e.g. "viagem", "reserva") with a progress graph; mixed reviews, but the goal-progress card pattern is the one users recognize. |
| Copy | Progress bar + "faltam R$X · R$Y/mês" in one card (Mobills shows progress graphics the same way). |
| Avoid | Mobills gates goal editing behind ads/paywall in the free tier — Soldi has no paywall, don't add friction to Guardar/Resgatar. |
| Simplest | Guardar/Resgatar as two buttons on the card, no separate "manage goal" screen. |

### Cartões + Fatura
| | |
|---|---|
| Inter/Mobills | Inter: Cartões → open fatura → "pagar agora" → confirm, redesigned around one card-detail screen covering open/closed/overdue states. Mobills: fatura value shown right on the home dashboard card. |
| Copy | Inter's one fatura screen covering every status (aberta/fechada/paga/vencida) with the same layout — Soldi's `StatusPill` already unifies this. |
| Avoid | Inter users still report trouble finding "pay full balance" among partial-payment options — Soldi's single "Pagar fatura" pinned button avoids this by construction; don't add a partial-payment path. |
| Simplest | Pagar fatura is one pinned button, status always icon + word, no payment-amount picker. |

### Posso comprar isso?
| | |
|---|---|
| Copilot Money | Explicitly does not forecast a forward balance ("polished tracking, not cash-flow forecasting") — competitors mostly skip this entirely; it's a Soldi differentiator, not a copy target. |
| Copy | Nothing to copy; no competitor mobile app does a pure "simulate, write nothing" projection — keep it as Soldi's edge. |
| Avoid | Don't let the simulate flow write anything (reviewed apps that blur "forecasted" vs "actual", e.g. Mobills, are exactly the trap §2.1a already avoids). |
| Simplest | One amount + segmented (à vista/parcelado) + live re-simulate, no separate confirm step — matches the brief. |

### Categorias
| | |
|---|---|
| YNAB | Groups + categories list, mobile editing mostly via long-press/widget shortcuts rather than a dedicated management screen; full category management still leans on web in practice. |
| Copy | Flat list grouped by kind (YNAB's group/category split) — Soldi's Entrada/Conta/Diário/Economia sections already mirror this. |
| Avoid | YNAB's category management feels secondary on mobile (widgets instead of a first-class screen) — Soldi should keep Categorias a real pushed screen, not bury it in Ajustes sub-levels. |
| Simplest | ⋮ menu + swipe for Editar/Excluir, no separate "manage categories" mode. |

### Ajustes / Termômetro / Minha conta
| | |
|---|---|
| Nubank | Profile reached by tapping the avatar directly, no intermediate menu; settings grouped in one native list. |
| Copy | Avatar → profile screen directly (Nubank, Inter, PicPay all do this) — matches §1.5's decision already. |
| Avoid | Nothing competitor-specific; the risk is adding settings no mobile app surfaces this prominently (notifications, plan badges) — Soldi's §1.5 "out by rule" list already excludes them. |
| Simplest | One grouped list, no nested settings-within-settings. |

### Entrar / Criar conta / Redefinir senha
| | |
|---|---|
| PicPay | Sign-up praised as "simple, quick, 100% digital" — minimal fields before progressive disclosure of KYC steps (not applicable to Soldi, no KYC). |
| Copy | PicPay's "ask only what's needed for this step" — Soldi's 3-field sign-up (nome/e-mail/senha) is already that minimum. |
| Avoid | PicPay reviews cite bugs during registration under load — not a design lesson, skip. |
| Simplest | Three fields, one primary button, no intermediate verification screen before onboarding. |

### Onboarding + tour
| | |
|---|---|
| Mobills | First-run asks what financial help the user wants, then tailors a short tutorial; reviewers complain the setup "takes a while" and one slow-loading reminder screen reappears every launch. |
| Copy | Ask one practical question per step (Mobills' intent question) — Soldi's step 1 (saldo hoje) and step 2 (contas fixas) already follow this, just numeric instead of a menu. |
| Avoid | Mobills' complaint is exactly what Soldi's brief already guards against: a setup screen that reappears or stalls on load. Keep onboarding to 3 steps, never re-shown after completion (already an acceptance criterion). |
| Simplest | "Pular por agora" on step 2 (already in the brief) — never force bill entry before first use. |

### Lock screen (biometric unlock)
| | |
|---|---|
| Banking apps generally | Face ID/Touch ID well received as "a good compromise between security and ease of use", but the most common complaint is unreliable re-prompting — unnecessary lockouts, biometric reset after every app update, no fallback when it fails. |
| Copy | Biometrics as a convenience gate on top of an always-valid session (Soldi's model: cookie is the credential, biometrics only gates local access) — avoids the "locked out with no backup" failure class entirely, since the session never expires from a failed biometric check. |
| Avoid | Never make a failed Face ID a dead end — always offer the password/PIN fallback on the same screen, never force app restart or re-login. |
| Simplest | One biometric prompt on resume, one visible fallback link, no separate "lock settings" screen. |

## Cross-cutting rules

1. **Amount first, category second.** YNAB and Nubank-style entry both open straight on the numeric keypad; category/date are secondary fields filled after. Soldi's Lançar sheet already does this — keep it as the one true entry order everywhere a money value is typed.
2. **Undo beats confirm for anything reversible.** Industry consensus (confirmation dialogs train users to tap through without reading) backs Soldi's existing rule: delete/skip/pay show an `UndoToast`, typed confirmation reserved for irreversible bulk actions (Apagar lançamentos, Excluir conta).
3. **Never blend forecasted and confirmed money in one figure without a label.** Mobills' own reviewers flag this as its biggest trust problem (future transfer counted as "done"). Every projected balance in Soldi keeps the "Previsto" caption and tier pill distinct from the actual-today figure.
4. **One primary action per money row, no payment-method branching.** Inter's fatura screen draws real complaints for burying "pay in full" among partial/Pix/advance options. Soldi's single "Pagar"/"Pagar fatura" button with optimistic state is the simpler, more defensible pattern — don't add payment-method choice.
5. **Biometric lock always has a visible fallback on the same screen.** The recurring banking-app complaint is a hard lockout with no path back in; Soldi's biometrics-as-local-gate (not an auth factor against the API) must always show the password path next to the Face ID prompt.

## Sources

- [Mobills review — ShowMeTech](https://en.showmetech.com.br/review-mobills-gerenciador-financeiro/)
- [Mobills App Store reviews](https://apps.apple.com/us/app/mobills-budget-planner/id921838244?see-all=reviews)
- [Mobills negative reviews — AppGrooves](https://appgrooves.com/app/mobills-money-management-by-rodrigo-matihara/negative)
- [Mobills fatura de cartão — techtudo](https://www.techtudo.com.br/tudo-sobre/mobills/)
- [Organizze help — lançar transferência](https://ajuda.organizze.com.br/hc/pt-br/articles/6490932326035-iOS-Lan%C3%A7amentos-Como-lan%C3%A7ar-uma-transfer%C3%AAncia)
- [Organizze SMS/notification import](https://ajuda.organizze.com.br/hc/pt-br/articles/6373504617363-Importa%C3%A7%C3%A3o-de-SMS-Notifica%C3%A7%C3%A3o-O-que-%C3%A9-e-como-usar)
- [YNAB — add transactions](https://support.ynab.com/en_us/how-to-add-transactions-in-ynab-HyDwA_byi)
- [YNAB Android long-press feature](https://www.ynab.com/blog/pressing-news-ynabs-android-app-has-long-press-functionality)
- [YNAB widgets](https://www.youneedabudget.com/widgets-for-ynab-on-ios/)
- [YNAB Trustpilot reviews](https://de.trustpilot.com/review/ynab.com)
- [Monarch — tracking features](https://www.monarch.com/features/tracking)
- [Monarch Money review 2026 — budgetingapps.org](https://budgetingapps.org/apps/monarch)
- [Copilot Money review — Money with Katie](https://moneywithkatie.com/copilot-review-a-budgeting-app-that-finally-gets-it-right/)
- [Copilot Money review — budgetingapps.org](https://budgetingapps.org/apps/copilot)
- [Copilot Money vs Origin — cash flow forecasting note](https://useorigin.com/resources/blog/origin-vs-copilot-money-which-is-the-better-personal-finance-app-in-2026)
- [Nubank community — new home screen](https://comunidade.nubank.com.br/novidades/post/nova-tela-inicial-no-app-a-gente-explica-aqui-6FX0ykMo4HYNLB6)
- [Nubank UI blueprint — Spectr](https://www.spectr.to/gallery/nubank)
- [Inter — cartão de crédito UX case study](https://medium.com/inter-product-design/cart%C3%A3o-de-cr%C3%A9dito-no-inter-ux-case-study-1c3423f5f867)
- [Inter — usabilidade ruim, Reclame Aqui](https://www.reclameaqui.com.br/inter/dificuldade-para-pagar-fatura-e-usabilidade-ruim-do-aplicativo-inter_pqvkYP24xn7wsgWm/)
- [PicPay reviews — Capterra](https://www.capterra.com/p/250601/PicPay/reviews/)
- [Undo vs confirmation dialogs — rorklab](https://rorklab.net/en/articles/app-dev/rork-undoable-delete-vs-confirmation-dialog)
- [Confirmation dialogs and undo — mediascaleup](https://mediascaleup.com/post/confirmation-dialogs-and-undo-what-actually-works-uiux)
- [Biometric lock UX — bank app security vs UX](https://ironvest.com/blog/bank-mobile-app-security-vs-ux-how-to-improve-security-without-making-users-hate-your-app/)

## 2. Information architecture

Scheme: `soldiapp` (`app.json`). Expo Router derives every deep link from the file path (route groups `(auth)`/`(tabs)` drop out of the URL); no custom linking config. Lock state is not a route: `(tabs)/_layout.tsx` renders `BiometricLockScreen` in place when locked, and every standalone route outside `(tabs)`/`(auth)` repeats the same check (already true of `add-transaction.tsx`, `bills/[id]/pay.tsx`) — a locked user never navigates through a "lock screen", the screen they were on just shows it.

### 2.1 Navigation tree

| Screen | Kind | Route | Deep link | Reached from (min. taps from Mês) |
|---|---|---|---|---|
| Entrar | auth stack, no bar/lock | `(auth)/sign-in.tsx` — done | `soldiapp://sign-in` | app launch, no session (N/A, pre-Mês) |
| Criar conta | auth stack push | `(auth)/sign-up.tsx` | `soldiapp://sign-up` | Entrar › "Criar conta", 1 tap from Entrar |
| Redefinir senha | auth stack push | `(auth)/reset-password.tsx` | `soldiapp://reset-password` | Entrar › "Esqueci minha senha", 1 tap from Entrar |
| Onboarding | full-screen modal, 3 steps = internal state | `onboarding.tsx` | `soldiapp://onboarding` | after sign-up, automatic, 0 taps |
| Tour | full-screen modal, 4 cards = internal state | `tour.tsx` | `soldiapp://tour` | after onboarding (automatic) or Ajustes › Ajuda, 2 taps |
| Mês | tab | `(tabs)/month.tsx` | `soldiapp://month` | home, 0 taps |
| Para onde vai | tab | `(tabs)/spending.tsx` | `soldiapp://spending` | tab bar, 1 tap |
| Economia › Cofrinhos | tab, default segment | `(tabs)/savings.tsx` | `soldiapp://savings` | tab bar, 1 tap |
| Economia › Meu ano | tab + segment (local state) | `(tabs)/savings.tsx` | `soldiapp://savings` | tab bar + segment, 2 taps |
| Ajustes | tab | `(tabs)/settings.tsx` | `soldiapp://settings` | tab bar, 1 tap |
| Lançar | formSheet route | `add-transaction.tsx` — done | `soldiapp://add-transaction` | `[+]` tab button or Mês empty state, 1 tap |
| Editar lançamento | formSheet route (needs building) | `transaction/[id].tsx` | `soldiapp://transaction/:id` | row tap/swipe on Mês, Lançamentos, Para onde vai, 1 tap |
| Lançamentos (mês inteiro) | stack push | `transactions.tsx?day=&categoryId=` — done | `soldiapp://transactions` | Mês "Ver o mês inteiro ›" / "Ver o dia ›", Para onde vai "Ver todas…", 1 tap |
| Posso comprar isso? | stack push (needs building) | `can-i-afford.tsx` | `soldiapp://can-i-afford` | Mês "Próximos meses" end chip, 1 tap |
| Contas fixas | stack push | `bills.tsx` — done | `soldiapp://bills` | Mês "Contas do mês › Ver todas" or Ajustes › Organização, 1 tap (Mês) / 2 (Ajustes) |
| Nova/Editar conta fixa | formSheet route | `bills/new.tsx`, `bills/[id]/edit.tsx` — done | `soldiapp://bills/new`, `soldiapp://bills/:id/edit` | Contas fixas "+"/row, 2 taps |
| Pagar conta | formSheet route (variable-amount bills only) | `bills/[id]/pay.tsx` — done | `soldiapp://bills/:id/pay` | Mês/Contas fixas row "Pagar", 1 tap |
| Cartões | stack push (needs building) | `cards/index.tsx` | `soldiapp://cards` | Ajustes › Organização, 2 taps |
| Nova/Editar conta de cartão | formSheet route (needs building) | `cards/new.tsx`, `cards/[id]/edit.tsx` | `soldiapp://cards/new`, `soldiapp://cards/:id/edit` | Cartões "+"/row ⋮, 3 taps |
| Fatura | stack push (needs building) | `cards/[id].tsx` | `soldiapp://cards/:id` | Mês fatura row in "Contas do mês", or Cartões row, 1 tap (Mês) |
| Categorias | stack push (needs building) | `categories.tsx` | `soldiapp://categories` | Ajustes › Organização, 2 taps |
| Nova/Editar categoria | formSheet route (needs building) | `categories/new.tsx`, `categories/[id]/edit.tsx` | `soldiapp://categories/new`, `.../categories/:id/edit` | Categorias "+"/row ⋮, 3 taps |
| Termômetro | stack push (needs building) | `thermometer.tsx` | `soldiapp://thermometer` | Ajustes, 2 taps |
| Minha conta | stack push (needs building) | `account.tsx` | `soldiapp://account` | avatar on any tab (1 tap) or Ajustes › Conta (2 taps) |
| Alterar senha | formSheet route (needs building) | `account/change-password.tsx` | `soldiapp://account/change-password` | Minha conta row, 2 taps |
| Excluir conta | formSheet route (needs building) | `account/delete.tsx` | `soldiapp://account/delete` | Minha conta "Excluir conta", 2 taps |
| Apagar lançamentos | formSheet route (needs building) | `settings/erase-transactions.tsx` | `soldiapp://settings/erase-transactions` | Ajustes › Dados, 2 taps |
| Lock screen | conditional render, not a route | n/a — `BiometricLockScreen` | n/a | app resume/launch when session exists but app-locked, 0 taps |

Sheet rule, revised from 2026-12-04 §1: **every creation/edit sheet is a formSheet route**, no "owned by one screen stays in-screen" exception — `add-transaction.tsx` and the `bills/*` sheets already prove the pattern (each mounts its own `PrivacyCover`, dismisses by native gesture/handle, no bespoke Tamagui `Sheet` wiring to maintain per screen). Pay actions with a fixed amount (Pagar fatura on Fatura, fixed-amount rows on Contas fixas/Mês) get **no sheet at all** — one optimistic tap, `UndoToast` on the result; a sheet would add a tap Inter's own users complain about losing (§1, Cartões + Fatura).

### 2.2 Content hierarchy, primary action, empty state

Loading and error states are the global rule in `2026-12-04-stitch-screens.md` §2.0 (`Skeleton` shaped like the real layout; whole-screen `ErrorState`; per-card inline retry) — unchanged here, not repeated per screen. Table below: above-the-fold order at 390×844 (top → bottom, "|" marks the fold), the one primary action, and the empty state.

| Screen | Above the fold → below | Primary | Empty state |
|---|---|---|---|
| Mês | header+avatar, month pill, hero (Saldo hoje/Projetado+tiers) \| strip, Contas do mês, Termômetro, Lançamentos, Próximos meses, Para onde vai mini, Economia mini | `[+]` Lançar | "Nenhum lançamento ainda" / "Lançar agora" |
| Lançar | handle+title+X, Entrada/Saída/Diário, amount \| category, quando, observação, repetir/parcelar, keypad, Salvar | Salvar | n/a (form) |
| Editar lançamento | series badge+scope radios (if series), same as Lançar \| footer Salvar/Excluir | Salvar | n/a |
| Lançamentos | filter chip \| day-grouped FlashList, sticky day headers | row → Editar | "Nada neste dia." / "Nada nesta categoria em novembro." |
| Posso comprar isso? | amount, à vista/parcelado \| date, result card (mini chart+verdict) | Simular | n/a (always has a result after first simulate) |
| Para onde vai | header, month pill, donut+total \| legend (tap filters), filtered list | tap a category | "Nenhum gasto em novembro" / "Lançar gasto" |
| Economia › Cofrinhos | segmented, hero Guardado \| cofrinho cards (Guardar/Resgatar), "Criar cofrinho" | Guardar | "Sem objetivo" card, link "Criar cofrinho" |
| Economia › Meu ano | segmented, year pill, annual total \| 12-row month table | none (read-only) | n/a (always 12 rows) |
| Ajustes | Organização rows \| Termômetro, Aparência (inline swatches), Dados, Ajuda, Conta, Sair | none | n/a |
| Contas fixas | month summary (total/pago/pendente)+filter chips \| row list, "+" | Pagar on row | "Nenhuma conta fixa" / "Adicionar conta fixa" |
| Cartões | card list (name, fatura do mês, vencimento) \| "+" | row → Fatura | "Nenhum cartão" / "Adicionar cartão" |
| Fatura | total+due date+status \| month's entries | Pagar fatura | n/a (card always exists once added) |
| Categorias | Entrada/Conta/Diário/Economia sections, subcategories indented \| "+" | "+" | n/a (seed categories always present) |
| Termômetro | 4 limit inputs+strip preview \| Saldo inicial, Moeda | save on blur | n/a (always has defaults) |
| Minha conta | nome/e-mail (inline edit) \| senha row, excluir conta | save field | n/a |
| Entrar | logo+wordmark+tagline \| e-mail, senha, Entrar, links | Entrar | n/a |
| Criar conta | logo \| nome, e-mail, senha, Criar conta | Criar conta | n/a |
| Redefinir senha | e-mail \| Enviar link / sent state+"Voltar para entrar" | Enviar link | n/a |
| Onboarding | step dots, one numeric question \| Continuar, "Pular por agora" (step 2) | Continuar | n/a |
| Tour | 4 swipe cards, page dots \| Pular / Começar | swipe / Começar | n/a |
| Lock screen | Face ID/Touch ID prompt \| password/PIN fallback link (always visible) | biometric prompt | n/a |

### 2.3 Divergences (from reference frames or 2026-12-04 spec), one line why

- **Sheets are always formSheet routes**, not "route only with 2+ openers" (2026-12-04 §1). Reason: the code already builds `add-transaction.tsx` and every `bills/*` sheet this way regardless of opener count — one dismiss/`PrivacyCover` pattern beats a per-screen judgment call, no tap added.
- **Fatura's "Pagar fatura" and fixed-amount bill rows skip the sheet entirely** (optimistic tap + `UndoToast`). Evidence §1 "Cartões + Fatura": Inter users still can't find "pay in full" among payment-method options — Soldi never gives the amount a path to branch, so there's nothing to open.
- **Pagar conta sheet exists only for variable-amount bills** (Luz-style) that need the real amount typed before paying; fixed-amount bills never see it. Evidence §1 "Contas fixas": Copilot's paid/remaining split works because the amount is never ambiguous — only ambiguity (variable bill) earns the extra screen.
- **Minha conta has two entry points, one route**: avatar (1 tap, any tab) and Ajustes › Conta (2 taps). Evidence §1 "Ajustes/Termômetro/Minha conta": Nubank/Inter/PicPay all skip an intermediate profile menu; a menu here would be a second route for the same screen.
- **Lock screen is not a route.** Evidence §1 "Lock screen (biometric unlock)": the recurring banking-app complaint is exactly a hard lockout that forces navigation; rendering in place on whatever screen triggered it removes that path entirely.
- **Posso comprar isso? writes nothing, has no sheet, no confirm step.** Evidence §1 "Posso comprar isso?": no competitor forecasts this at all; the only risk (blurring forecast vs actual) is closed by never persisting the simulation.
- **Economia › Meu ano is a segment of `savings.tsx`, not its own route**, dropping the standalone frame implied by the old `docs/design/stitch/economia-mobile-anual.png`. Reason: shared month/year state and one less screen to back out of; segmented control is the same tap cost as a second tab would be.

### 2.4 Inventory

| Screen | Route | Reference frame | Santi card |
|---|---|---|---|
| Mês | `(tabs)/month.tsx` | `reference/mes.png` | SOLM-68, SOLM-73 |
| Lançar | `add-transaction.tsx` | `reference/lancar.png` | SOLM-32, SOLM-46, SOLM-47, SOLM-70 |
| Editar lançamento | `transaction/[id].tsx` | `reference/editar-lancamento.png` | SOLM-33 |
| Lançamentos | `transactions.tsx` | none, already built | SOLM-68 (filters SOLM-35) |
| Posso comprar isso? | `can-i-afford.tsx` | `reference/posso-comprar.png` | SOLM-34 |
| Para onde vai | `(tabs)/spending.tsx` | `reference/para-onde-vai.png` | SOLM-35 |
| Economia › Cofrinhos | `(tabs)/savings.tsx` | `reference/economia-cofrinhos.png` | SOLM-36 |
| Economia › Meu ano | `(tabs)/savings.tsx` | none, old `stitch/economia-mobile-anual.png` only | SOLM-36 |
| Ajustes | `(tabs)/settings.tsx` | `reference/ajustes-1.png`, `ajustes-2.png` | SOLM-40 |
| Contas fixas | `bills.tsx` | none, already built | SOLM-37, SOLM-61, SOLM-62, SOLM-64 |
| Nova/Editar conta fixa | `bills/new.tsx`, `bills/[id]/edit.tsx` | none, already built | SOLM-61, SOLM-62 |
| Pagar conta | `bills/[id]/pay.tsx` | none, already built | SOLM-37 |
| Cartões | `cards/index.tsx` | `reference/cartoes.png` | SOLM-63 |
| Fatura | `cards/[id].tsx` | none, keeps `stitch/fatura-mobile.png` | SOLM-63 |
| Categorias | `categories.tsx` | `reference/categorias.png` | SOLM-38 |
| Termômetro | `thermometer.tsx` | `reference/termometro.png` | SOLM-40 |
| Minha conta | `account.tsx` | `reference/minha-conta.png` | SOLM-40 |
| Entrar | `(auth)/sign-in.tsx` | none, already built | pre-SOLM-67 |
| Criar conta | `(auth)/sign-up.tsx` | `reference/criar-conta.png` | SOLM-69 |
| Redefinir senha | `(auth)/reset-password.tsx` | none, needs Stitch | SOLM-69 |
| Onboarding | `onboarding.tsx` | `reference/onboarding-1.png` (step 1 only; steps 2–3 need Stitch) | SOLM-39 |
| Tour | `tour.tsx` | `reference/tour-projecao.png` (1 of 4 cards; rest need Stitch) | SOLM-39 |
| Lock screen | n/a (conditional render) | none, already built | pre-SOLM-67 |

## 3. Visual system

Ground truth check: `DESIGN.md`'s YAML front-matter and its own prose "Colors" section disagree (prose says primary `#357A6D`, front-matter says `#166155`). The frames' inline `tailwind.config` (verified in `mes.html`, `criar-conta.html`) matches the front-matter, so the front-matter + frame markup wins; the prose section is stale copy, not applied anywhere below.

Finding that simplifies the whole mapping: Stitch's `primary-container` (`#357a6d`) — the color every button, switch-on, FAB and active-tab in the frames actually paints with — is byte-identical to Soldi's current `--color-brand`/`--color-primary`/`--color-tier-green`. **No button, switch or FAB color changes.** `primary` (`#166155`) is a second, darker accent the frames use only for small text/icon/dot details (date icon, "Hoje" dot, section glyphs) — new, narrow use.

| Soldi token (`global.css`) | Current | New value | Source | Change |
|---|---|---|---|---|
| `--color-brand`, `--color-primary`, `--color-ring`, `--color-tier-green`, `--color-logo-5` | `#357a6d` | `#357a6d` | `primary-container` | none — already matches |
| *(new)* `--color-brand-strong` | — | `#166155` | `primary` | add — icon tints, "Hoje" dot/date glyph, link-style small text next to a brand icon; never a button fill |
| *(new)* `--color-brand-highlight`, `--color-brand-highlight-foreground` | — | `#abf0e0` / `#005045` | `primary-fixed` / `on-primary-fixed-variant` | add — small status pills that need to pop more than `brand-soft` (quick-status "Fechamento dia 30", "Hoje" badge, compact "Pagar" chip on rows) |
| `--color-background`, `--color-card` | `#ffffff` | `#ffffff` | `surface-container-lowest` | none — skip `surface`/`background` `#f7f9ff` (1% blue tint, invisible on a phone, not worth a token) |
| `--color-muted` | `#f3f4f2` | `#f3f4f2` | ~`surface-container-low` (`#f1f4fa`) | none — close enough, skip the 5-step `surface-container*` elevation ramp (one muted gray reads the same on 390pt) |
| `--color-border` | `#e6e7ea` | `#e6e7ea` | `outline-variant`-adjacent | none — list/card dividers stay the current hairline |
| `--color-input` | `#e6e7ea` | `#bec9c5` | `outline-variant` | change — frames give text inputs a visibly stronger border than the hairline (`criar-conta.html` `border-outline-variant`); form affordance, not decoration |
| `--color-foreground` | `#1f2328` | `#1f2328` | ~`on-surface` (`#181c21`) | none — skip, contrast delta is not perceptible |
| income/expense/`tier-*`/`cat-*` | unchanged | unchanged | body prose §"Financial Semantic Directives"/"Thermometer" | none — DESIGN.md's prose values for these already equal current tokens exactly; frames never override them with a raw hex except `Folga`'s `bg-[#357A6D]` (= current `tier-green`, no-op) |

**Skip list (reference does, we don't):**
- 5-step `surface-container*` ramp for card-on-card elevation — one white surface + one muted gray already does Soldi's "simple and functional" brief.
- `backdrop-blur-xl` on header/tab bar — no `expo-blur` dependency for a subtlety neither Nubank nor Inter lean on; solid background + 1px bottom hairline.
- Raw Tailwind palette classes for categories (`emerald-*`, `amber-*`, `blue-*`, `purple-*`, `cyan-*` in the frames' mock rows) — Soldi already has 24 named `cat-*` tokens; frames' raw hexes were Stitch placeholder data, not a new palette.
- M3 `secondary`/`tertiary` roles (`#835332`/`#6a5418`) — Soldi's existing `secondary-container`/semantic income/expense tokens already cover every place the frames use them (parcel badges, warm accents); no screen needs a third brand hue.

**Typography.** Add as `--text-*` Tailwind v4 theme entries (same pattern as `--color-*`), 1:1 from DESIGN.md's `typography` block — every class is used on real screens (hero figures, pills, captions), crosses the "define once" bar:

| Class | size/leading/tracking | Used for |
|---|---|---|
| `text-display-currency` / `leading-display-currency` | 38/44, `-0.03em` | hero balance, desktop-wide only |
| `text-display-currency-mobile` | 32/38, `-0.03em` | hero balance (`Saldo hoje`, `Projetado`) at 390pt |
| `text-display-cents` | 20/26, `-0.02em` | trailing cents in hero `Money` |
| `text-headline-lg` | 28/34, `-0.02em` | onboarding/tour headline |
| `text-headline-md` | 22/28, `-0.01em` | card-size `Money`, section titles |
| `text-headline-sm` | 18/24 | screen header title, card totals |
| `text-body-lg` | 16/24 | inputs, body copy (never below 16px, global rule) |
| `text-body-md` | 14/20 | row captions, list secondary text |
| `text-label-md` | 13/18, `0.01em` | buttons, chips, `TierPill`/`StatusPill` |
| `text-label-sm` | 11/14, `0.02em` | tab bar labels, tiny badges |
| `text-caption` | 12/16 | helper text, timestamps |

All numeric figures (`Money`) get `font-variant-numeric: tabular-nums` (RN: `fontVariant={["tabular-nums"]}` on the `Text`) — already implicit wherever `Money` is the component, stated once here instead of per screen.

**Radii.** `Card` uses `rounded-card` (`16px`, already shipped as `--radius-card` — unchanged). Inputs/buttons use Tailwind's stock `rounded-xl` (`12px`, no override) — matches both DESIGN.md's prose ("Form elements 12px") and every input/button class in the frames' HTML (`criar-conta.html`'s inputs/submit are all `rounded-xl`). Pills/badges/switches/`[+]`: `rounded-full`.

**Elevation.** Cards in the frames render `shadow-sm` with **no border** (`bg-surface-container-lowest rounded-xl shadow-sm`, no `border` class anywhere in `mes.html`'s sections). Soldi keeps the current 1px `--color-border` hairline *in addition* to a light shadow: Android's shadow/elevation rendering is unreliable at `shadow-sm`'s subtlety, the hairline is the fallback that always draws. Sheets: drag handle 36×4px, `2px` radius, `--color-border` fill, dark scrim `rgba(31,35,40,0.4)` — matches current, no change.

**Tab bar and header.** Header: fixed, 64px, solid `--color-card` background + 1px bottom `--color-border` (no blur); logo mark + `text-headline-sm` title left; 44×44 avatar button right (32px image inside). Tab bar: fixed, 64px, solid background + 1px top `--color-border`; 4 flex-1 items + center `[+]`; active item text/icon = `--color-brand` (unchanged, already the current color); center `[+]` = 48px circle, `--color-brand` fill, white icon, raised `-12px` with its own shadow, inside the bar (not a floating overlay — Android touch-loss risk, per the existing SOLM-67 decision §2.1's "Votes" item 6).

## 4. Screen briefs

Copy, interactions, mocks and acceptance criteria already decided in `2026-12-04-stitch-screens.md` §2 are reused verbatim by reference, not retyped; only deltas are called out. Loading/error/offline are the global rule (2026-12-04 §2.0: `Skeleton` shaped like the layout, whole-screen `ErrorState`, per-card inline retry) — not repeated per screen below.

### 4.0 Shared component → RNR mapping

| 2026-12-04 component | RNR build |
|---|---|
| `Money`, `Text` generally | `Text` (RNR) with the `--text-*` classes above; hero variant composes `R$` (`label-md`) + integer (`display-currency-mobile`) + cents (`display-cents`) in one `View` row |
| `TierPill`, `StatusPill`, `DeltaChip` | `Badge` variants (tier/status/delta), dot or arrow icon + `Text`, never color-only |
| `Card`, `ListRow` container | `Card` (white, `rounded-card`, hairline + shadow-sm, §3) |
| `Chip`, `Segmented` | `ToggleGroup` (single-select = `Segmented`, chips = individual `Toggle`s in a row) |
| `MonthSwitcher` | two icon `Button`s (ghost) + `Badge`-style label, not a new primitive |
| `ProgressBar`, mini-chart bars | `Progress` |
| `ThermometerStrip`, `DonutChart`, `MiniLineChart`, `StackedBar` | custom SVG (no RNR equivalent; same as current) |
| `EmptyState`, `ErrorState` | `Alert` (icon + title + body) + `Button` for the CTA/retry |
| `AlertBanner` | `Alert` (danger/warning variant) |
| `Skeleton` | `Skeleton` (already shipped, `src/shared/ui/skeleton.tsx`) |
| `UndoToast` | `Toast`-style `Alert` pinned bottom, 5s timer, no RNR `Toast` primitive — same custom component as current |
| `Stepper` | `− Button / Text / + Button` row |
| `ActionSheet` | native `ActionSheetIOS`/equivalent (unchanged) or `Dialog` on Android |
| forms (Lançar, Criar conta, sheets) | `Input`, `Switch`, `Select` (day/currency wheels), `Button` (primary/outline/destructive) |
| sheets (Alterar senha, Novo cofrinho, etc.) | `Dialog` / `AlertDialog` (destructive confirms) inside the existing formSheet route |
| list dividers | `Separator` |

Errors: a form's save error stays inline in its sheet (the user is still there to retry); an error after the sheet closed (a deferred delete) is a toast.

### 4.1 Mês — SOLM-68, SOLM-73
Frame `reference/mes.png`/`.html`. Layout: `ScreenHeader` (logo+title, avatar `Button`) → `MonthSwitcher` + quick-status `Badge` ("Fechamento dia 30") → hero `Card` (`Money` hero ×2 + `TierPill` ×2, `Alert` banner when a future day < 0) → strip `Card` (3× `Money` row + icon) → "Para onde foi a entrada" `StackedBar` → Contas do mês `Card` (`ToggleGroup` chips + `ListRow`×≤5) → Termômetro `ThermometerStrip` `Card` → Lançamentos `Card` (`DayHeader` + `ListRow`) → Próximos meses `Card` (12 tiles, `Badge` per tile) → Para onde vai mini → Economia mini.
States: empty month = Lançamentos card becomes `Alert`/`EmptyState` ("Nenhum lançamento ainda" / "Lançar agora"); each card independent loading/error (global rule).
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1a, verbatim.

### 4.2 Lançar — SOLM-32, SOLM-46, SOLM-47, SOLM-70
Frame `reference/lancar.png`/`.html`. Layout: sheet handle → title "Novo registro" + close `Button` → `ToggleGroup` (Entrada/Saída/Diário) → hero amount `Input` (keypad-driven, not system keyboard) → categoria `ListRow` + "Ver todas" `Button` → "Quando foi?" `ToggleGroup` chips → "Observação" `Input` → "Repetir" `Switch` (→ `ToggleGroup` frequency + count chips) → "Parcelar" `Switch` (→ count chips) → "Transformar em conta fixa ›" `Button` (link style) → in-app keypad → pinned "Salvar" `Button`.
States: Repetir/Parcelar mutually exclusive (one `Switch` on turns the other off, no error state needed); save error = toast, sheet keeps input (global rule).
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1a (order), §2.1k (Repetir/Parcelar/subcategoria extras), verbatim.

### 4.3 Editar lançamento / série — SOLM-33
Frame `reference/editar-lancamento.png`/`.html`. Layout: same as Lançar, plus series `Badge` ("Parte de uma série de 12" + "↻3/12") and scope `ToggleGroup`/radios above the amount → `Stepper` ("Meses na série") → footer "Salvar" `Button` + "Excluir" text `Button` (destructive).
States: delete on a series member opens an in-sheet step ("Excluir quais?") reusing the same scope radios — not a new `Dialog`, same sheet.
Pending delete: rows under the undo toast stay out of every transaction list and their sheet opens as not found; Mês totals may lag until the DELETE settles.
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1j, verbatim.

### 4.4 Lançamentos (mês inteiro) — SOLM-68/35
No new frame (already built). Layout: native header → active filter `Badge` with clear `Button` → `FlashList` of `DayHeader` + `ListRow`, sticky headers.
States: empty filter = `Alert`/`EmptyState` ("Nada neste dia." / "Nada nesta categoria em novembro.").
Copy/interactions/acceptance: unchanged, 2026-12-04 §2.1a "Lançamentos" block, verbatim.

### 4.5 Posso comprar isso? — SOLM-34
Frame `reference/posso-comprar.png`/`.html`. Layout: native header → caption "Simule uma compra. Nada é lançado." → amount `Input` → `ToggleGroup` (À vista/Parcelado) → `Stepper` (parcelas, conditional) → "Quando?" `ToggleGroup` chips → "Simular" `Button` → result `Card` (`Alert` verdict + `MiniLineChart`).
States: `Simular` disabled until amount > 0 (`Button` disabled prop); after first simulate, every input change re-simulates live, no extra tap; projection-fetch error = inline `Alert` in the result area only.
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1i, verbatim.

### 4.6 Para onde vai — SOLM-35
Frame `reference/para-onde-vai.png`/`.html`. Layout: `ScreenHeader` → `MonthSwitcher` → donut `Card` (`DonutChart` + `Money` hero center) → "Detalhamento" `SectionHeader` → legend `ListRow`×n (`DeltaChip` `Badge` + check icon when selected) → reset `Badge`/chip → filtered Lançamentos `Card` (`ListRow`) + "Ver todas…" `Button`.
States: empty month = `EmptyState` ("Nenhum gasto em novembro" / "Lançar gasto").
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1b, verbatim.

### 4.7 Economia › Cofrinhos + Meu ano — SOLM-36
Frame `reference/economia-cofrinhos.png`/`.html` (Meu ano: none, needs Stitch — §5). Layout: `ScreenHeader` → `ToggleGroup` (Cofrinhos/Meu ano). **Cofrinhos**: hero `Money` ("Guardado") → cofrinho `Card`×n (`Progress` + caption + "Guardar"/"Resgatar" `Button` pair, "Meta atingida" `Badge`) → "Sem objetivo" `Card` → "Criar cofrinho" `Button`. **Meu ano**: year switcher (next-year `Button` disabled at current year) → total `Card` → legend `Badge`×3 → 12-row `ListRow` table.
States: zero cofrinhos = `EmptyState` ("Nenhum cofrinho ainda" / "Criar cofrinho"); empty year (Meu ano) = `Alert` text, no CTA (read-only).
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1c, verbatim.

### 4.8 Ajustes — SOLM-40
Frame `reference/ajustes-1.png`, `ajustes-2.png`. Layout: `ScreenHeader` (title only, no avatar) → grouped `Card`s of chevron `ListRow`s (Organização, Termômetro, Aparência with inline swatch `Toggle`s, Dados, Ajuda, Conta) → destructive "Sair" `ListRow` (no card) → footer caption "Versão 1.4.0".
States: "Apagar lançamentos" `Dialog` (`Input` requiring exact "APAGAR" match gates the destructive `Button`); "Sair" native `ActionSheet`.
Copy/interactions/acceptance: unchanged, 2026-12-04 §2.1d, verbatim.

### 4.9 Contas fixas + Nova/Editar conta fixa + Pagar conta — SOLM-37, SOLM-61, SOLM-62, SOLM-64
No new frame (already built). Layout: native header → summary `Card` (`Money` + `Progress` "Pago/Falta") → `ToggleGroup` filter chips (Todas/Ativas/Pausadas) → `ListRow`×n ("Pagar" `Button` inline, no sheet for fixed-amount rows) → "+" `Button`. Edit sheet: `Switch` "É parcelada" (→ `Stepper`×2), "Só em novembro" section (keypad `Dialog`, "Pular novembro" toggle), footer "Excluir esta conta fixa" text `Button`. Pagar conta sheet: amount `Input` + keypad, "Pagar" `Button` — variable-amount bills only (§2.3 divergence, unchanged).
States: empty filter = `Alert` ("Nenhuma conta pausada."/"Nenhuma conta ativa."); fixed-amount Pagar = optimistic tap + `UndoToast`, no sheet.
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1l + §2.0 "Undo", verbatim.

### 4.10 Cartões + Fatura — SOLM-63
Frame `reference/cartoes.png`/`.html` (Fatura: none, keeps `stitch/fatura-mobile.png`). Layout Cartões: native header + "+" `Button` → `ListRow`×n (`Badge` status: Aberta/Fechada/Paga/Vencida). Layout Fatura: native header (card name) → hero `Card` (`Money` + `Badge` status + due/close caption) → `FlashList` of compras (parcel `Badge`) → pinned "Pagar fatura" `Button`.
States: empty Cartões = `EmptyState` ("Nenhum cartão ainda"/"Adicionar cartão"); "Pagar fatura" optimistic, no sheet, no payment-method branching (§1 "Cartões + Fatura" rule).
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1h, verbatim.

### 4.11 Categorias — SOLM-38
Frame `reference/categorias.png`/`.html`. Layout: native header + "+" `Button` → section `SectionHeader`×4 (Entrada/Conta/Diário/Economia) → `ListRow` (indented for subcategories) with "⋮" `Button` → swipe actions. Add sheet: `ToggleGroup` (Categoria/Subcategoria), `Input` nome, type chips or "Dentro de" `Select`, color swatch grid, icon picker, "Criar" `Button`.
States: delete blocked on a non-empty/used cofrinho = inline error under the row, not a toast (D57, unchanged); empty section = `Alert` + "Criar" `Button`.
Copy/interactions/mock/acceptance: unchanged, 2026-12-04 §2.1g, verbatim.

### 4.12 Termômetro — SOLM-40
Frame `reference/termometro.png`/`.html`. Layout: native header → intro caption → live `ThermometerStrip` preview → 4× money `Input` row → "Saldo inicial" `Input` → "Moeda" `ToggleGroup`/`Select` (Dólar/Libra/Euro disabled, "em breve") → pinned "Salvar" `Button` (enabled only when changed).
States: out-of-order limits block Salvar, inline error under the offending row; unsaved-changes back = native `AlertDialog` ("Descartar alterações?").
Copy/interactions/acceptance: unchanged, 2026-12-04 §2.1e, verbatim.

### 4.13 Minha conta — SOLM-40
Frame `reference/minha-conta.png`/`.html`. Layout: native header → avatar (64pt) → "Nome" `ListRow` (inline `Input` + "Salvar" `Button`) → "E-mail" `ListRow` (read-only) → "Senha" `ListRow` → destructive "Excluir conta" `ListRow`. Senha sheet: `Input`×2 (secure, eye `Button` toggle) + "Alterar senha" `Button`. Excluir sheet: `AlertDialog` + password `Input`, "Excluir conta" `Button` disabled until filled.
States: wrong password keeps the sheet open with inline error (both sheets).
Copy/interactions/acceptance: unchanged, 2026-12-04 §2.1f, verbatim.

### 4.14 Entrar — done, no new frame
Layout (unchanged from shipped `src/features/sign-in/ui.tsx`, re-skinned to RNR/§3 tokens only): "E-mail" `Input` → "Senha" `Input` → inline error `Text` → "Entrar" `Button` (brand fill). SOLM-69 adds: "Criar conta" and "Esqueci minha senha" links below the button (2026-12-04 §1.1, labels only — no copy decided beyond the link text itself).
Copy (verbatim, already shipped): "E-mail", "Senha", "Entrar", "Entrando…", errors "E-mail ou senha incorretos", "Muitas tentativas. Espere um pouco e tente de novo.", "Não foi possível entrar. Tente de novo."
Acceptance:
- [ ] Visual tokens (colors, radii, type scale) match §3; no copy or flow change.
- [ ] "Criar conta" and "Esqueci minha senha" links present, each ≥ 44pt tap target.
- [ ] Submit button shows "Entrando…" and ignores a second tap while pending.

### 4.15 Criar conta — SOLM-69
Frame `reference/criar-conta.png`/`.html`. Layout: 5-dot logo + "Soldi" + "Seu mês no verde." → "Nome" `Input` → "E-mail" `Input` → "Senha" `Input` (eye `Button` toggle, helper "Pelo menos 8 caracteres") → "Criar conta" `Button` → "Já tem conta? Entrar" link.
States: inline field errors; "Este e-mail já tem conta." + "Entrar" link; fallback "Não foi possível criar a conta. Tente de novo."; success → onboarding.
Copy/interactions/acceptance: unchanged, 2026-12-04 §2.1n "Criar conta", verbatim.

### 4.16 Redefinir senha — SOLM-69
No frame yet (§5 prompt). Layout: title "Redefinir senha" → body "Digite seu e-mail e enviamos um link para criar uma senha nova." → "E-mail" `Input` → "Enviar link" `Button`. Sent state (same screen): mail icon → "Enviamos um link para {e-mail}" → "Abra o e-mail no celular. Não chegou? Veja o spam." → "Voltar para entrar" `Button` (primary) + "Enviar de novo" (cooldown "Enviar de novo em 30 s").
States: sent state identical for known/unknown e-mail (never reveals account existence).
Copy/interactions/acceptance: unchanged, 2026-12-04 §2.1n "Redefinir senha", verbatim.

### 4.17 Onboarding — SOLM-39
Frame `reference/onboarding-1.png`/`.html` (steps 2–3: §5 prompts). Layout: step dots → back chevron `Button` (steps 2–3 only) → one question per step (`Input`/keypad or suggestion `Toggle` chips + inline `ListRow`s) → "Continuar" `Button` → "Pular por agora" link (step 2 only).
States: step 1 has no back; Android back on step 1 is a no-op (never exits to sign-in).
Copy/interactions/acceptance: unchanged, 2026-12-04 §2.1m, verbatim.

### 4.18 Tour — SOLM-39
Frame `reference/tour-projecao.png`/`.html` (cards 2–4: §5 prompts). Layout: "Pular" `Button` top right → 4 swipe `Card`s with page dots → "Próximo" `Button` / last card "Começar" `Button`.
States: from Ajustes → back lands on Ajustes; first-run completion → Mês.
Copy/interactions/acceptance: unchanged, 2026-12-04 §2.1m "Tour", verbatim.

### 4.19 Lock screen — done, no new frame
Layout (unchanged from shipped `src/features/biometric-unlock/ui.tsx`, re-skinned to §3 tokens only): logo mark → "O Soldi está bloqueado" → "Desbloquear" `Button` (brand fill, re-triggers biometric prompt) → "Entrar com senha" `Button` (ghost, signs out → Entrar) — fallback always visible, never a dead end (2026-12-05 §1 "Lock screen" rule).
Copy (verbatim, already shipped): "O Soldi está bloqueado", "Desbloquear", "Entrar com senha".
Acceptance:
- [ ] Visual tokens match §3; both buttons ≥ 44pt; fallback visible even while the biometric prompt is on screen.
- [ ] A refused/failed Face ID returns to this screen, never a crash or forced app restart.

## 5. Stitch prompts for missing frames

§2.4 scope check against the task's expected list: Entrar, Contas fixas, Pagar conta, Nova/Editar conta fixa and Lock screen are all marked "already built" in §2.4 (re-skinned in §4.14/§4.9/§4.19, no new frame needed); Cofrinhos already has `reference/economia-cofrinhos.png`. That leaves three screens literally marked "needs Stitch" (Redefinir senha, onboarding steps 2–3, tour cards 2–4) plus one bonus not in the task's list but with no frame in the current system at all — Economia › Meu ano (its only frame, `stitch/economia-mobile-anual.png`, predates "Mel e Menta Neofinance" entirely). Seven prompts, numbered in app-flow order.

---

**01 Redefinir senha**
```
Design a mobile screen, 390px wide, light mode, in the "Mel e Menta Neofinance" design system (Inter type, primary #166155, primary-container #357a6d, surface #f7f9ff, 16px card radius, 12px input/button radius, pill-shaped badges).
Screen: password reset request, matching the layout of criar-conta.png (5-dot logo mark, "Soldi" wordmark, tagline "Seu mês no verde." centered at top).
Content, top to bottom: title "Redefinir senha"; body text "Digite seu e-mail e enviamos um link para criar uma senha nova."; one text input labeled "E-mail" (placeholder "seu@email.com"); primary button "Enviar link" (full width, primary-container fill, white text).
Draw a second state of the same screen (sent state, same scroll position): mail icon in a primary-fixed circle; text "Enviamos um link para ana@email.com"; caption "Abra o e-mail no celular. Não chegou? Veja o spam."; primary button "Voltar para entrar"; secondary text link "Enviar de novo em 30 s" (muted, disabled look).
No navigation bar, no back button chevron optional top-left. All text in Brazilian Portuguese.
```

**02 Onboarding passo 2**
```
Design a mobile screen, 390px wide, light mode, "Mel e Menta Neofinance" system, matching the layout of onboarding-1.png (step dots at top, back chevron top-left, one big question, bottom-pinned primary button).
Screen: onboarding step 2 of 3, step dots show 2 of 3 filled.
Content, top to bottom: back chevron button; step dots; title "Suas contas fixas"; body "Aluguel, luz, internet… o Soldi já conta com elas no mês."; a row of 5 rounded suggestion chips: "Aluguel", "Luz", "Internet", "Celular", "Academia"; below, one example of a tapped chip turned into an inline row with a money value field and a "Dia" field, plus a small "x" remove button (accessibility label "Remover Aluguel"); a text link "Adicionar outra"; pinned bottom: text link "Pular por agora" and primary button "Continuar".
All text in Brazilian Portuguese.
```

**03 Onboarding passo 3**
```
Design a mobile screen, 390px wide, light mode, "Mel e Menta Neofinance" system, same chrome as onboarding-1.png (step dots, back chevron, bottom-pinned primary button), step dots show 3 of 3 filled.
Screen: onboarding final step, celebratory and calm (no confetti, no bright colors — this app avoids financial-anxiety visuals and over-celebration alike).
Content, centered vertically: a circular check-mark icon in primary-fixed/primary-container tones; title "Tudo pronto!"; body "Seu saldo hoje é R$ 1.842,10 e o mês já está projetado."; pinned bottom primary button "Continuar".
All text in Brazilian Portuguese.
```

**04 Tour cartão Saídas**
```
Design a mobile screen, 390px wide, light mode, "Mel e Menta Neofinance" system, matching the layout and chrome of tour-projecao.png (full-bleed illustrated card, page dots at the bottom, "Pular" link top-right, primary button pinned bottom).
Screen: tour card 2 of 4, page dots show position 2.
Content: a simple line illustration suggesting bills/receipts stacking neatly (no photo, no stock imagery — flat vector line art in primary-container and secondary-container tones); title "Saídas"; body "Contas fixas e gastos do dia, cada um no seu lugar."; "Pular" link top-right; primary button "Próximo".
All text in Brazilian Portuguese.
```

**05 Tour cartão Projeção**
```
Design a mobile screen, 390px wide, light mode, "Mel e Menta Neofinance" system, same chrome as tour-projecao.png, page dots show position 3 of 4.
Content: a simple line illustration of a small thermometer/strip with a marker ahead of "today" (echoes the Termômetro component, flat vector, tier colors as accents only); title "Projeção"; body "Se um dia vai ficar no vermelho, você fica sabendo antes."; "Pular" link top-right; primary button "Próximo".
All text in Brazilian Portuguese.
```

**06 Tour cartão Economia**
```
Design a mobile screen, 390px wide, light mode, "Mel e Menta Neofinance" system, same chrome as tour-projecao.png, page dots show position 4 of 4 (last card).
Content: a simple line illustration of a piggy bank/jar filling up (flat vector, primary-container fill); title "Economia"; body "Separe dinheiro em cofrinhos e veja quanto falta."; "Pular" link top-right; primary button "Começar" (this is the last card, button label differs from the other three).
All text in Brazilian Portuguese.
```

**07 Economia Meu ano**
```
Design a mobile screen, 390px wide, light mode, "Mel e Menta Neofinance" system, matching the header/segmented-control chrome of economia-cofrinhos.png (header "Economia" + avatar top-right, segmented control below it with two options).
Screen: Economia tab, "Meu ano" segment selected (segmented control: "Cofrinhos" / "Meu ano", second one active).
Content, top to bottom: segmented control; a year switcher pill "‹ 2026 ›" (right chevron visually disabled/greyed, since it is the current year); a total card: caption "Guardado em 2026", large money value "R$ 5.416,53", caption "8,5% das entradas do ano"; a small legend row with 3 colored dots and labels "menos de 5%", "5% a 15%", "mais de 15%"; a list of 11 month rows, newest first, each row: month name (e.g. "Novembro"), a badge "Atual" on the current month only, caption "Entradas: R$ 6.500,00", a money value, and a small colored dot + percentage (e.g. "11,9%").
All text in Brazilian Portuguese, currency as R$ with comma decimals.
```
