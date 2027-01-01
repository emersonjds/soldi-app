# Changelog

All notable changes to Soldi App. Versions follow semver; dates are São Paulo.

## [Unreleased]

### Added
- A conta can be deleted from one month only, paid or not, with Desfazer; the other months do not change (SOLM-106).
- A deleted conta can still be paid later, on the day it was paid, or put back while its due day is ahead (SOLM-106).
- The owner chooses who sees each menu under test, in Ajustes, Menus em teste; a change reaches the others when they open or return to the app (SOLM-109).
- Cartões, behind its menu under test: each card says how much leaves the Saldo, on which day, and until when purchases still join; Lançar compra opens Lançar with that card chosen (SOLM-110).
- A card can keep an optional limit, a reminder only, in the same menu under test; Mês links to Cartões when the month has a fatura (SOLM-110).
- Editar cartão says that new days also apply to purchases already noted and can change past faturas and the Saldo (SOLM-110).
- A purchase on a card says which fatura it joined, the new total and the day it leaves the Saldo; without a card, Lançar offers Cadastrar cartão and keeps what was typed (SOLM-105).
- On Mês and Para onde vai, the year beside the month name opens a list of years, back to the opening one (SOLM-112).
- On Cartões, behind its menu under test, each card looks like a credit card in its bank's color, and can keep an optional Bandeira, shown on the card (SOLM-113).
- The bank's color and initial mark each card in Pagar com, and its fatura in Lançamentos and Contas do mês (SOLM-113).

### Changed
- In Contas do mês, an unpaid conta opens its month and a paid one opens its payment; Editar conta is inside the month (SOLM-106).
- Deleting a whole conta says it leaves every month (SOLM-106).
- A conta or fatura counts as paid once its day comes: no Não paga, Atrasada or vencidas, and nothing to confirm. Before its day it can still be paid or undone (SOLM-107).
- A fatura says how much was paid and what goes to the next one; deleting its payment says where the amount went (SOLM-107).
- A purchase entered on a past fatura says the new total of that fatura (SOLM-107).
- In Contas fixas, a screen reader now hears when the conta settles or that it is out of the month (SOLM-107).

### Fixed
- The app icon is the Soldi mark on iOS and Android, no longer the Expo template's (SOLM-111).
- The app moves to the new day when it stays open past midnight, once no screen is open over the tabs (SOLM-108).
- A conta deleted from a month no longer shows or counts in Contas do mês; it waits behind a closed line (SOLM-106).
- Leaving the app right after a delete no longer loses it: it is sent at once, and Desfazer goes with it (SOLM-106).
- On Android with navigation buttons, the buttons follow the choice in Aparência, not the theme of the device (SOLM-104).
- The opening screen shows the Soldi mark (SOLM-103).

## [0.5.0] - 2026-12-23 (unreleased in the stores)

### Added
- Reaching the ceiling of 300 contas and cards, 500 categories or 100 cofrinhos says so, instead of a generic error (SOLM-97).
- Six App Store screenshots, a script that repeats them, and privacy answers that match what is stored (SOLM-43).

### Changed
- The session stays on this device: it is no longer copied to another phone by a backup (SOLM-95).
- The lock asks for the phone's passcode when Face ID is denied or missing; only a phone without a screen lock opens unasked (SOLM-95).
- Android no longer asks for the overlay and storage permissions, which the app never used (SOLM-95).
- Expo SDK patch versions. This version needs a new store build; an over-the-air update does not reach 0.4.0 (SOLM-95).

### Fixed
- When the server ends the session, the money data and the bill reminders leave the phone with it (SOLM-95).
- A wrong password at sign-in no longer drops the stored session (SOLM-95).
- Confirmations and the reminders offer wait behind the lock (SOLM-95).
- The first control on Mês, Para onde vai and Economia no longer touches the header line (SOLM-98).

## [0.4.0] - 2026-12-15 (unreleased in the stores)

