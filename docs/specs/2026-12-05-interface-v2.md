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
