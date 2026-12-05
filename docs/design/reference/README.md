# Interface reference (Stitch, 2026-12-05)

These are the current Stitch frames from the "Soldi Fintech Mobile App" project. They replace `docs/design/stitch/` wherever a screen exists in both folders. Each screen has a `.png` and a `.html`, and the HTML is Tailwind markup whose layout classes can be ported to Uniwind. `DESIGN.md` is the Stitch design system ("Mel e Menta Neofinance"): colors, type scale, radii and spacing.

| File | Screen | Card |
|---|---|---|
| `mes` | Mês home | SOLM-68, SOLM-73 |
| `lancar` | Lançar | SOLM-32, SOLM-46, SOLM-47, SOLM-70 |
| `editar-lancamento` | Editar lançamento / série | SOLM-33 |
| `para-onde-vai` | Para onde vai | SOLM-35 |
| `economia-cofrinhos` | Economia (Cofrinhos + Meu ano) | SOLM-36 |
| `ajustes-1`, `ajustes-2` | Ajustes | SOLM-40 |
| `termometro` | Termômetro | SOLM-40 |
| `minha-conta` | Minha conta | SOLM-40 |
| `categorias` | Categorias | SOLM-38 |
| `cartoes` | Cartões | SOLM-63 |
| `posso-comprar` | Posso comprar isso? | SOLM-34 |
| `onboarding-1` | Onboarding, step 1 | SOLM-39 |
| `tour-projecao` | Tour, projection step | SOLM-39 |
| `criar-conta` | Criar conta | SOLM-69 |
| `nubank-inspiration` | Visual inspiration only, not a Soldi screen | — |
| `entrar` | Entrar | SOLM-83 |
| `redefinir-senha` | Redefinir senha | SOLM-69, SOLM-83 |
| `onboarding-2` | Onboarding, step 2 | SOLM-39, SOLM-83 |
| `onboarding-3` | Onboarding, step 3 | SOLM-39, SOLM-83 |
| `tour-saidas` | Tour, "Saídas" card | SOLM-39, SOLM-83 |
| `tour-projecao-2` | Tour, "Projeção" card (position 3 of 4) | SOLM-39, SOLM-83 |
| `tour-economia` | Tour, "Economia" card | SOLM-39, SOLM-83 |
| `contas-fixas` | Contas fixas | SOLM-37, SOLM-83 |
| `pagar-conta` | Pagar conta (variable-amount bill sheet) | SOLM-64, SOLM-83 |
| `nova-conta-fixa` | Nova/Editar conta fixa sheet | SOLM-61, SOLM-83 |
| `bloqueio` | Lock screen (biometric unlock) | SOLM-83 |

Fatura has no new frame, so it keeps `docs/design/stitch/fatura-mobile.png`.

`economia-meu-ano` (Economia › Meu ano, SOLM-83) is still missing: its Stitch generation timed out with no recoverable screen id, a retry and a variant-based fallback were both blocked by the harness's own "don't retry a generation call" policy. Needs a fresh attempt in a follow-up session.
