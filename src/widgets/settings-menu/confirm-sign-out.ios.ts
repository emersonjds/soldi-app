import { ActionSheetIOS } from "react-native";

/** Native action sheet: one confirm, no undo possible after a sign-out. */
export const confirmSignOut = (signOut: () => void) =>
  ActionSheetIOS.showActionSheetWithOptions(
    { title: "Sair da conta?", options: ["Sair", "Cancelar"], destructiveButtonIndex: 0, cancelButtonIndex: 1 },
    (index) => {
      if (index === 0) signOut();
    },
  );
