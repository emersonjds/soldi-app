# SOLM-90: Create a category from the category picker

In Lançar, Editar lançamento and Contas fixas, the picker's `Ver todas` list has no way to create a category. The owner hit it adding a Saúde expense and wanting a Farmácia subcategory on the spot. soldi-web has it (`category-select.tsx`, `category-chips.tsx`: a "Nova categoria" button that opens the create sheet with the kind and picks the new category after saving).

## Goal

Create a category without leaving the form, and come back with it picked and the form's amount, date and note kept.

## Flow

1. `CategoryPicker` (`src/entities/category/ui.tsx`): with the list open, a link chip `Nova categoria` (same `Chip variant="link"` as `Ver todas`) sits below the groups. It also shows when the list says `Nenhuma categoria encontrada.`
2. Tapping it pushes `/categories/new` with `kind` = the picker's kind, `name` = the trimmed search text when not empty, and `pick=1`. No parent is prefilled: the user turns on Subcategoria in the sheet and picks Saúde (web parity).
3. A subcategory is created in the kind the sheet was opened for (`initialKind`) when its parent is on the same side and is not Economia; otherwise in its parent's kind, as before. soldi-web posts the picker's kind too, and without it a Diário Farmácia under Saúde (Conta) would come back as a Conta the Diário picker ignores. This also applies to Ajustes > Categorias when a section opens the sheet with its kind.
4. `EditCategorySheet` gets `initialName` (prefills Nome) and `onSaved(category)`, called with the POST/PATCH response body after a successful save, before `onClose`.
5. The hand-back is a client-only zustand store, `src/entities/category/pending-pick.ts` (`usePendingPickStore`, modelled on `useLockStore`): `{ pending: { categoryId, kind } | null, offer(pick), take(kind) }`.
   - The route `src/app/categories/new.tsx`, when `pick=1`, offers the saved category's id and kind, then closes as today.
   - `CategoryPicker` takes a pending pick whose kind matches its own, calls `onSelect(categoryId)`, clears it and closes the list.
   - FSD: the route (app layer) wires feature and store; the entity never imports a feature.
6. The form underneath stays mounted, so amount, date and note are kept. Ajustes > Categorias creation does not pass `pick`, so it offers nothing.

## Cases

- A new top-level category of the form's kind gets picked.
- A new subcategory (kind daily under Saúde) gets picked and reads `Saúde › Farmácia`.
- Cancel or close without saving picks nothing and leaves no pending pick.
- A pending pick of another kind is ignored (left for a picker of that kind; the next offer replaces it).
- The search text prefills the name.

## Acceptance criteria

- `Nova categoria` shows in the open list, with or without matches, and opens `/categories/new` with `kind`, `pick=1` and `name` only when searching.
- After saving with `pick=1`, the picker of the same kind selects the new category, closes its list, and the pending pick is cleared.
- Saving without `pick` (Ajustes > Categorias) leaves no pending pick.
- Jest covers the store, the picker (open, prefill, take, ignore other kind) and the sheet (`initialName`, `onSaved`); Maestro `lancar` creates `Saúde › Farmácia` from the picker and saves the lançamento with the typed amount kept.
