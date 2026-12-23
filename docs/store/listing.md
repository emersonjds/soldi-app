# Store listing — SOLM-43

Ready-to-paste content for App Store Connect and Google Play Console. Neither account
exists yet (see Open items); this file is the source of truth until then. Doc prose is in
English, every string shown to store users is in pt-BR.

## 1. Name, subtitle, descriptions

- **App name:** Soldi (both stores)
- **App Store subtitle** (max 30 chars) — **18 chars**:
  `Seu mês, sem susto`
- **Play short description** (max 80 chars) — **62 chars**:
  `Veja o que sobra no mês e saiba antes o que entra e o que sai.`
- **Full description** (Play max 4000 chars; same text for App Store) — **1022 chars**:

  ```
  Soldi é gratuito e ajuda você a cuidar melhor do seu dinheiro. Ele mostra o que sobra do seu mês, todo dia, sem planilha, e avisa com antecedência o que entra e o que sai.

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

  Soldi é gratuito e sem anúncios. O app abre com Face ID, e você
  pode excluir a conta e os dados quando quiser.
  ```

## 2. Keywords, category, age rating

- **App Store keywords** (comma-separated, max 100 chars) — **85 chars**:
  `orçamento,finanças pessoais,contas fixas,cofrinho,fatura,cartão,gastos,saldo,economia`
- **Category:** Finance (App Store primary category and Google Play app category).
- **Age rating:** no objectionable content (no violence, no user-generated content feed,
  no gambling). App Store: 4+. Google Play questionnaire: everything "No" → PEGI 3 / Everyone.

## 3. Screenshots

### Sizes the stores accept (read on 2026-12-23)

- **App Store:** the large Dynamic Island iPhone set, 1260×2736, 1290×2796 or **1320×2868** (used here, iPhone 17 Pro
  Max). The smaller iPhone sizes are scaled from it, so no second set. No alpha channel. From April 2027, apps built
  with the iOS 27.1 SDK or later also need iPhone Duo screenshots. Source:
  <https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/>
- **Google Play:** 2 to 8 phone screenshots, PNG or JPEG, up to 8 MB, each side 320 to 3840 px, 9:16 in portrait; at
  least 4 of **1080×1920** or larger to be eligible for promotion. Source:
  <https://support.google.com/googleplay/android-developer/answer/9866151?hl=en>

### Files

Upload in this order. pt-BR, light theme, invented data (`scripts/store-seed.mjs`: Marina, no real person, bank or brand).

| Screen | App Store (1320×2868) | Google Play (1080×1920) |
|---|---|---|
| Mês | `screenshots/ios/1-month.png` | `screenshots/android/1-month.png` |
| Lançar | `screenshots/ios/2-add.png` | `screenshots/android/2-add.png` |
| Contas fixas | `screenshots/ios/3-bills.png` | `screenshots/android/3-bills.png` |
| Cofrinhos | `screenshots/ios/4-savings.png` | `screenshots/android/4-savings.png` |
| Posso comprar isso? | `screenshots/ios/5-can-i-afford.png` | `screenshots/android/5-can-i-afford.png` |
| Para onde vai | `screenshots/ios/6-spending.png` | `screenshots/android/6-spending.png` |

### How to repeat

1. Start soldi-api (`docs/e2e.md`, "Start the API") on a free port, with its own database and `SOLDI_TODAY` set to the
   device's day. After the 20th the month looks full: the seed only writes entries up to today. A port other than 8080
   also needs the public URL: `PORT=8090 SOLDI_PUBLIC_URL=http://localhost:8090`.
2. Make a release build that calls it. `EXPO_PUBLIC_API_URL` is fixed at build time.
   - iOS: `bunx expo prebuild -p ios`, then `EXPO_PUBLIC_API_URL=http://localhost:8090 xcodebuild -workspace
     ios/Soldi.xcworkspace -scheme Soldi -configuration Release -sdk iphonesimulator -derivedDataPath <folder> build`.
     Keep the ad-hoc signing: without it the Keychain refuses the session and sign-in fails.
   - Android: a release build refuses plain HTTP, so this local build only allows it in a manifest written after the
     prebuild (which clears that generated folder) and deleted after the build. `arm64-v8a` is the emulator's architecture.

     ```sh
     export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
     bunx expo prebuild -p android
     mkdir -p android/app/src/release
     echo '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:usesCleartextTraffic="true" /></manifest>' \
       > android/app/src/release/AndroidManifest.xml
     (cd android && EXPO_PUBLIC_API_URL=http://localhost:8090 ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a)
     rm -r android/app/src/release
     ```
