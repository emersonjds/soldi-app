# SOLM-82: Replace Tamagui and NativeWind with React Native Reusables and Uniwind

Owner decision 2026-12-05. Tamagui 3 ships behavior-only components: `Sheet` has no surface, overlay or handle look, and `ToggleGroup` has no row direction. That is the root cause of SOLM-70 (the Lançar sheet renders transparent and its segmented control and date chips collapse). Jest passed while the device was broken.

The UI layer moves to:

- **React Native Reusables (RNR)**: shadcn-style components, copied into the repo by its CLI.
- **Uniwind**: Tailwind v4 `className` for React Native, with styles compiled at build time. It replaces NativeWind v4 and Tailwind v3.

Every screen built so far moves to RNR components instead of the hand-rolled ones.

## Decisions

1. **Dependencies.**
   - Remove: `tamagui`, every `@tamagui/*`, `tamagui.config.ts` and its test, `nativewind`, `nativewind-env.d.ts`, Tailwind v3, `tailwind.config.js`, and the `withTamagui`/`withNativeWind` Metro wrappers and Babel presets.
   - Add: `uniwind` and Tailwind v4 per Uniwind's Expo setup, then RNR through `bunx --bun @react-native-reusables/cli@latest init`/`add`, which auto-detects Uniwind.
   - Use `bunx expo install` for anything that has native code.
   - Look up Uniwind and RNR APIs with context7 (`/uni-stack/uniwind`, `/founded-labs/react-native-reusables`), never from memory.
   - **Blocker:** if Uniwind or RNR does not support Expo SDK 58 / RN 0.88 / React 19.3, stop and report it. Do not downgrade anything.
2. **Tokens live once, in `src/global.css`.**
   - The RNR CSS variables (`--background`, `--foreground`, `--primary`, `--muted`, `--border`, `--destructive`, …) are filled from today's `src/shared/config/palette.json`, so `primary` is the brand green `#357a6d`.
   - Soldi's extra tokens are added as theme colors so `bg-tier-red-soft`, `text-income-text`, `bg-cat-3` and the rest work: `brand*`, `income*`, `expense*`, `split-daily`, `tier-*`, `cat-*` and `logo-*`.
   - Light only (Soldi has no dark mode).
   - Delete `palette.json` once nothing imports it. JS that needs a raw color, such as a `lucide-react-native` icon `color` or an SVG fill, reads it through Uniwind's CSS-variable hook, never a hex literal.
3. **RNR components go in `src/shared/ui/`**, with `components.json` aliases `ui → @/shared/ui` and `utils → @/shared/lib/utils` (FSD: shared layer).
   - **Replace with the RNR component:**
     - `card.tsx` → RNR `Card`
     - `skeleton.tsx` → RNR `Skeleton`
     - `progress-bar.tsx` → RNR `Progress`
     - `segmented.tsx` → RNR `ToggleGroup` (styled as the brand pill switch of the Stitch Lançar frame, in a row)
     - `tier-pill.tsx` → RNR `Badge` with a tier class map
     - `alert-banner.tsx` → RNR `Alert`
     - Tamagui `Button`/`Input`/`Switch`/`Spinner`/`Text` → RNR `Button`/`Input`/`Switch`/`Text` and RN `ActivityIndicator`
     - `XStack`/`YStack`/`View` → RN `View` with `flex-row`/`gap-*` classes
   - **Keep the domain pieces RNR has none of:** `money`, `amount-keypad`, `month-switcher`, `thermometer-strip`, `stacked-bar`, `category-icon`, `logo-mark`, `list-row`, `day-header`, `section-header`, `screen-header`, `chip` (rebuilt on RNR `Toggle`/`Button`), `empty-state` and `error-state`. They are rebuilt on RN `View` plus RNR `Text` with classes.
   - Callers adapt to the RNR API. Do not wrap an RNR component in a second component that only renames it.
