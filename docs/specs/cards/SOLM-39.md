# SOLM-39: Onboarding and welcome tour

Owner decisions 2026-12-05, after review.

## Decisions

1. **Bill category is required, chosen per row** (same rule as soldi-web's `web/src/features/onboarding/bills-step.tsx`). Each bill row has a category picker (RNR `Select`), preselected with the suggestion for its name: a category with the same name (trimmed, `localeCompare` pt-BR, accent- and case-insensitive), then Celular → Assinaturas, Academia → Saúde, then Casa, then the first eligible one. The user can change it; the pick wins over the suggestion. Eligible: `kind = bill`, not a card group, not savings.
2. **Categories gate the bills step.** Continuar stays off until the categories load; a failed load shows the fixed inline error with Tentar de novo (refetch). Pular por agora always works.
3. **At most 50 bills.** "Adicionar outra" hides at 50; more than 50 (a suggestion chip on top) fails with "Até 50 contas.".
4. **Not onboarded = onboarding only.** One guard in the root layout sends a signed-in, not-onboarded session from any route except `(auth)` and `/onboarding` to `homeFor(session)`, deep links included.
5. **Tour mode comes from the route.** `/tour?replay=1` (Ajustes) is a replay: back gesture on, ends where it was opened, records nothing. `/tour` is the first run: no back, records tour-seen, then Mês. If recording fails, Mês still opens with the toast "Não foi possível salvar. O tour pode aparecer de novo." and the tour shows again on the next launch.
6. **BRL only.** No currency step; the API default applies.
7. **Sign toggle label** is "Inverter sinal" across the app.
