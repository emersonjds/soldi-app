# Soldi App Security Charter

## Principles

### I. The session credential stays in this device's secure storage

Always keep the session cookie and the trusted-device cookie in the operating system's secure storage, bound to this device. Never write them to plain files, logs, links, notifications or analytics, and never send them to any address other than the Soldi API.

- Why: The session cookie is the account. Whoever copies it reads and changes a person's finances without knowing the password.

### II. A locked app shows and does nothing

Always require the device's own authentication before a signed-in app shows any screen or runs any action, whatever opened it: a launch, a link, a notification or a return from the background. When authentication cannot run, the app MUST stay locked unless the device has no screen lock at all.

- Why: People lend and lose unlocked phones. A lock that opens when a check is missing protects no one.

### III. Money and names stay out of sight outside the app

Always cover financial content when the app leaves the foreground, and never let a system dialog or overlay stay above that cover or above the lock. Notification text MUST respect the phone's own setting for hiding sensitive content.

- Why: The app switcher and the lock screen are visible to anyone near the phone.

### IV. Leaving an account leaves nothing behind

When a session ends for any reason (sign-out, account deletion, or the server ending it), always remove that account's session cookie, cached data, scheduled reminders and delivered notifications from the phone.

- Why: The next person to hold or use the phone must not learn about the previous account.

### V. Links and notifications are untrusted input

Always treat link parameters and notification payloads as untrusted. Validate their shape before use, open only routes inside the app, and never perform a change without a tap on the screen that shows it.

- Why: Any app or web page can open a link into Soldi.

### VI. Traffic to the API is always encrypted

Released builds MUST talk to the Soldi API only over HTTPS. Never add a cleartext exception to a released build.

- Why: On a shared network, unencrypted traffic hands over the session cookie.

### VII. Only the maintainer can ship code to phones

Always require proof of origin for every binary and every over-the-air update, and run release tools at a fixed, reviewed version.

- Why: An update replaces the code that reads the session cookie on every phone at once.

### VIII. The app asks the phone only for what it uses

Never ship a permission, exported component or development tool that no feature of the released app needs.

- Why: Every extra permission is something an attacker can use and something a person has to trust.

### IX. Secrets never enter the repository or the bundle

Never commit a secret or a local environment file, and never put a secret in a public build variable. Values in the bundle MUST be treated as public.

- Why: The repository is public and history is permanent, and anyone can unpack a mobile app.

## Baseline discipline

Lagune holds this charter, every principle, every time. A principle is not suspended because a control looks small, familiar, or unlikely to be hit. This is not a judgement call.

### Only the controls the project needs

Lagune recommends and applies only the controls this project's context calls for. A control the project does not need is never added for completeness, and a generic checklist is not thoroughness. Every later phase acts on what the system actually does, never on what it might hypothetically do.

- Why: effort spent on risks the project does not have buries the risks it does have. Fewer, right-sized controls are easier to apply, prove, and keep true than a checklist no one finishes.

### Prefer the simplest vetted control

When a control is needed, reach for the safest option already proven, in order: a control this project already has, then a platform or framework built-in, then a well-maintained vetted library, and only then custom code. Never hand-roll a security primitive (cryptography, escaping, authentication, sessions) that a vetted standard already provides. A new dependency is new attack surface, justified and not assumed. Code, an endpoint, or a feature the project does not use is attack surface too, so removing it is itself a control.

- Why: hand-rolled security is where subtle, unaudited bugs live, and a second control duplicating an existing one is the one that gets forgotten and drifts. Boring, standard controls are easier to audit and harder to get wrong, and less surface is less to defend.

### When a control seems skippable

A control is held even when a reason to skip it feels reasonable:

- "Too small to need a control": small gaps are where breaches start.
- "Already handled elsewhere": assumed coverage is exactly how gaps hide.
- "Unlikely to be hit": attackers target the path no one is watching.
- "It works, ship it": working and safe are different claims, and the charter requires both.

## Governance

- This charter guides every security decision in each Lagune phase, and every change to it is reviewed and approved by the maintainer.
- It holds only what a deterministic check cannot capture, so it never repeats a control that linters or automated tools already enforces.

Version: 1.0.0 | Ratified: 2026-12-23
