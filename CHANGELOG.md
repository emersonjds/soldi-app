# Changelog

All notable changes to Soldi App. Versions follow semver; dates are São Paulo.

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
