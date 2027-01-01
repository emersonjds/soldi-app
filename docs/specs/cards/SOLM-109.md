# SOLM-109: menu toggles per user

App part of `soldi-api`'s `docs/specs/cards/SOL-301.md`, which is binding for the contract (0.30.0), copy and states. `soldi-web`'s `/ajustes/menus` is the model.

## Rules

- `useFeature(feature)` is off while the session loads, when an older API leaves the field out and after a failed refetch. `useAdmin` is off in the first two cases; a failed refetch keeps it, so the owner is not thrown out of the screen. The API guards every admin request.
- Returning to the foreground reads `["session"]` again and nothing else. A failed read signs nobody out and shows no toast; a 401 leaves as any other 401 does.
- Minha conta keeps the account on screen after a failed read, so a name being typed is not lost.
- Ajustes has the section Administração, row Menus em teste, for the owner only.
- `/settings/menus`: locked goes to the lock screen, loading shows the skeleton, signed out goes to Entrar, anyone but the owner goes to Mês without an admin request.
- A tap saves. The group shows the tapped state and stays disabled until the session is read again. A failed save goes back to the previous state with a toast.
- Without internet the load error reads Sem internet, as in every other screen; otherwise Não foi possível carregar os menus.
- The Cartões row in Ajustes and `/cards` are not gated.

## Acceptance

- [x] The owner sees the row and the screen, and a state saves and reads back.
- [x] Another account has no row, and the address opens Mês.
- [x] A change reaches a person on launch or return to the foreground.
- [x] An older API or a failed read shows no toggled menu and breaks nothing else.
