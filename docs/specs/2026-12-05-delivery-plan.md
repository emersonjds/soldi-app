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

## 2. What the sibling projects do

| Practice | permutar-app | ironforge-app | Fits soldi-app |
|---|---|---|---|
| Agents per card | 2 roles: `permuta-imobiliario-ux` (decides) and `permutar-mobile-eng` (builds); one build agent per card, cards in sequence | `spec` writes, `app` builds, `pixel` for visual | yes: one `mobile` agent per card, at most 3 vertical-slice runs |
| Task size | one card = one agent; TDD per slice: tests of the slice together, one red run, code, one green run | one feature per spec, small PR | yes |
| Parallel | rejected (09-27 log: parallel cost control, not tokens); one agent at a time | `isolation: worktree` on build agents | worktree per card, still one agent at a time |
| Visual check | Maestro flows on the simulator with `takeScreenshot` into `e2e/maestro/screenshots/`; final check on a physical Android | Definition of Done: "the app runs and the feature really works" on device/simulator | yes: one flow + one screenshot per screen card |
| Known traps | `CLAUDE.md` section "Onde este app costuma doer" (multipart, session refresh, env URL) | `docs/11-mobile-golden-rules.md` | yes: a "Device gotchas" section |
| Review | adversarial review only for risk | `pr-judge` only for migration, auth, money, contract, security or > ~200 lines; copy/visual/rename = typecheck + lint + test | yes |
| Release | `scripts/ota.sh <hml\|prd>` for JS-only; native change = new build; `runtimeVersion.policy: fingerprint`; EAS remote build numbers with `autoIncrement`; ops scripts outside `package.json` (they enter the fingerprint) | — | yes: SOLM-42 |
| Git | merge, push and PR stay with the orchestrating session | same, never delegated | already the rule |

## 3. Card flow for this delivery (replaces the panel-then-plan flow)

1. **Brief = card file + spec section.** No new `docs/plans/*` per screen card. The `mobile` prompt names: the spec §2.1x, the Stitch PNG, the model files listed in §3.5, the card's acceptance. `architect` writes a short plan section in `docs/specs/cards/SOLM-<n>.md` only for cards with an open money rule or contract question: SOLM-46 (Parcelar cents remainder), SOLM-61 (D56 month override), SOLM-33 (series scope), SOLM-63 (fatura).
2. **At most 3 `mobile` runs per card, each a vertical slice.** A slice is data + components + screen + tests for one screen or one flow (for SOLM-40: Ajustes, Termômetro, Minha conta = 3 runs; for a one-screen card: 1 run, a second only for its write flow). Never one module per run (no "kit run", no "hooks run"). Each run is TDD: the slice's tests together, one red run, code, one green run. A card that needs more than 3 slices is split into two cards before it starts.
3. **The first slice that renders gets the device check before the next slice starts** (step 5 below), so theme, layout and Tamagui traps surface while only one slice exists.
4. **Wire, do not mock.** Every endpoint exists (§3.1, §3.2), and `scripts/check-release.sh` blocks a production build while any `mockResponse` caller remains. A screen card builds its writes real and closes its wiring card (SOLM-76..80) in the same branch. Mock only when the endpoint contradicts §3.2, and say so in the card.
5. **On-device check per rendering slice, before review.** After the slice's green run the agent runs `bash scripts/device-check.sh <flow>` (SOLM-75): the card's `.maestro/<flow>.yaml` on the booted iOS simulator, ending in one `takeScreenshot`. The orchestrator looks at that one PNG next to the Stitch frame. Bugs found there are fixed by the orchestrator directly when small (owner rule), not by a new agent.
6. **Review by risk only.** `qa` for money rules and writes (SOLM-33, 36/76, 46/66, 61, 63/79) and auth/secure storage (SOLM-40/77, 69); everything else ships on typecheck + lint + test + device check. `pixel` is not used this weekend: the device-check PNG replaces it.
7. **Loop speed.** Jest one file at a time during the slice, full suite once at the end with `--maxWorkers=2 --forceExit`; bun (SOLM-74) makes the per-worktree install fast.
8. **Still one agent at a time, one card per session.** The orchestrator waits while the agent runs; EAS cloud builds (SOLM-42) may run during a card because they are not a second agent.

