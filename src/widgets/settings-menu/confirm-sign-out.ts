import { Alert } from "react-native";

export const confirmSignOut = (signOut: () => void) =>
  Alert.alert("Sair da conta?", undefined, [
    { text: "Cancelar", style: "cancel" },
    { text: "Sair", style: "destructive", onPress: signOut },
  ]);
