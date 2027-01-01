# Delivery plan: soldi-app in the stores by 2026-12-06

Goal: every Stitch screen built and wired, first store submission (App Store review + Play) by Sunday 2026-12-06 23:59 -03. Screen briefs stay in `docs/specs/2026-12-04-stitch-screens.md`; this doc changes **how** cards are built and lays out the sprints.

## 1. Why SOLM-68 (Mês home) took a whole night

Facts from the SOLM-68 branch (`ef37199`..`60f0b59`, 26 commits):

- **13 sequential tasks, 3–8 min each, one agent run per task.** Every run re-read the plan and the brief before writing a few files. Most of the night was re-reading and handing off, not building.
- **The kit was built in isolation, the screen last.** `ListRow`, `DayHeader`, `ThermometerStrip`, `StackedBar`, `ProgressBar`, `AlertBanner` each passed Jest alone; nothing ran on a device until the Mês composition.
- **Device-only bugs surfaced only after composition**, each costing another fix pass:
  - Tamagui v3 treats a numeric `lineHeight` as a multiplier of `fontSize` (`835056b`: line heights must be px strings).
  - Brand buttons and the tab bar [+] painted with the wrong theme (`d0b8647`).
  - Day headers with the wrong surface (`cac9e61`).
  - Found the same way afterwards: Lançar sheet transparent with collapsed controls (SOLM-70), `(tabs)` back label and header overlap (SOLM-71).
- **Review ran once, over the whole card**, so every finding reopened code written hours earlier.
- **Panel and plan per card** (product, ux, architect, ia, then a task-by-task plan) although the screen brief was already written in the stitch-screens spec §2.

## 4. Device gotchas

- Tamagui v3: a numeric `lineHeight` is scaled by `fontSize`; write line heights as px strings.
- Brand surfaces: buttons, the tab-bar [+] and card headers take the theme explicitly; a Tamagui default theme renders grey or transparent on device while Jest passes.
- Sheets on `presentation: "containedTransparentModal"` need an opaque background and full-width children; segmented controls and chips collapse without explicit width (SOLM-70).
- Pushed routes in the root Stack show the route group as back label (`(tabs)`) unless `headerBackTitle`/`headerBackButtonDisplayMode` is set; content must sit below a translucent header (SOLM-71).
- Jest renders none of the above; only the device check catches them.

## 6. Sprints (santi, project SOLM)

Capacity: one slice run is ~30–40 min including its device check; `(n)` after a card is its planned slice runs (cap 3). Sprint A 7 runs in 5 h, Sprint B 13 runs in 11 h, Sprint C 11 runs plus listing and release in 16 h. Order inside each sprint is the build order.

**Sprint A (#73), Sat 08:00–13:00 — blockers and the daily path**

1. (1) SOLM-70 Lançar sheet transparent / collapsed controls, with SOLM-60 (Lançar Maestro flow) as its device check, run with plain `maestro test` until SOLM-75 lands.
2. (1) SOLM-74 npm → bun (before more branches fork from `developer`).
3. (1) SOLM-75 `scripts/device-check.sh`.
4. (1) SOLM-71 Contas fixas header, with SOLM-65 (Contas fixas Maestro flow).
5. (1) SOLM-73 Mês follow-ups (month flow, shared month on Contas fixas).
6. (2: edit screen, series scope flow) SOLM-33 Editar lançamento / série (qa: money).

**Sprint B (#74), Sat 13:00–23:59 — store setup, money screens, Ajustes, auth**

1. (1) SOLM-42 EAS profiles, `expo-updates` with fingerprint runtime, `scripts/release.sh`, `scripts/ota.sh`; first preview build runs in the cloud during the next cards.
2. (2: Repetir, Parcelar + Transformar) SOLM-46 Lançar Repetir/Parcelar/Transformar + SOLM-66 error text + Lançar half of SOLM-72 (qa: money).
3. (1) SOLM-35 Para onde vai.
4. (2: Cofrinhos + Meu ano, Guardar/Resgatar/Criar flow) SOLM-36 Economia + SOLM-76 wiring (qa: money).
5. (3: Ajustes, Termômetro, Minha conta) SOLM-40 Ajustes, Termômetro, Minha conta + SOLM-77 wiring + Ajustes half of SOLM-72 (qa: auth; in-app account deletion is an App Store requirement).
6. (2: Criar conta, Redefinir senha) SOLM-69 Criar conta + Redefinir senha, wired (qa: auth).
7. (2: onboarding, tour) SOLM-39 Onboarding + tour + SOLM-78 wiring.

**Sprint C (#80), Sun 08:00–23:59 — remaining screens, listing, release**

1. (1) SOLM-34 Posso comprar isso?
2. (1) SOLM-47 Lançar subcategories and card spends (before Cartões, so a fatura has spends).
3. (2: Cartões list, Fatura) SOLM-63 Cartões + fatura + SOLM-79 wiring (qa: money).
4. (2: list, create/edit/archive flow) SOLM-38 Categorias + SOLM-80 wiring.
5. (1) SOLM-64 Contas fixas summary and filter.
6. (2: month override + skip, pay another amount) SOLM-61 Contas fixas month override, skip, pay another amount (qa: money).
7. (0, maintainer) SOLM-43 Store listing (screenshots from the device-check PNGs).
8. (0, maintainer: `scripts/release.sh`) SOLM-81 First store release: production build and submission. Starts by 20:00 at the latest, whatever is left above.
9. (1) SOLM-62 Parcelado bills and Excluir with undo — cut line: if not merged by 18:00 Sunday, back to the backlog as low.

**Not by Sunday (backlog, low):** SOLM-41 push notifications and bill-due reminders (needs a server-side push service and notification permission flow; not on the daily path). SOLM-62 joins it if the cut line hits.

**Release rule:** SOLM-81 ships only what is merged; `scripts/check-release.sh` guarantees no mocked screen reaches production. A card not merged by 20:00 Sunday moves to the backlog and lands later through a store build or, when JS-only, `scripts/ota.sh` (possible because SOLM-42 puts `expo-updates` in the first binary).
