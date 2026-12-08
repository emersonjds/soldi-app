# Soldi App (mobile)

Native iOS/Android client for Soldi (personal-finance thermometer), consuming Soldi's REST API (`soldi-api`: Node.js, Fastify, OpenAPI; the Rust server in `soldi-web` until the cutover, D62). React Native + Expo (D61 in `soldi-web`'s `docs/specs/decisions.md`). Global rules in `~/.claude/CLAUDE.md` apply; this file holds only the delta.

## Backlog: cards live in santi

- Project `SOLM` on the santi tracker (`santi backlog SOLM`, `santi issues create SOLM …`). Never Jira.
- Flow: To Do → In Progress when a branch starts → Done after the merge to `developer`. Branches carry `SOLM-<n>`.
- Labels only from the standard set: `mobile`, `ux`, `auth`, `api`, `testing`, `performance`, `security`, `ci`, `tech-debt`.

## Card flow (one card per session)

1. Card → In Progress; worktree `../soldi-app-<n>` on `feat|fix|chore/SOLM-<n>-<summary>` from `developer`.
2. Design panel for anything a user sees: `product`, `ux` vote on open questions; `architect` challenges on data, performance, readability. Winner, trade-off and acceptance criteria go to `docs/specs/cards/SOLM-<n>.md`. The screen brief is `docs/design/stitch-prompt-mobile-v1.md` (copied from `soldi`) plus the matching Stitch screenshot; implementers never invent a layout.
3. Build: `mobile` implements the task, TDD; the prompt names the model file to copy and the card brief.
4. Review: `qa` for auth, biometrics, API contract, secure storage or > ~150 lines; `pixel` only for a new component or token (one screen, 375 and 428, light).
5. Merge to `developer`; bump `package.json` + `app.json` version, `CHANGELOG.md`; PR `developer` → `main` when CI is green; tag `vX.Y.Z`; EAS Build + Submit (production profile). Card → Done with what shipped, deviations, follow-ups.

## Layout (Feature-Sliced Design, same as `soldi-web`'s `web/`)

- `src/app` — Expo Router routes only (`app/(auth)`, `app/(tabs)`), no business logic.
- `src/widgets` — composed screen sections (e.g. `month-overview`, `app-shell`).
- `src/features` — one user action each (`sign-in`, `add-transaction`, `biometric-unlock`).
- `src/entities` — domain types and their one hook (`session`, `transaction`, `bill`).
- `src/shared` — `api` (openapi-fetch client + generated `schema.d.ts`), `ui` (primitives: `Money`, `LogoMark`, `TierPill`), `lib` (formatters, the São Paulo-day helper), `config`.
- Import only downward: `app → widgets → features → entities → shared`. Never import across layers sideways or upward.

## Stack

- Expo SDK (latest stable), Expo Router (file-based, typed routes), TypeScript strict, React Compiler on.
- State: TanStack Query for all server state (mirrors `soldi-web`'s `web/`); zustand only for client-only UI state a card brief names explicitly. No Redux, no Context-as-store.
- Forms: `react-hook-form` + `zod` + `@hookform/resolvers`, same pattern as `web/`.
- Components: **React Native Reusables (RNR) is the component library** (owner decision, 2026-12-05, SOLM-82). Components come into `src/shared/ui/` through `bunx --bun @react-native-reusables/cli@latest add <name>` (`components.json` maps `ui → @/shared/ui`, `utils → @/shared/lib/utils`); every UI piece starts from one (`Button`, `Input`, `Switch`, `ToggleGroup`, `Badge`, `Alert`, `Card`, `Text`, `Icon`), adapted in place. Layout is RN `View`/`Pressable`/`ScrollView` with classes. Build from scratch only when RNR has nothing for it; never wrap an RNR component just to rename it.
- Styling: **Uniwind** (Tailwind v4 `className`, compiled by Metro). Tokens live once in `src/global.css` `@theme` (copied 1:1 from `soldi-web`'s `web/src/styles/presets/soldi.css`, `docs/design/tokens.md` is the source of truth); never a raw hex anywhere else. JS that needs a raw color reads it with Uniwind's `useCSSVariable("--color-…")` or a `*ClassName` prop (`colorClassName="accent-brand"`); lucide icons go through RNR `Icon` with a `text-*` class. Class names must be literal strings (Tailwind scans the source), so token maps hold full class names. Line heights are classes (`leading-5`). Third-party views take `className` only through `withUniwind` (`shared/ui/safe-area-view.tsx`).
- Sheets are native iOS form-sheet routes (`presentation: "formSheet"` in `src/app/_layout.tsx`). react-native-screens stretches the sheet's first scroll view over the whole sheet, so a sheet body is one `ScrollView` with its header and primary button inside.
- Jest does not resolve `className` to styles: tests assert text, roles, labels, state and callbacks; visual correctness is checked on the simulator.
- Test device (owner rule, 2026-12-05): the iPhone 17e simulator only, the lighter phone; heavier simulators were removed. `bash scripts/device-check.sh <flow>` runs on it.
- API: `openapi-fetch` against the same `openapi.json` the server serves; `bun run gen:api` regenerates `src/shared/api/schema.d.ts`. Session cookie persisted via `expo-secure-store` (the backend has no token auth, only the `__Host-soldi_session` cookie, D6 in `soldi-web`).
- Lists: `@shopify/flash-list` for every long scroll (ledger, bills). Never a plain `ScrollView` map over unbounded data.
- Auth: email/password sign-in against the same endpoint as web; after a successful session, Face ID/Touch ID (`expo-local-authentication`) unlocks the app on relaunch without re-entering the password (the session cookie itself is the credential; biometrics gate *local* app access, not the API).
- Naming (owner rule, 2026-12-01): every variable, parameter, callback argument, catch binding and function has a semantic name (`storedCookie`, `error`, `day`), never `v`/`e`/`d`/`b`. Any dev understands a snippet in at most 10 seconds; tests included.
- Testing: Jest + `jest-expo` + `@testing-library/react-native`, coverage ≥ 90% four metrics, same bar as `web/`.

## Money and locale

- Money is a string from the API (`NUMERIC(12,2)` server-side, a Decimal string end to end, D7 in `soldi-web`); never parsed into a JS float for arithmetic, only for display via `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })`.
- Every user-facing string is pt-BR (same locale as `web/`); every identifier, comment, test name, commit message, branch name, PR and doc is English (global `language.md`).
- "Today" is the São Paulo calendar day, same `shared/lib/today.ts` rule mirrored from `web/`'s (D13 in `soldi-web`).

## Gitflow and gate

- `main` = release, `developer` = integration (always green). Work branches from `developer`.
- Gate before merge: `bun run typecheck`, `bun run lint` (Biome: format + lint; `bun run format` fixes), `bun run test -- --coverage` (≥ 90%), `bunx expo-doctor`, EAS Build dry run on the branch's PR.
- Agents commit on each green step; only the orchestrating session merges, pushes, tags or opens PRs — same rule as `soldi-web`.

## Cost discipline

Same as `soldi-web`'s global rules: one card per session, `/clear` at the end; graph (`search_graph`/`trace_path`/`get_code_snippet`) and context-mode (`ctx_batch_execute`/`ctx_execute`) for all navigation and bulk output; `qa` only for risky changes; `opus` for code that lands in the repo, `sonnet` for briefs/copy, never Fable in a subagent.

# Compact instructions

When compacting, keep: the active card key and its acceptance criteria, the current branch and its last commits, decisions made in this session and why, files touched, and open test or build failures. Drop raw tool output, file contents already committed, and exploration that led nowhere.
