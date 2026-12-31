import * as SecureStore from "expo-secure-store";
import { DeviceEventEmitter } from "react-native";
import { Uniwind } from "uniwind";

import { applyStoredAppearance, useAppearanceStore } from "./model";

jest.mock("react-native/Libraries/Utilities/NativeAppearance", () => {
  const nativeAppearance = {
    device: "dark",
    override: "auto",
    getColorScheme: () => (nativeAppearance.override === "auto" ? nativeAppearance.device : nativeAppearance.override),
    setColorScheme: (scheme: string) => {
      nativeAppearance.override = scheme;
    },
    addListener: () => undefined,
    removeListeners: () => undefined,
  };
  return { __esModule: true, default: nativeAppearance };
});
jest.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

const { default: nativeAppearance } = jest.requireMock<{ default: { device: string; override: string } }>(
  "react-native/Libraries/Utilities/NativeAppearance",
);
const store = jest.mocked(SecureStore);

const deviceTurns = (colorScheme: "light" | "dark") => {
  nativeAppearance.device = colorScheme;
  DeviceEventEmitter.emit("appearanceChanged", { colorScheme });
};

const shown = () => ({
  choice: useAppearanceStore.getState().choice,
  theme: Uniwind.currentTheme,
  native: nativeAppearance.override,
});

const CLARO = { choice: "light", theme: "light", native: "light" };

beforeEach(() => {
  store.getItem.mockReset();
  store.setItem.mockReset();
  Uniwind.setTheme("system");
  deviceTurns("dark");
});

describe("applyStoredAppearance", () => {
  it.each([
    ["light", CLARO],
    ["dark", { choice: "dark", theme: "dark", native: "dark" }],
    ["auto", { choice: "auto", theme: "dark", native: "auto" }],
  ])("starts a dark device in the stored choice %s", (stored, expected) => {
    store.getItem.mockReturnValue(stored);

    applyStoredAppearance();

    expect(store.getItem).toHaveBeenCalledWith("soldi-appearance");
    expect(shown()).toEqual(expected);
  });

  it.each([null, "", "sepia", "system"])("starts a dark device in Claro when the stored value is %p", (stored) => {
    store.getItem.mockReturnValue(stored);

    applyStoredAppearance();

    expect(shown()).toEqual(CLARO);
  });

  it("starts a dark device in Claro when the stored value cannot be read", () => {
    store.getItem.mockImplementation(() => {
      throw new Error("keychain locked");
    });

    applyStoredAppearance();

    expect(shown()).toEqual(CLARO);
  });
});

describe("choose", () => {
  it.each(["light", "dark", "auto"] as const)("stores %s for a launch behind a locked screen", (choice) => {
    useAppearanceStore.getState().choose(choice);

    expect(useAppearanceStore.getState().choice).toBe(choice);
    expect(store.setItem).toHaveBeenCalledWith("soldi-appearance", choice, { keychainAccessible: 1 });
  });

  it("keeps the choice until the app closes when it cannot be stored", () => {
    store.setItem.mockImplementation(() => {
      throw new Error("keychain full");
    });

    useAppearanceStore.getState().choose("dark");

    expect(shown()).toEqual({ choice: "dark", theme: "dark", native: "dark" });
  });

  it("follows the device live in Automático", () => {
    useAppearanceStore.getState().choose("auto");

    deviceTurns("light");
    expect(Uniwind.currentTheme).toBe("light");

    deviceTurns("dark");
    expect(Uniwind.currentTheme).toBe("dark");
  });

  it.each([
    ["light", "dark"],
    ["dark", "light"],
  ] as const)("stays %s when the device turns %s", (choice, device) => {
    useAppearanceStore.getState().choose(choice);

    deviceTurns(device);

    expect(Uniwind.currentTheme).toBe(choice);
  });
});
