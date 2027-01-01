# SOLM-113: cards that look like credit cards, in the app

`soldi-web`'s `docs/specs/cards/SOL-311.md` is binding: same bank table, colors, copy, order and states. API 0.32.0 already sends `network`. No new dependency, no native change. Only the differences are below.

| Web brief | App | Why |
|---|---|---|
| Bandeira is a native select | Six chips, the app's single choice pattern, right after `Nome` | The app has no select |
| `Pagar com` chips | Saldo and up to two cards share the segmented control; from three cards on, wrapping chips (it was from four) | With the 24px mark, four segments leave about 36px for a name at 390px |
| Lançamentos and Contas a pagar: the 40px mark replaces the category circle | The same. Both rows are `ListRow`, which has that circle, so the mark goes in its slot and not inline before the name | A second mark beside a card icon says the same thing twice |
| The face is as tall as `aspect-ratio`, or taller | An empty view holds 1.586 under the content | Yoga fixes the height of a view that has an aspect ratio, and large text would leave the face |
| Gradient from `transparent` | From the tint at 0%, `from-black/0` or `from-white/0` | A fade from transparent black to white can turn grey on a native gradient |
| Inner ring | 1px border, same color | Same look, drawn by both systems |
| Hover and focus | The app's pressed opacity | No pointer on a phone |

- Accounts without the `cards` menu keep their list of cards; the 40px mark replaces its grey card icon. They do not see the face or Bandeira.
- The initial on the face and on the marks does not grow with the system font: it is decoration in a fixed shape, hidden from screen readers. All other text grows.
- An archived card's payment keeps the category circle in Lançamentos: the API does not list archived cards, so its name is not known there.
- The colors are in `@theme` of `src/global.css`, the same in light and dark. A test checks 4.5:1 on both ends of each face.

## To check on a phone

Gradient and chip on iPhone and Android; face height at the default and the largest font size; a 100-character name; dark mode with BTG, XP and C6.
