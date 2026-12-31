# SOLM-100: no color grid in the category form

Owner request 2026-12-30: no color choice, simple and functional. Web side: SOL-288.

- `src/features/edit-category/ui.tsx`: delete the color grid and `takenColors`. `model.ts`: drop `color` from the form schema, defaults, create and edit payloads. The API gives a new top-level category the lowest free color.
- Icon preview: the parent's color for a subcategory, the stored color when editing, none when creating a top-level category.
- Delete `CATEGORY_COLORS` if nothing else uses it. Keep the `cat-*` tokens: lists and charts use the stored color.
- Update any Maestro flow that taps a color.

Acceptance: the form offers no color; create and edit send no `color`; lists and charts are unchanged.
