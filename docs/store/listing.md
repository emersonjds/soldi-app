# Store listing — SOLM-43

Ready-to-paste content for App Store Connect and Google Play Console. Neither account
exists yet (see Open items); this file is the source of truth until then. Doc prose is in
English, every string shown to store users is in pt-BR.

## 1. Name, subtitle, descriptions

- **App name:** Soldi (both stores)
- **App Store subtitle** (max 30 chars) — **18 chars**:
  `Seu mês, sem susto`
- **Play short description** (max 80 chars) — **71 chars**:
  `De graça pra sempre: veja o que sobra no mês e saiba o que entra e sai.`
- **Full description** (Play max 4000 chars; same text for App Store) — **1063 chars**:

  ```
  Soldi é gratuito pra sempre e de código aberto, e ajuda você a cuidar melhor do seu dinheiro. Ele mostra o que sobra do seu mês, todo dia, sem planilha, e avisa com antecedência o que entra e o que sai.

  Abra o app e veja o Saldo hoje: quanto entrou, quanto já saiu e o que falta até o fim
  do mês, com um termômetro que fica vermelho antes do dinheiro acabar. O saldo
  Projetado conta o resto do mês pra você, contas fixas incluídas.

  Lançar um gasto é rápido: valor primeiro, categoria, de onde saiu (saldo ou cartão).
  Dá pra repetir, parcelar ou transformar em conta fixa, só quando precisar.

  Contas fixas ficam organizadas num lugar só: Pagar, Pago, e o que falta no mês, sem
  precisar lembrar de cada uma.

  Cofrinhos guardam dinheiro pra um objetivo: Guardar, Resgatar, e quanto falta pra
  chegar lá.

  Veja pra onde o dinheiro vai, mês a mês, e Meu ano com a visão do ano inteiro. Antes
  de uma compra maior, o Posso comprar isso? diz se o saldo aguenta.

  Soldi é de graça pra sempre e open source. O app abre com Face ID, os dados ficam só entre você e o Soldi.
  ```

## 2. Keywords, category, age rating

- **App Store keywords** (comma-separated, max 100 chars) — **85 chars**:
  `orçamento,finanças pessoais,contas fixas,cofrinho,fatura,cartão,gastos,saldo,economia`
- **Category:** Finance (App Store primary category and Google Play app category).
- **Age rating:** no objectionable content (no violence, no user-generated content feed,
  no gambling). App Store: 4+. Google Play questionnaire: everything "No" → PEGI 3 / Everyone.

## 3. Screenshots

### Required sizes

