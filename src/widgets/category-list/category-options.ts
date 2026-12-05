import { Alert } from "react-native";

import type { CategoryActions } from "./category-options.ios";

export const showCategoryOptions = (name: string, { onEdit, onArchive }: CategoryActions) =>
  Alert.alert(name, undefined, [
    { text: "Cancelar", style: "cancel" },
    { text: "Editar", onPress: onEdit },
    { text: "Excluir", style: "destructive", onPress: onArchive },
  ]);
