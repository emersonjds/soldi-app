import { ActionSheetIOS, AppState } from "react-native";

export type CategoryActions = { onEdit: () => void; onArchive: () => void };

/** Native action sheet of a row's "⋮": Editar / Excluir. It draws above the lock, so it goes when the app leaves the foreground. */
export const showCategoryOptions = (name: string, { onEdit, onArchive }: CategoryActions) => {
  const subscription = AppState.addEventListener("change", (status) => {
    if (status === "active") return;
    subscription.remove();
    ActionSheetIOS.dismissActionSheet();
  });
  ActionSheetIOS.showActionSheetWithOptions(
    { title: name, options: ["Editar", "Excluir", "Cancelar"], destructiveButtonIndex: 1, cancelButtonIndex: 2 },
    (index) => {
      subscription.remove();
      if (index === 0) onEdit();
      if (index === 1) onArchive();
    },
  );
};
