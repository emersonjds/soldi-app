# SOLM-101: dark mode

Owner request. Web decision D67 and the dark table in `soldi-web`'s `docs/specs/cards/SOL-289.md` are binding. No API change, no new dependency, no native change (ships over the air), except the Android navigation bar buttons: they need `expo-navigation-bar` and a store build (SOLM-104).

## Rules

- Ajustes > Aparência: one radio group `Claro`, `Escuro`, `Automático` (hint `Segue o seu aparelho`). Applies on tap, no save button, no color choice.
- Stored on the device only. Default Claro; missing, unknown or unreadable value is Claro. Sign-out keeps it. If the write fails, the choice holds until the app closes.
- The 24 category circles (white glyph included) and the logo dots are the same in both themes.

## 1. Mechanism (Uniwind 1.14, read in `node_modules/uniwind/src`)

- `src/global.css:4-91`: every color that changes moves from `@theme` to `@layer theme { :root { @variant light { … } @variant dark { … } } }`. Logo, `cat-*`, radius, fonts and type stay in `@theme`. Both variants must declare the same names, or the bundler logs `All themes must have the same variables` (`bundler/artifacts/css/themes.ts:118-126`).
- `Uniwind.setTheme("light" | "dark")` turns device following off and calls `Appearance.setColorScheme`. `"system"` turns it on and passes `auto` on RN 0.88 (`core/config/config.common.ts:67-120`). It reads the scheme before clearing the override, so Escuro to Automático can show the old theme until the native event arrives; no code of ours is needed.
- `useCSSVariable` subscribes to theme changes and re-renders live (`hooks/useCSSVariable/useCSSVariable.ts:55,99-105`). Tab bar, header, charts and logo need no change for that.
- Native: iOS overrides every window's interface style, Android sets the AppCompat night mode (`AppTheme` is DayNight, `configChanges` has `uiMode`, so no activity restart). Alerts, date picker, keyboard, menus and the sheet container follow. RN alerts copy the window's override (`RCTAlertController.mm:42-48`).
- Today `userInterfaceStyle` is `automatic` and nothing calls `setTheme`, so on a dark device the `dark:` classes in `shared/ui` already apply over light tokens. `setTheme("light")` on start fixes that too.

## 2. Cold start

- `src/entities/appearance/model.ts`: `type Appearance = "light" | "dark" | "auto"`; zustand `useAppearanceStore { choice, choose(choice) }`; `applyStoredAppearance()`. Key `soldi-appearance`, `SecureStore.getItem`/`setItem` (synchronous) in try/catch, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` so a launch behind a locked screen can still read it.
- `applyStoredAppearance()` runs at module scope in `src/app/_layout.tsx:20`, next to `showRemindersInForeground()`: after `global.css` loads, before the first render, with the splash still up. Rejected: an effect (one light frame) and `getItemAsync` (needs a gate).
- Limit: the native splash is drawn before JS, so it can only follow the device, never the choice. Keep the single mint splash (`app.json`, `#e6f1ee`) in both. A `dark` splash would show dark to every Claro user with a dark device, and needs a store build. Escuro users see mint, then dark.
- iOS keeps keychain values across a reinstall, so the choice can survive one. Accepted.

## 3. Spots that do not follow the tokens

| Where | Fix |
|---|---|
| `src/app/_layout.tsx:43` StatusBar | `style="auto"`, plus `statusBarStyle` from `useUniwind().theme` in the root Stack: on iOS react-native-screens paints the bar and keeps the old theme after a change inside the app |
| `src/app/_layout.tsx:36-38` native header; container behind every screen and sheet | Wrap `OnboardingGate` and `Stack` in expo-router's `ThemeProvider`: `dark` from `useUniwind().theme`, `fonts` from `DefaultTheme`, colors from `useCSSVariable`: primary, background, card, text = foreground, border, notification = destructive. Drop `headerStyle`. Without it the title is `rgb(28,28,30)` on a dark card, the container is `rgb(242,242,242)` and the header is forced light. In light, the back arrow goes from iOS blue to brand |
| `src/app/(tabs)/_layout.tsx:21-43` tab bar | None: live tokens. Scene background comes from `ThemeProvider` |
| `src/widgets/app-shell/privacy-cover.tsx:17`, `src/features/biometric-unlock/ui.tsx:52-80` | None: tokens; needs the three derived values below |
| `src/shared/ui/date-chips.tsx:49,85` date picker | None: no `themeVariant`, it inherits the window; check on the device |
| `src/shared/ui/category-icon.tsx:168` glyph `text-brand-foreground` turns dark | `text-white` on a known color, `text-background` on the `bg-muted-foreground` fallback |
| `src/shared/ui/button.tsx:22,63`, `badge.tsx:35` `text-white` (2.28:1 on the dark destructive) | `text-primary-foreground` (7.39:1; still white in light); drop `dark:bg-destructive/60` |
| `src/features/delete-account/ui.tsx:52`, `src/features/erase-transactions/ui.tsx:120` `accent-white` | `accent-primary-foreground` |
| `src/shared/ui/month-switcher.tsx:38` pill held by its shadow (card on background is 1.1:1) | Add `border border-border`. Cards, alert, toast and select already have a border; the round add buttons are solid brand |
| Donut, line chart, bars, logo | None: tokens. The app renders no bitmap |