### Added
- Bill-due reminders: local notifications for the next 31 days, a Lembretes section in Ajustes, an offer after creating a bill or card, and a tap that opens the bill (SOLM-41).
- Criar conta asks to confirm the password.
- A bill row in Contas do mês opens Editar conta (SOLM-92).

### Changed
- Category colors re-toned to the honey, peach and mint families of the logo.
- Entrar, Criar conta and Redefinir senha show the official brand mark above the name (SOLM-91).
- The pay pill is lower and wider, keeping its 44 pt target (SOLM-92).
- The project is proprietary, all rights reserved; the store listing and README no longer promise free forever or open source (SOLM-93).

### Fixed
- The red-day warning icon on Mês no longer shows as a single stroke (SOLM-92).

## [0.3.6] - 2026-12-08 (unreleased in the stores)

### Changed
- README tagline in English, matching the GitHub description (SOL-248).

## [0.3.5] - 2026-12-08 (unreleased in the stores)

### Changed
- Licensed under AGPL-3.0-only like the other Soldi repos; the LICENSE file was still the Expo template's MIT (SOL-247).
- README aligned with soldi-api and soldi-web, with license and open-source badges and the project's promise line (SOL-246, SOL-247).
- Store listing says Soldi is free forever and open source, and that it shows ahead of time what comes in and goes out (SOL-247).

## [0.3.4] - 2026-12-08 (unreleased in the stores)

### Added
- Nova categoria in the category picker's Ver todas list (Lançar, Editar lançamento, Contas fixas): the search text prefills the name, a subcategory goes under any parent, and the saved category comes back picked with the form kept (SOLM-90).

## [0.3.3] - 2026-12-08 (unreleased in the stores)

### Added
- Store listing content for App Store Connect and Google Play in docs/store/listing.md: pt-BR subtitle, description and keywords, screenshot plan, App Privacy and Data safety answers, review notes (SOLM-43).

## [0.3.2] - 2026-12-08 (unreleased in the stores)

### Removed
- The mocked-screen guard (scripts/check-release.sh, the EAS pre-install hook) and the unused `mockResponse` helper: every screen reads and writes through soldi-api, all 36 contract paths are used and the Maestro flows pass against the local API (SOLM-88).

### Fixed
- A Contas fixas test read the normal amount before its query resolved and failed on slow CI runners.

## [0.3.1] - 2026-12-08 (unreleased in the stores)

### Added
- Android pass: every Maestro flow runs on an Android emulator (Pixel 6a, API 35) through scripts/device-check.sh, which picks Android when an emulator is online, unlocks a cold-booted emulator and drives the fingerprint with `adb emu finger`; Android setup in docs/e2e.md. All 18 flows pass on Android and iOS (SOLM-87).
- First EAS preview APK (build 070e766b), remote keystore and the preview channel (SOLM-87).

### Fixed
- Flows tapped the screen under a form sheet on Android, and the software keyboard or the pinned keypad covered sheet buttons on both platforms; taps are now scoped to the sheet and the keyboard is closed first (SOLM-87).
- The development build opens straight into Metro and hides the dev tools button that covered the header avatar (SOLM-87).

## [0.3.0] - 2026-12-08 (unreleased in the stores)

### Added
- Store build setup: EAS project `@emersonjdss/soldi-app`, eas.json with development, preview, preview-simulator and production profiles (remote app version, auto increment), expo-updates with the fingerprint runtime version, expo-dev-client for the development profile (SOLM-42).
- scripts/release.sh `<version>` (clean developer, CHANGELOG entry, bump, tag, production build with auto-submit; `DRY_RUN=1` prints the steps) and scripts/ota.sh `<preview|production> <message>` for JS-only updates; release steps in the README (SOLM-42).

### Changed
- `expo start` opens the dev client by default instead of Expo Go (SOLM-42).

## [0.2.0] - 2026-12-05 (unreleased in the stores)

