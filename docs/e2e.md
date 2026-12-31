# End-to-end tests

Maestro flows drive the real app on the iOS simulator against a local soldi-api. Jest covers logic; these flows prove the app works against the real API. Decisions: `docs/specs/cards/SOLM-48.md`.

## Once per machine

- Maestro: `curl -fsSL https://get.maestro.mobile.dev | bash` (or Homebrew). Check with `maestro --version`.
- Xcode with the "iPhone 17e" simulator (iOS 27.2), the lighter phone every screen is checked on.
- soldi-api cloned next to this repo (`../soldi-api`), with its dependencies installed.
- Android (no Android Studio): `brew install --cask android-commandlinetools`, `export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools` and `$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools` on `PATH`; `sdkmanager "platform-tools" "emulator" "platforms;android-35" "build-tools;35.0.0" "system-images;android-35;google_apis;arm64-v8a"`; `avdmanager create avd -n soldi-pixel6a -k "system-images;android-35;google_apis;arm64-v8a" -d pixel_6a`. Boot it with `emulator -avd soldi-pixel6a -no-snapshot-save -no-boot-anim` (shut the iOS simulator down first) and build with `bunx expo run:android`.

## Android

`scripts/device-check.sh` runs on the emulator whenever `adb devices` lists one online, else on the iOS simulator (`E2E_PLATFORM=ios` forces the simulator with an emulator online). On Android it runs `adb reverse` for 8080 (API) and 8081 (Metro), so the debug build keeps calling `localhost`, and enrolls a fingerprint once per emulator (PIN 1111, then the Settings screens); `/enroll` and `/match` send `adb -e emu finger touch 1`. Screenshots land in `.maestro/screenshots/<ios|android>/`. The dev client opens Metro directly and skips the dev menu at launch (`expo-dev-client` options in `app.json`), so `launchApp: clearState: true` reaches the app.

## 1. Start the API

From `../soldi-api`:

```sh
docker compose up -d postgres

# Creates (or resets) the soldi_e2e database with every migration.
node --input-type=module -e "import { createMigratedDatabase } from './db/migrate.ts'; await createMigratedDatabase('postgres://soldi:soldi@127.0.0.1:5442/soldi', 'soldi_e2e')"

SOLDI_TEST_CLOCK=1 SOLDI_TODAY=$(TZ=America/Sao_Paulo date +%F) \
DATABASE_URL=postgres://soldi:soldi@127.0.0.1:5442/soldi_e2e \
node src/server.ts
```

The server listens on `http://localhost:8080`, the URL a debug build uses (`src/shared/api/client.ts`). `SOLDI_TODAY` pins the API's today to the simulator's date, so the API and the app agree on the month; the seed dates the card's spends from it (`GET /api/forecast`), and the flows assert date-dependent labels with regex. Rate limits skip loopback addresses, so repeated runs are not throttled.

## 2. Build the app once

```sh
bunx expo run:ios --device "iPhone 17e"
```

This generates `ios/` (git-ignored, regenerated from `app.json`), installs the debug build on the simulator and starts Metro. Rebuild only after a native change (a new native module or an `app.json` change). Later sessions only need Metro: `bunx expo start`.

## 3. Run the flows

```sh
bun run e2e
```

It fails fast if the API or Metro is down, seeds a fresh user (`scripts/e2e-seed.mjs`: sign-up, onboarding with R$ 1.500,00 on 2026-11-01, tour seen, one Diário expense of R$ 42,50 on 2026-11-10), then runs every flow in `.maestro/` through `scripts/device-check.sh` (a fresh user per flow) with `E2E_EMAIL` and `E2E_PASSWORD`. Each run creates a new user, so it can repeat.

Run a single flow: `maestro test .maestro/month.yaml $(node scripts/e2e-seed.mjs)`.

## Device check

One flow on the booted simulator, with its screenshot kept, for checking a card on the device:

```sh
bash scripts/device-check.sh sign-in
```

- The dev client is built once (step 2); after that, start Metro from the card's worktree (`bunx expo start --dev-client`) so the simulator runs that card's code.
- It fails fast without a booted simulator, seeds a fresh user (`scripts/e2e-seed.mjs`), runs `.maestro/<flow>.yaml` and prints `PASS <flow> <png>` or `FAIL <flow>: <failed step>`, exiting non-zero on failure.
- Every flow ends with `takeScreenshot: <flow>`. Maestro writes it under `~/.maestro/tests/<run>/`; the script copies the newest `<flow>.png` to `.maestro/screenshots/<ios|android>/` (git-ignored).

## Flows

- `.maestro/sign-in.yaml`: wrong password shows the error, right password lands on Mês.
- `.maestro/onboarding.yaml`: Criar conta → onboarding (saldo, Aluguel, Tudo pronto) → tour → Mês with the opening balance; a relaunch shows neither again.
- `.maestro/month.yaml`: Mês reaches novembro de 2026 with the seeded balance, moves to dezembro and back, and Sair returns to sign-in.
- `.maestro/lancar.yaml`: Lançar types an amount, picks the seeded category and saves back to Mês.
- `.maestro/relaunch-lock.yaml`: signs in, enrolls Face ID, relaunches with the stored session, meets the Face ID prompt, matches and lands on Mês. Run it through `scripts/device-check.sh`, which serves the Face ID calls.
- `.maestro/bills.yaml`: On Mês, Luz unpaid and Aluguel paid each leave the month and come back with Desfazer; Contas fixas from Mês "Ver todas" with the seeded Aluguel (fixed) and Luz (variable); Luz's Pagar opens the amount sheet; Nova conta fixa creates Internet, whose Pagar flips to Pago and back.
- `.maestro/pay-any-date.yaml`: Contas fixas pays Aluguel dated on next month's 5th, answers which month it settles, reads "Marcada para", and finds it in next month's Mês as this month's bill. Dates come from the device's today.
- `.maestro/appearance.yaml`: Ajustes opens Aparência, Escuro applies on the tap and captions the row; a relaunch, unlocked with Face ID, still reads Escuro and shows Mês in dark. Run it through `scripts/device-check.sh`, which serves the Face ID calls.

Every UI card adds `.maestro/<feature>.yaml`. Assert on visible text and accessibility labels (or a `testID` when there is no text), never on screenshots. Flows start with `clearKeychain` and `launchApp: clearState: true`: the session cookie lives in the keychain, and without a stored session the Face ID gate does not show.

## Face ID on the simulator

Posting `enrollmentChanged` alone toggles enrollment, so set the state to 1 first. Without enrolled biometrics the gate unlocks on its own (`unlockWithBiometrics` in `src/features/biometric-unlock/model.ts`). A password sign-in unlocks the app, so these flows never meet the gate. A flow that relaunches with a stored session does; it enrolls and matches with:

```sh
xcrun simctl spawn booted notifyutil -s com.apple.BiometricKit.enrollmentChanged 1
xcrun simctl spawn booted notifyutil -p com.apple.BiometricKit.enrollmentChanged
xcrun simctl spawn booted notifyutil -p com.apple.BiometricKit_Sim.fingerTouch.match
```

Maestro has no Face ID command, but its `http.get` runs on the host: `scripts/device-check.sh` serves `http://localhost:8099/enroll` (the first two commands) and `/match` (the third), and a flow calls them with `evalScript: ${http.get('http://localhost:8099/match')}`. The prompt covers the lock screen, so assert `Face ID`, not "O Soldi está bloqueado".