4. **Sheets become native form-sheet routes.** RNR has no bottom sheet, and iOS has one.
   - `src/app/add-transaction.tsx` keeps its route and lock redirect, with `presentation: "formSheet"`, `sheetAllowedDetents: [0.92]`, `sheetGrabberVisible: true` and `sheetCornerRadius: 24` in `src/app/_layout.tsx`.
   - `PayAmountSheet` (used by `widgets/bill-list` and `widgets/month-overview/bills-card`) and `EditBillSheet` (`widgets/bill-list`) become form-sheet routes:
     - `src/app/bills/new.tsx`
     - `src/app/bills/[id]/edit.tsx`
     - `src/app/bills/[id]/pay.tsx`
     - Params: `id` plus `month`. The feature reads the bill from the existing bills query (`entities/bill/model`), with no new endpoint.
     - Exception: pay reads the row from `useMonth(month)`'s `bills_of_month`, since paid, overdue, skipped and the month's amount live only there; `month` is the row's due-date month, so a bill carried overdue into a later month (D17) opens on its own month, and only an unpaid, unskipped variable row opens the amount sheet (anything else shows `Conta não encontrada`).
   - The overlay dismiss and Fechar behaviors stay: closing calls `router.back()`.
   - The surface must be opaque (`bg-background`).
5. **Layouts come from the Stitch HTML.** `docs/design/stitch/<screen>-mobile.html` is Tailwind markup.
   - Port the layout classes (spacing, radius, flex, type scale) from it.
   - Swap Stitch's purple colors for Soldi tokens (`primary` = brand green).
   - Keep the copy and behavior the cards already shipped. Behavior does not change in this card.
   - Line heights are classes (`leading-5`), never numbers.
6. **Tests assert behavior:** text, roles, accessibility labels and state, callbacks, navigation.
   - Assertions that compared a style to a palette hex go, unless Uniwind's Jest setup resolves `className` to styles. Check that in slice 1 and write the answer in this file.
   - **Answer (slice 1):** it does not. Uniwind resolves classes through its Metro transformer and redirects `react-native` imports to its own components; Jest (`jest-expo`) bypasses both, so `className` reaches the host view as a plain prop and no style is computed. Uniwind ships no public Jest preset (its `renderUniwind` helper is internal to its repo). Hex and size assertions were dropped; where a class is the only observable of a state (muted row, overdue tint, 44 pt pill, 16 px inputs) the test asserts the `className` token instead.
   - Visual correctness is proven on the device (decision 7).
   - Update `transformIgnorePatterns` for `uniwind`, `@rn-primitives/*` and any new ESM package.
   - Coverage stays ≥ 90% on all four metrics.
7. **Device check before reporting.**
   - Rebuild the dev client only if a native module was added: `bunx expo run:ios --device "iPhone 18 Pro"`. Otherwise run Metro from the worktree with `bunx expo start --dev-client`.
   - Run `maestro test .maestro/sign-in.yaml $(bun scripts/e2e-seed.mjs)`, then `month.yaml`, then a new `.maestro/lancar.yaml` that opens Lançar from the tab bar [+], asserts `Fechar`, types 5 on the keypad, picks a category, saves and sees Mês again. Every flow ends with `takeScreenshot` into `.maestro/screenshots/` (gitignored).
   - The local API on :8080 is already running (`docs/e2e.md`).
   - Report the screenshot paths.

## Slices (at most 3 `mobile` runs)

1. **Full swap.** Decisions 1–6 across every file that imports `tamagui` today: 37 source files across `src/app`, `src/shared/ui`, `src/widgets`, `src/features` and `src/entities/category/ui.tsx`, including the three sheet routes. Gate green, then the device check (decision 7) on sign-in, Mês and Lançar.
2. **Device findings.** Fix what the screenshots show against the Stitch frames: Mês (`mes-mobile-home`), Lançar (`lancar-bottom-sheet-mobile`) and Contas fixas (no frame; follow spec §2 of `2026-12-04-stitch-screens.md`).
3. Reserve.

## Acceptance

- [ ] No `tamagui`, `@tamagui/*`, `nativewind` or Tailwind v3 in `package.json`, `bun.lock` or `src/`. `palette.json` is gone and no hex literal appears outside `src/global.css`.
- [ ] RNR components are in `src/shared/ui/` through the CLI. `components.json` is committed.
- [ ] Lançar, Pagar conta and Nova/Editar conta fixa open as native form sheets with an opaque surface. The Lançar kind switch and date chips sit in one row with one-line labels (SOLM-70 acceptance).
- [ ] Sign-in, Mês and Lançar Maestro flows pass on the simulator. Screenshots match the Stitch layout with Soldi colors.
- [ ] `bun run typecheck`, `bun run lint`, `bun run test -- --coverage --maxWorkers=2 --forceExit` (≥ 90% on all four metrics) and `bunx expo-doctor` are green.
- [ ] `.claude/CLAUDE.md` "Components" and "Styling" lines say RNR + Uniwind, and the device gotchas no longer mention Tamagui.

Closes SOLM-70 and SOLM-60 (the Lançar flow) on merge.