- iPhone 6.9"/6.7": **1290×2796**
- iPhone 6.5": **1284×2778** or **1242×2688**
- Android phone: Google Play accepts 320–3840px per side, JPG or 24-bit PNG, up to 8 images
  (no fixed pixel requirement like Apple's).

The dev simulator ("iPhone 17e", per `docs/e2e.md`) is not one of these sizes. Boot a
simulator that matches before capturing, e.g.:

```sh
xcrun simctl boot "iPhone 17 Pro Max"   # 6.9"/6.7" → 1290x2796
xcrun simctl boot "iPhone 11 Pro Max"   # 6.5" → 1242x2688
```

For Android, the existing `soldi-pixel6a` emulator (`docs/e2e.md`) already produces a
phone-shaped screenshot; Google Play has no exact pixel requirement to match.

### Which 5 screens

The spec's pick list is Mês, Lançar, Contas fixas, Cofrinhos/Guardar, Meu ano or Posso
gastar. There is no `meu-ano` Maestro flow, so the fifth is Posso gastar
(`can-i-afford.yaml`, the "Posso comprar isso?" screen):

| Screen | Flow |
|---|---|
| Mês (Saldo hoje + termômetro) | `.maestro/month.yaml` |
| Lançar | `.maestro/lancar.yaml` |
| Contas fixas | `.maestro/bills.yaml` |
| Cofrinhos (Guardar) | `.maestro/savings.yaml` |
| Posso comprar isso? | `.maestro/can-i-afford.yaml` |

### How to capture

Each flow already ends with `takeScreenshot: <flow>` (see `docs/e2e.md`). With the API
running (`docs/e2e.md` § "1. Start the API") and the right simulator/emulator booted:

```sh
bash scripts/device-check.sh month
bash scripts/device-check.sh lancar
bash scripts/device-check.sh bills
bash scripts/device-check.sh savings
bash scripts/device-check.sh can-i-afford
```

Each run prints `PASS <flow> .maestro/screenshots/<ios|android>/<flow>.png` or
`FAIL <flow>: <reason>`. Do not run the simulator/emulator as part of this card — these
are the commands to run later, once a matching device is booted.

Note: `.maestro/screenshots/<ios|android>/` already has PNGs from prior dev runs on the
"iPhone 17e" / default emulator; those are not store-size and need re-capture on the
simulators above.

## 4. App Privacy (Apple) / Data safety (Google)

Checked against the code, not assumed:

- **Data collected:** email address (`session.email`, used for the account — see
  `src/widgets/account/ui.tsx`); financial data the user enters — transactions, fixed
  bills, cofrinhos/savings goals (same REST API, `src/shared/api/client.ts` +
  `schema.d.ts`).
- **Tracking:** none. `app.json` plugins are `expo-router`, `expo-splash-screen`,
  `expo-secure-store`, `expo-local-authentication`, `@react-native-community/datetimepicker`,
  `expo-dev-client` — no ad or attribution SDK, no App Tracking Transparency usage.
- **Analytics / crash reporting:** none found. `package.json` dependencies and
  devDependencies have no Sentry, Firebase, Amplitude, Mixpanel, PostHog, Bugsnag,
  Datadog or Segment package (checked by name, not just the jest `transformIgnorePatterns`
  regex, which lists `sentry-expo` only as a pattern for node_modules transform exclusion
  and is not an installed dependency).
- **Third-party sharing:** none — the app talks only to `soldi-api` (`https://getsoldi.app`
  in production, per `src/shared/api/client.ts`).
- **Ads:** none.
- **Encryption in transit:** yes — HTTPS to `getsoldi.app`; the session cookie is the only
  credential, handled by `cookieMiddleware` (`src/shared/api/cookie-middleware.ts`) and
  `credentials: "omit"` (native cookie jar is bypassed on purpose, see comment in
  `client.ts`).
- **Account deletion in-app:** yes. Ajustes → Minha conta → Excluir conta, confirmed with
  the account password (`src/widgets/settings-menu/ui.tsx` → `/account` →
  `src/widgets/account/ui.tsx` "Excluir conta" row → `/account/delete` →
  `src/features/delete-account/ui.tsx`, which calls the delete-account mutation with the
  typed password standing in for a confirmation word).

Apple nutrition-label mapping: Contact Info (email, linked to identity) and Financial Info
(transactions/bills/savings, linked to identity); "Data Used to Track You": No.
Google Data safety mapping: Personal info (email) and Financial info (other financial
info); collected, not shared; encrypted in transit; user can request deletion in-app.

## 5. Privacy policy URL

Searched `../soldi-web` (`web/`, `crates/`, `docs/`) for an existing privacy policy page —
grepped for "privacidade", "termos de uso", "privacy policy" and listed every route under
`web/src/app`. No privacy policy route exists (only `(app)`, `(auth)` and the marketing
`page.tsx`). See Open items.

## 6. Review notes (Apple / Google)

- **Demo account:** demo account to be created in production before submission (email +
  password for a seeded account with a few transactions, a fixed bill and a cofrinho, so
  reviewers see non-empty screens).
- **Biometric lock:** on relaunch with a stored session, the app asks for Face ID/Touch ID
  (`src/features/biometric-unlock/model.ts`, `unlockWithBiometrics`). `disableDeviceFallback`
  is `false` and the prompt offers "Usar senha do aparelho" (`fallbackLabel`), so a reviewer
  without enrolled biometrics can use the device PIN/passcode fallback; if the simulator/
  device has no biometrics enrolled at all, `hasHardwareAsync`/`isEnrolledAsync` return
  false and the gate is skipped entirely (`unlockWithBiometrics` returns `"unlocked"`). A
  password sign-in also unlocks the app without ever hitting the Face ID gate.

## 7. Open items (need the owner)

- Apple Developer Program and Google Play Console accounts — not set up yet.
- Demo account for review — create in production before submission.
- Privacy policy page — none found at `getsoldi.app`; both stores require one before
  submission.
- Final screenshots — capture per § 3 once a store-size simulator/emulator is available.
