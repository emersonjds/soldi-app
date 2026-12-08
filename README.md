# Soldi App

[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue)](LICENSE) [![Open source](https://img.shields.io/badge/open%20source-yes-brightgreen)](https://opensource.org/license/agpl-v3)

> **Soldi - Gestão Financeira Pessoal**: de graça pra sempre, para auxiliar pessoas a gerir melhor seu dinheiro e ter previsibilidade sobre seus ganhos e gastos.

Your month at a glance, on the phone: income, bills and day-to-day spending, with a running balance that turns red before the money runs out. It uses the same thermometer as the web app, talks to the same API, and opens with Face ID.

Soldi App is the native companion to [Soldi](https://getsoldi.app). It calls the same REST API (`soldi-api`, OpenAPI), so every rule stays the same on phone and desktop: categories, recurring bills, tiers, projected balance.

## How the repos fit

- [soldi-web](https://github.com/emersonjds/soldi-web): the web app (Next.js, in `web/`) plus the original Rust server (`crates/`).
- [soldi-api](https://github.com/emersonjds/soldi-api): the Node/Fastify API that production runs at https://getsoldi.app/api (health at `/api/health`).
- [soldi-app](https://github.com/emersonjds/soldi-app): the Expo mobile app.

## Status

Version 0.2.0 covers every screen of the interface v2 reference. It runs on iOS (simulator and dev builds) and is not in the App Store or Google Play yet. Android has not been tested so far. Release notes are in [`CHANGELOG.md`](CHANGELOG.md).

## Screens

| Area | Screens |
|---|---|
| Access | Entrar, Criar conta, Redefinir senha, Face ID lock, onboarding (today's balance and fixed bills) and the welcome tour |
| Mês | Saldo hoje, thermometer, contas do mês, lançamentos, next months, Posso comprar isso? |
| Lançar | Amount first, categories with subcategories, Hoje/Ontem/date, paid from balance or card, Repetir, Parcelar, Transformar em conta fixa |
| Lançamentos | Full month list; Editar lançamento with series scope (só este, este e os próximos, toda a série) and delete with undo |
| Para onde vai | Spending by category (donut, comparison with last month, latest spends) |
| Economia | Cofrinhos (Guardar, Resgatar, Novo cofrinho) and Meu ano |
| Contas fixas | Summary and filter, pay or skip a month, change one month's amount, parcelado bills, delete with undo |
| Cartões | Cards and their faturas; Pagar fatura with undo |
| Ajustes | Termômetro, Categorias, Minha conta (name, password, delete account), Apagar lançamentos, tour replay, Sair |

Every add or edit screen opens as a native iOS form sheet. The layouts follow the Stitch frames in `docs/design/reference/`, and the screen decisions are written up in `docs/specs/2026-12-05-interface-v2.md`.

## Stack

- **App:** Expo SDK 58, React Native 0.88, TypeScript strict, Expo Router (typed routes), React Compiler.
- **UI:** [React Native Reusables](https://reactnativereusables.com) components in `src/shared/ui`, styled with [Uniwind](https://uniwind.dev) (Tailwind v4). Colors and type tokens are defined once, in `src/global.css`. The font is Inter.
- **Data:** TanStack Query with `openapi-fetch`; `bun run gen:api` regenerates the types in `src/shared/api/schema.d.ts`. Money arrives from the API as a Decimal string; the app does arithmetic in integer cents, never in floats.
- **Forms:** `react-hook-form` + `zod`.
- **Session:** the API's session and trusted-device cookies, kept in `expo-secure-store`. `expo-local-authentication` locks the app on relaunch.
- **Package manager:** bun.

## Run locally

```sh
bun install
bunx expo run:ios --device "iPhone 17e"   # first run: builds the dev client and starts Metro
bunx expo start --dev-client              # later runs: Metro only
```

The app reaches the API at `http://localhost:8080` in debug builds. Use a local `soldi-api` (see `docs/e2e.md`).

**Test device:** the iPhone 17e simulator, the smaller and lighter phone. Check every screen there.

## Layout

Feature-Sliced Design. Imports only flow downward: `app → widgets → features → entities → shared`.

- `src/app`: Expo Router routes only. Tabs live in `(tabs)`, sign-in screens in `(auth)`, and form sheets are root routes.
- `src/widgets`: composed screen sections (`month-overview`, `bill-list`, `savings`, `settings-menu`, …).
- `src/features`: one user action each (`add-transaction`, `edit-transaction`, `pay-bill`, `onboarding`, …).
- `src/entities`: domain hooks and types (`session`, `month`, `transaction`, `bill`, `cofrinho`, `category`, …).
- `src/shared`: the `api` client, cookie middleware and API error copy; `ui` components; `lib` for money, dates and tiers.

## Checks

```sh
bun run typecheck
bun run lint                                  # Biome; `bun run format` fixes
bun run test -- --coverage --maxWorkers=2     # Jest, ≥ 90% on all four metrics
bunx expo-doctor
```

On the simulator, the Maestro flows in `.maestro/` drive the real app against a local `soldi-api` seeded by `scripts/e2e-seed.mjs`:

```sh
bash scripts/device-check.sh lancar   # one flow: PASS/FAIL plus its screenshot in .maestro/screenshots/
bun run e2e                           # every flow
```

Setup is in `docs/e2e.md`.

## Release

EAS project `@emersonjdss/soldi-app`. Build profiles live in `eas.json`: `development` (dev client, iOS simulator), `preview` (internal; Android APK, `preview-simulator` for the iOS simulator) and `production` (store; Android app bundle). Build numbers are kept on EAS (`appVersionSource: remote`) and bumped by `preview` and `production`. Preview and production talk to `https://getsoldi.app`; development to the local API.

Store release, from a clean, up-to-date `developer`:

1. Add a `## [X.Y.Z]` entry to `CHANGELOG.md` and merge it.
2. `DRY_RUN=1 bash scripts/release.sh X.Y.Z` prints what will run; `bash scripts/release.sh X.Y.Z` bumps `package.json` and `app.json`, commits, tags `vX.Y.Z` and runs `eas build --profile production --platform all --auto-submit`. The first run asks for the Apple and Google Play credentials.
3. `git push origin developer vX.Y.Z`, then open the `developer` → `main` PR.

The script refuses a bad version, a branch other than `developer`, a dirty tree and a missing changelog entry. Its guards are tested by `bash scripts/__tests__/release.test.sh`.

JS-only fix: `bash scripts/ota.sh <preview|production> "<message>"` publishes an over-the-air update. It reaches only binaries with the same fingerprint (`runtimeVersion.policy: fingerprint`); a native change (new native package, `app.json` native config or plugin, `package.json` scripts) needs a store release. That is why the release scripts stay out of `package.json`.

## Contributing

Work branches start from `developer` and merge back into it; `main` holds releases. Commits follow Conventional Commits. Cards and sprints are tracked in santi under project `SOLM`, not GitHub Issues.

## License

AGPL-3.0-only. See [`LICENSE`](LICENSE).
