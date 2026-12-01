# SOLM-25 — Cookie-session auth on a native client (architect review)

**Verdict: viable, no backend change needed.** The `__Host-soldi_session` cookie (D6, `soldi/docs/specs/decisions.md`) is `HttpOnly; Secure; SameSite=Lax`, which blocks JS from reading it in a browser — that protection is irrelevant on a native client, since there is no page script to defend against; the app *is* the client, not a script running inside someone else's page.

## What a browser does for free

1. Receives `Set-Cookie` on `POST /api/auth/sign-in`, stores it in the cookie jar.
2. Sends `Cookie: __Host-soldi_session=...` on every subsequent same-origin request automatically.
3. Drops the cookie jar entry when the server responds `Set-Cookie` with an expired value (sign-out).

React Native's `fetch` (and `openapi-fetch`, which wraps it) does none of this: no jar, no automatic replay.

## What this app does instead (already implemented, SOLM-22)

`src/shared/api/cookie-middleware.ts` replaces the three browser behaviors by hand:

- `onResponse`: reads `Set-Cookie` from the response headers and writes the `name=value` pair to `expo-secure-store` (hardware-backed keychain/keystore, not AsyncStorage — never unencrypted on disk).
- `onRequest`: reads the stored cookie and sets it as the `Cookie` header on every outgoing request.
- A `401` response clears the stored cookie, matching the server's "already expired, no third-party needed" signal.

This is strictly *more* secure than a browser's cookie jar for this use case: the value lives in the OS keychain (`kSecClassGenericPassword` on iOS, Keystore-backed `EncryptedSharedPreferences` on Android via `expo-secure-store`), not in a general-purpose storage area a compromised app or device backup could read as plaintext.

## Risk this review did check and reject

- **CSRF**: irrelevant — there is no ambient browser session an attacker's page can ride; the native app is the only thing that ever sends this cookie.
- **Cookie attribute mismatch** (`SameSite=Lax`, `Secure`, `__Host-` prefix requiring HTTPS + no `Domain` attribute): none of these block a direct native HTTP client the way they block a cross-site browser request; they were never a native-client concern to begin with. Production already serves HTTPS (`getsoldi.app`), so `Secure` and `__Host-` are satisfied.
- **Token lifetime/rotation**: D6 already made revocation a row delete; nothing mobile-specific changes that.

## One real gap, already tracked

`react-native` strips `Set-Cookie` from `fetch`'s exposed `Response.headers` on some RN/Hermes versions depending on the underlying network layer (this was true for the classic XHR-based `fetch` polyfill; Expo's bundled fetch has had this fixed since SDK ~50, but it must be verified on-device, not just in the Metro/web preview). **Action**: verify `response.headers.get("set-cookie")` returns a non-null value on a real iOS/Android build during SOLM-22's QA pass, not only in the web preview target (where this file already works, since Expo's web output runs through a real browser fetch). If it returns `null` on-device, the fallback is reading `response.headers.getAll?.("set-cookie")` or, as a last resort, moving the session hand-off to a response body field for the sign-in endpoint specifically (small, additive backend change, opt-in via an `Accept: application/vnd.soldi.mobile+json` style header) — not needed unless the verification step fails.

## Decision

No backend change. Ship as-is; QA verifies the one Set-Cookie caveat above on a real device build before SOLM-25 closes.