### Added
- Every screen of the interface v2 reference: Criar conta and Redefinir senha (SOLM-69), onboarding with today's balance and fixed bills plus the welcome tour (SOLM-39, SOLM-78), Para onde vai (SOLM-35), Economia with Cofrinhos, Meu ano, Guardar, Resgatar and Novo cofrinho (SOLM-36, SOLM-76), Ajustes, Termômetro and Minha conta with name, password, account deletion and Apagar lançamentos (SOLM-40, SOLM-77), Posso comprar isso? (SOLM-34), Cartões and Fatura with Pagar fatura and undo (SOLM-63, SOLM-79), Categorias (SOLM-38, SOLM-80).
- Editar lançamento with series scope and delete with undo (SOLM-33); Lançar with Repetir, Parcelar, Transformar em conta fixa (SOLM-46), subcategories and card spends (SOLM-47).
- Contas fixas summary and filter (SOLM-64), per-month amount, skip a month and Pagar outro valor (SOLM-61), parcelado bills and delete with undo (SOLM-62).
- Interface v2 visual system: Inter type scale and the reference tokens; built screens re-skinned to the Stitch frames (SOLM-84).
- scripts/device-check.sh and Maestro flows for every screen, date-independent e2e seed (SOLM-75, SOLM-85, SOLM-73).

### Changed
- UI layer moved from Tamagui and NativeWind to React Native Reusables styled with Uniwind (Tailwind v4); add/edit screens are native form sheets (SOLM-82).
- npm replaced by bun (SOLM-74).
- Test device is the iPhone 17e simulator.

### Fixed
- The session was lost on relaunch (iOS added a duplicate cookie, the API answered 401), so the app opened on Entrar instead of the lock screen; the trusted-device cookie is now kept (SOLM-84).
- Paying a carried overdue bill or a future-month bill sent today's date and the API refused it (SOLM-63).
- Lançar and Editar never show server text; API refusals have fixed pt-BR copy (SOLM-66).
- Lançar sheet transparent with collapsed controls (SOLM-70); Contas fixas header label and overlap (SOLM-71); Ajustes and Lançar follow the frames (SOLM-72).

### Known issues
- Not yet run on Android (SOLM-87).

## [0.1.0] - 2026-12-04 (unreleased in the stores)

### Added
- Mês home rebuilt on real data (SOLM-68): greeting, month switcher, Saldo hoje hero with tier, Entradas / Saídas / Projetado strip, red-day alert, income split bar, Contas do mês with filters and inline Pagar, Termômetro do mês, recent Lançamentos with day tier pills, Próximos meses tiles, Para onde vai and Economia minis, pull-to-refresh and per-card error retry.
- Lançamentos screen with sticky day headers, filtered by day or category from deep links (SOLM-68).
- Five-tab shell with the center Lançar button, shared UI kit (Money, TierPill, Card, Chip, Segmented, MonthSwitcher, ListRow, DayHeader, AlertBanner, ThermometerStrip, StackedBar, ProgressBar, empty, error and skeleton states) and the shared selected month (SOLM-67).
- Contas fixas list with pay, unpay and variable amounts (SOLM-37); Lançar flow with the in-app keypad (SOLM-32).
- Face ID / Touch ID unlock, privacy cover and re-prompt on foreground (SOLM-52, SOLM-58, SOLM-59).
- Maestro end-to-end harness against the local API (SOLM-48) and CI workflow (SOLM-31).

### Fixed
- Text line heights are written in px, so Tamagui v3 no longer scales them by font size (screens rendered blank or misplaced).
- Brand buttons and the tab bar plus paint the brand color at 48 pt.
- Paying a bill refreshes the month, transactions, forecast, reports and cofrinhos.

### Known issues
- Lançar sheet renders transparent with collapsed controls (SOLM-70).
- Contas fixas header shows "(tabs)" as the back label and overlaps the status bar (SOLM-71).
- Ajustes and Lançar do not follow the Stitch frames yet (SOLM-72, SOLM-40, SOLM-46).
