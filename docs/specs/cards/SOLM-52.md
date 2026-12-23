# SOLM-52 — Biometric gate on relaunch and resume

`unlockWithBiometrics()` in `src/features/biometric-unlock/model.ts` is tested but never called, so a relaunch with a stored session opens straight into the tabs.

## Decisions
- **Lock state** lives in a zustand store in `src/entities/session/lock.ts` (entities, so features and app can both import it): `locked` (starts `true`), `backgroundedAt: number | null`, `lock()`, `unlock()`, and the pure helper `shouldLockOnResume(backgroundedAt, now)`.
- **Relock after 5 minutes in the background** (`RELOCK_AFTER_MS`). This is a reversible default; the owner can change the constant.
- **Cold start with a stored session**: `index.tsx` still redirects to the tabs. `src/app/(tabs)/_layout.tsx` renders `BiometricLockScreen` instead of `<Tabs>` while `locked` is true.
- **Password sign-in skips the gate**: `useSignIn` calls `unlock()` before `router.replace`.
- **Lock screen** (`src/features/biometric-unlock/ui.tsx`): it prompts once on mount, and success unlocks. On failure it stays locked and shows "O Soldi está bloqueado", "Desbloquear" (prompts again, disabled while a prompt is open) and "Entrar com senha" (`useSignOut().mutate()`). An exception from `expo-local-authentication` counts as a failed attempt. Only a device with no screen lock at all opens right away; without usable biometrics the prompt asks for the device passcode (SOLM-95).
- **Resume** (`useRelockOnResume`, mounted in the tabs layout): `background` records `backgroundedAt`. `active` calls `lock()` when `shouldLockOnResume` is true, then clears `backgroundedAt`. `inactive` (the iOS app switcher, or the Face ID prompt itself) neither records nor locks. The listener is removed on unmount.
- Sign-out leaves the lock alone. The next sign-in unlocks it.

## Out of scope
- Settings toggle for biometrics (SOLM-40).

## Acceptance
- [ ] Cold start with a session shows the gate, and a successful prompt opens the tabs.
- [ ] A failed prompt or an exception keeps the gate up with both actions. "Desbloquear" prompts again, and "Entrar com senha" signs out.
- [ ] A password sign-in opens the tabs without the gate.
- [ ] Coming back after 5 minutes or more in the background locks. Coming back sooner does not lock, and `inactive` is ignored.
- [ ] typecheck, lint and tests are green, with coverage ≥ 90% on all four metrics.

## Review follow-ups

- The gate lives in the tabs layout: a route pushed on the root Stack outside `(tabs)` is not gated; move the gate up when the first such route lands.
- Background is not recorded while already locked, so an Android biometric prompt that backgrounds the app cannot relock it after a successful unlock.
- Open as cards: privacy overlay for the app-switcher snapshot, and prompting again when a system-cancelled prompt returns to the foreground.