## 4. Device gotchas (to copy into `.claude/CLAUDE.md`)

- Tamagui v3: a numeric `lineHeight` is scaled by `fontSize`; write line heights as px strings.
- Brand surfaces: buttons, the tab-bar [+] and card headers take the theme explicitly; a Tamagui default theme renders grey or transparent on device while Jest passes.
- Sheets on `presentation: "containedTransparentModal"` need an opaque background and full-width children; segmented controls and chips collapse without explicit width (SOLM-70).
- Pushed routes in the root Stack show the route group as back label (`(tabs)`) unless `headerBackTitle`/`headerBackButtonDisplayMode` is set; content must sit below a translucent header (SOLM-71).
- Jest renders none of the above; only the device check catches them.

## 5. Proposed edits to soldi-app's `.claude/` (owner applies or approves)

- `.claude/CLAUDE.md`
  - Card flow step 2: the design panel runs only when the screen has no brief in a spec; briefed screens go straight to build.
  - Card flow step 3: at most 3 `mobile` runs per card, each a vertical slice (data + components + screen + tests for one screen or flow); the first slice that renders ends with `scripts/device-check.sh <flow>` and the screenshot path in the report.
  - Card flow step 4: `qa` list as in §3 item 6; drop `pixel` from the default flow (only for a new design token).
  - Card flow step 5: release through `scripts/release.sh <version>`; JS-only fixes after a store build through `scripts/ota.sh`.
  - Add a "Device gotchas" section with §4.
  - Gate and stack lines: `bun run typecheck`, `bun run lint`, `bun run test -- --coverage`, `bunx expo-doctor`, `bun run gen:api` (after SOLM-74).
- `.claude/agents/mobile.md`
  - Inputs: the card file, the spec section it names, the Stitch PNG, the model files; nothing else.
  - Scope: one vertical slice per run (data + components + screen + tests for one screen or flow); at most 3 runs per card; never a kit-only or hooks-only run.
  - Done = slice gate green + `scripts/device-check.sh <flow>` passing (mandatory on the first slice that renders, before the next slice); report in at most 15 lines with red/green, commits, screenshot path.
  - Read the CLAUDE.md "Device gotchas" before the first component.
  - Commands switch to bun.
- `.claude/agents/designer.md`: limited to `palette.json`/token changes; shared components are built by `mobile` inside the screen card.
- `.claude/agents/architect.md`: runs only for an open money rule or contract change; output is a plan section in the card file (at most 3 slices), not a separate plan file.
- `.claude/agents/qa.md`: run only on the risk list; review `git diff developer...HEAD --stat` plus the money/auth files; commands switch to bun.
- `.claude/agents/pixel.md`: viewport aligned with CLAUDE.md (375 and 428, not 390x844); seed from `scripts/device-check.sh` instead of its own script.
- `.claude/agents/product.md`, `ux.md`, `ia.md`: invoked only for a question the spec leaves open; one vote each, no card file rewrite.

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
7. (0, orchestrator) SOLM-43 Store listing (screenshots from the device-check PNGs).
8. (0, orchestrator: `scripts/release.sh`) SOLM-81 First store release: production build and submission. Starts by 20:00 at the latest, whatever is left above.
9. (1) SOLM-62 Parcelado bills and Excluir with undo — cut line: if not merged by 18:00 Sunday, back to the backlog as low.

**Not by Sunday (backlog, low):** SOLM-41 push notifications and bill-due reminders (needs a server-side push service and notification permission flow; not on the daily path). SOLM-62 joins it if the cut line hits.

**Release rule:** SOLM-81 ships only what is merged; `scripts/check-release.sh` guarantees no mocked screen reaches production. A card not merged by 20:00 Sunday moves to the backlog and lands later through a store build or, when JS-only, `scripts/ota.sh` (possible because SOLM-42 puts `expo-updates` in the first binary).
