import { ActionSheetIOS } from "react-native";

export type CategoryActions = { onEdit: () => void; onArchive: () => void };

/** Native action sheet of a row's "⋮": Editar / Excluir. */
export const showCategoryOptions = (name: string, { onEdit, onArchive }: CategoryActions) =>
  ActionSheetIOS.showActionSheetWithOptions(
    { title: name, options: ["Editar", "Excluir", "Cancelar"], destructiveButtonIndex: 1, cancelButtonIndex: 2 },
    (index) => {
      if (index === 0) onEdit();
      if (index === 1) onArchive();
    },
  );
