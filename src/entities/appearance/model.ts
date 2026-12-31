import * as SecureStore from "expo-secure-store";
import { Uniwind } from "uniwind";
import { create } from "zustand";

const STORAGE_KEY = "soldi-appearance";
export const APPEARANCES = ["light", "dark", "auto"] as const;

export type Appearance = (typeof APPEARANCES)[number];

export const APPEARANCE_LABELS: Record<Appearance, string> = { light: "Claro", dark: "Escuro", auto: "Automático" };

type AppearanceState = {
  choice: Appearance;
  choose: (choice: Appearance) => void;
};

const applyTheme = (choice: Appearance) => Uniwind.setTheme(choice === "auto" ? "system" : choice);

const storedAppearance = (): Appearance => {
  try {
    const stored = SecureStore.getItem(STORAGE_KEY);
    return APPEARANCES.find((appearance) => appearance === stored) ?? "light";
  } catch {
    return "light";
  }
};

export const useAppearanceStore = create<AppearanceState>()((set) => ({
  choice: "light",
  choose: (choice) => {
    applyTheme(choice);
    set({ choice });
    try {
      SecureStore.setItem(STORAGE_KEY, choice, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
    } catch {
      // The choice still holds until the app closes.
    }
  },
}));

export const applyStoredAppearance = () => {
  const choice = storedAppearance();
  applyTheme(choice);
  useAppearanceStore.setState({ choice });
};
