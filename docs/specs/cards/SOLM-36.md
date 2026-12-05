# SOLM-36 — Economia: cofrinhos, Guardar/Resgatar, Meu ano

Decisions and known limits from review.

## Novo cofrinho

- **No "Cor" field.** The API creates a cofrinho under the user's Economia and gives it Economia's color; the sheet asks only Nome, Meta and Até quando.
- **Goal month:** this month or later (zod refine against the São Paulo month from `todayISO()`); a past month shows `Escolha este mês ou um mês futuro.`
- **Duplicate name:** the API answers 409 `duplicate-name`; the sheet shows `Já existe um cofrinho com esse nome.`

## Guardar / Resgatar date

Both send `date = todayISO()`, the device's São Paulo day. Known limits, accepted:

- Device clock ahead past midnight: Guardar is dated tomorrow. The API accepts it and the amount drops out of the cofrinho's balance until that day.
- Device clock behind: Resgatar may hit `insufficient-cofrinho` for money saved "today"; the fixed copy `O cofrinho ficaria negativo.` shows.

## Follow-ups

- soldi-api: reject a future-dated Guardar on a cofrinho (as it already does for Resgate with `future-resgate`).
- The cofrinhos list is a plain `ScrollView` map (user-created, a few dozen at most); move to FlashList if that ceiling grows.