Derived values: `brand-strong #93d3c4` (web `brand-hover`): 10.44 on background, 9.51 card, 8.50 popover, 7.95 secondary, 6.99 accent, 7.20 brand-soft. `brand-highlight #1f3a35` (web `brand-soft`): `brand-strong` on it 7.20. `brand-highlight-foreground #a5dccd` (web `tier-green-foreground`): 8.00 on it.

## 4. Votes (architect)

- (a) Sign-in, sign-up, reset and onboarding **follow the choice**: the web's reason is its public landing, the app has none; a new install is light anyway, and forcing light would flash on sign-out and need a second theme path.
- (b) Lock screen and privacy cover **follow**: they sit between two dark screens; a light one is a flash at every resume.
- (c) **Page** `/settings/appearance` with the native header, like the Termômetro row (`settings-menu/ui.tsx:71-78`): the whole screen shows the result of the tap; a sheet hides it behind a scrim.

## 5. Acceptance

1. `src/shared/testing/palette.test.ts` parses both variant blocks plus `@theme` from `global.css`. Text pairs at 4.5:1: the web's list for tokens the app has, `brand-strong` on the six surfaces above, both highlight pairs, income/expense text on their soft, `primary-foreground` on `destructive`. Graphics at 3:1 on card: primary, ring, income, expense, split-daily, the 24 categories. Tiers at 3:1 in dark only: light yellow (2.17) and light green (2.61) already miss it, as on the web. `cat-22` is the tightest at 3.04.
2. Both variants hold the same names, and `@theme` holds only the colors in `UNCHANGED_IN_DARK` (`logo-1..5`, `cat-1..24`).
3. `model.test.ts`: each choice, missing, unknown, `getItem` throws, `setItem` throws. Sign-out leaves the key.
4. Live device change: Automático follows, Claro and Escuro ignore it. `NativeAppearance` is null under Jest, so stub it before importing `uniwind`, then emit `appearanceChanged` on `DeviceEventEmitter`.
5. `category-icon.test.tsx`: white glyph on a known color. `app.test.tsx`: the route opens from Ajustes, and redirects when locked.
6. Maestro `.maestro/appearance.yaml`: Ajustes, Aparência, Escuro, back, row reads `Aparência, Escuro`; relaunch, unlock (`relaunch-lock.yaml`), still Escuro; one screenshot of Mês.
7. By hand, once per platform, in Escuro on a light device and Claro on a dark one: relaunch without a flash, an alert, the date picker, the keyboard, a sheet, Android navigation buttons; Automático with `xcrun simctl ui booted appearance dark`.

## 6. Slices

**Slice 1, theme (15 min).** Models: `src/entities/session/lock.ts`; `soldi-web`'s `web/src/app/palette.test.ts`. Red: acceptance 1 to 4 and the glyph test. Then `global.css`, `entities/appearance/model.ts`, `app/_layout.tsx` and the section 3 fixes. Replace the "light only" comment at `global.css:4`. SecureStore mocks that render the root layout gain `getItem` and `setItem`. The app stays light for everyone.

**Slice 2, screen (15 min).** Models: `src/app/thermometer.tsx` (route and lock redirect); the radio rows in `src/features/edit-thermometer/ui.tsx:148-166` (make them `Pressable`, the group `accessibilityRole="radiogroup"`). Red: UI test (tap applies and checks, hint read out, 56 px rows) and the route test. Then:
- `src/features/choose-appearance/ui.tsx`, `src/app/settings/appearance.tsx`, and `Stack.Screen name="settings/appearance"` with `nativeHeader`, title `Aparência`.
- `src/widgets/settings-menu/ui.tsx`: section `Aparência` after Termômetro, one `MenuRow` with the choice as caption; delete the comment at line 54 (no color choice).
- Maestro flow, and docs: `.claude/agents/pixel.md:3,14` and `.claude/CLAUDE.md:16` (light and dark), `.claude/CLAUDE.md:34` (both variant blocks; source of truth is the web preset), `.claude/agents/designer.md:13` (`src/global.css`, both themes). `docs/design/tokens.md` does not exist in this repo: remove the references, do not create it.

## Out of scope

Syncing across devices, a dark splash or icon, store screenshots, a toggle outside Ajustes.
