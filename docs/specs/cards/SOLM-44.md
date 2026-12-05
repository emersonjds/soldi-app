# SOLM-44 — Cover pre-existing modules to reach the 90% coverage gate

The 90% gate (SOLM-20) was never green. On `developer` at 331e2d9 coverage is 23.96% statements, 12% branches, 16% functions and 22.85% lines. Every module shipped in SOLM-1 and SOLM-30 has no tests.

## Scope (files at 0% today)

- `src/entities/session/model.ts`, `src/entities/month/model.ts`
- `src/features/sign-in/{model.ts,ui.tsx}`, `src/features/biometric-unlock/model.ts`
- `src/shared/api/client.ts`, `src/shared/ui/logo-mark.tsx`, `src/widgets/app-shell/app-providers.tsx`
- Routes: `src/app/_layout.tsx`, `src/app/index.tsx`, `src/app/(auth)/sign-in.tsx`, `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/month.tsx`, `src/app/(tabs)/settings.tsx`

## Decisions

- **Route tests live outside `src/app`**, in `src/__tests__/routes/`. Any file under `src/app` becomes a route. The tests use `renderRouter` from `expo-router/testing-library` with the route modules mapped in. That way redirects (session → tabs, no session → sign-in, biometric gate) are tested through the router, not by calling components directly.
- **The API is mocked at the client**: `jest.spyOn(api, "GET" | "POST")` returns the openapi-fetch result shape `{ data, error, response }`. Same approach as SOLM-32, with no network shim.
- **Native modules** (`expo-secure-store`, `expo-local-authentication`) are mocked with `jest.mock`, the same way `src/shared/api/cookie-middleware.test.ts` does it.
- **`src/shared/lib/date.ts` and `date.test.ts` are not touched**, since SOLM-32 rewrites `todayISO`. `monthLong`/`addMonths` coverage goes in a new file, `src/shared/lib/month-format.test.ts`.
- **Behaviour, not implementation**:
  - Sign-in: invalid email shows the field error; wrong password shows the API detail; success stores the session and routes to the month.
  - Biometric unlock: success unlocks, failure keeps the gate, no enrolled hardware skips the gate.
  - Sign-out clears the session.
  - The month screen covers its loading, empty, error and loaded states, and prev/next navigation.
- No production code changes, except a bug found by a test: that gets its own santi card (bug) and a fix in this branch, listed in the report.

## Acceptance

- [ ] `bun run test -- --coverage --forceExit` passes with ≥ 90% statements, branches, functions and lines on this branch.
- [ ] `bun run typecheck` and `bun run lint` are clean.
- [ ] Every test name describes a user-visible behaviour, in English.
