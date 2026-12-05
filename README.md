# Soldi App

Your month at a glance, on the phone: income, bills and day-to-day spending with a running balance that turns red before the money is gone. Same thermometer as the web app, the same API, Face ID to open it.

Soldi App is the native companion to [Soldi](https://getsoldi.app) — it consumes the same axum/OpenAPI backend, so every rule (categories, recurring bills, tiers, projected balance) stays identical between phone and desktop.

**Stack:** Expo (React Native, TypeScript strict, Expo Router, React Compiler), React Native Reusables components styled with Uniwind (Tailwind v4), TanStack Query + `openapi-fetch` for the API, `react-hook-form` + `zod` for forms, `expo-secure-store` for the session cookie, `expo-local-authentication` for the Face ID/Touch ID unlock gate.

## Run locally

```sh
bun install
bun run gen:api     # regenerate src/shared/api/schema.d.ts from openapi.json
bun start           # Expo dev server; press i/a for iOS/Android simulator
```

Point the app at a local Soldi backend with `EXPO_PUBLIC_API_URL` (defaults to `http://localhost:8080`, matching `soldi`'s `scripts/dev.sh`).

## Layout

Feature-Sliced Design, same convention as `soldi`'s `web/`:

- `src/app` — Expo Router routes only, no business logic.
- `src/widgets` — composed screen sections (e.g. `app-shell`).
- `src/features` — one user action each (`sign-in`, `biometric-unlock`).
- `src/entities` — domain types and their one hook (`session`, `month`).
- `src/shared` — `api` (openapi-fetch client + generated types), `ui` (primitives), `lib` (formatters), `config`.

Imports only flow downward: `app → widgets → features → entities → shared`.

## Tooling

TypeScript strict, Biome (format and lint, `biome.json`; shared `.editorconfig`), Jest + `jest-expo` + `@testing-library/react-native` (coverage gate at 90% on all four metrics). Cards and sprints are tracked in santi under project `SOLM`, not GitHub Issues.

```sh
bun run typecheck
bun run lint
bun run test -- --coverage
```

## License

AGPL-3.0-only, same as `soldi`.