3. Capture. The iOS run creates the simulator "Soldi store shots" and deletes it at the end; no other one may be booted.
   The Android run uses the emulator that is online: `emulator -avd soldi-pixel6a -no-snapshot-save -no-boot-anim`
   (`docs/e2e.md`). It sets the screen to 1080×1920 for the run and scrolls Contas fixas, where the add button would
   cover a value.

```sh
E2E_API_URL=http://localhost:8090 scripts/store-screenshots.sh ios <folder>/Build/Products/Release-iphonesimulator/Soldi.app
E2E_API_URL=http://localhost:8090 scripts/store-screenshots.sh android android/app/build/outputs/apk/release/app-release.apk
```

The flow is `.maestro/store/store.yaml`. Needs `ffmpeg`, which removes the alpha channel.

## 4. App Privacy (Apple) / Data safety (Google)

Checked on 2026-12-23 against this app and soldi-api v0.24.0 (`src/shared/db/schema.ts`), from the code. The production
environment values were not read, so the services marked "when set" are to be confirmed there.

### What is collected

Every row is linked to the account, except the install id.

| Data | Where | Apple | Google |
|---|---|---|---|
| Name | sign-up, Minha conta | Contact Info: Name | Personal info: Name |
| Email address | sign-up, Minha conta | Contact Info: Email Address | Personal info: Email address |
| Account id | created by the server | Identifiers: User ID | Personal info: User IDs |
| Entries, bills, cards (name, closing and due day; never the card number), cofrinhos, opening balance, limits and targets | typed by the user | Financial Info: Other Financial Info | Financial info: Other financial info |
| Notes on entries, months and cofrinhos; names of categories, bills and cofrinhos | typed by the user | User Content: Other User Content | App activity: Other user-generated content |
| Install id (`EAS-Client-ID`) | sent by `expo-updates` to `u.expo.dev` when it checks for an update | Identifiers: Device ID | Device or other IDs |

- **Purpose:** App Functionality for every row (Google: App functionality, Account management). The install id is not
  joined to the account by soldi-api; it is listed because it leaves the device.
- **Also stored, no separate label:** password hash (argon2), hashes of the session, trusted-device, email-verification
  and password-reset tokens, and their dates. The IP address is used in memory to limit attempts and is not stored.
- **Not collected:** location, contacts, photos, card numbers, bank credentials, advertising id. Face ID / fingerprint
  is checked by the device and never reaches the app or the server. Bill reminders are local notifications; no push
  token is requested.

### Answers

- **Tracking:** no. No ad, attribution or analytics SDK in `package.json`; no App Tracking Transparency prompt.
- **Analytics:** none. **Ads:** none.
- **Crash reporting:** none in the app. The server reports its own errors to Sentry when `SENTRY_DSN` is set, with user,
  cookies, headers, bodies and query data switched off.
- **Companies that process data for Soldi:** Resend receives the email address to send the account mails (when
  `RESEND_API_KEY` is set); Expo receives the update checks above; Railway hosts the server and its database; Sentry as
  above. The app itself talks to `getsoldi.app` and `u.expo.dev`.
- **Google "shared with third parties":** no, as long as these companies act only as service providers, which Google
  does not count as sharing. Nothing in the code sells data or passes it on for another purpose.
- **Encryption in transit:** yes, HTTPS to both hosts.
- **Account deletion in-app:** yes. Ajustes → Minha conta → Excluir conta, confirmed with the password
  (`src/features/delete-account/ui.tsx`, `DELETE /api/me`); the user's rows are deleted with the account.

Review this section when soldi-api ships the data consent (SOL-251): a new use of the data changes the purposes and
possibly the sharing answer.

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
- Confirm in production which of Resend and Sentry are on, and that § 4 matches the privacy policy text.
- iPhone Duo screenshots, needed from April 2027 when building with the iOS 27.1 SDK or later.
- Google Play: the screenshots are ready (§ 3); uploading them waits for the Play Console account.
