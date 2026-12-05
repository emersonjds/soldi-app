import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { Chip } from "./chip";

jest.mock("expo-haptics", () => ({ selectionAsync: jest.fn(() => Promise.reject(new Error("haptics unavailable"))) }));

describe("Chip", () => {
  it("marks a selected filter in brand and ticks a selection haptic on press", async () => {
    const onPress = jest.fn();
    await render(<Chip label="Mercado" selected onPress={onPress} />, { wrapper: createWrapper() });
    const chip = screen.getByRole("button", { name: "Mercado", selected: true });
    expect(screen.getByText("Mercado")).toHaveStyle({ color: palette["brand-foreground"] });
    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it("leaves an unselected filter neutral", async () => {
    await render(<Chip label="Lazer" onPress={jest.fn()} />, { wrapper: createWrapper() });
    expect(screen.getByRole("button", { name: "Lazer", selected: false })).toBeOnTheScreen();
    expect(screen.getByText("Lazer")).toHaveStyle({ color: palette.foreground });
  });

  it("reads a removable chip as a remove action", async () => {
    const onPress = jest.fn();
    await render(<Chip variant="removable" label="Uber" onPress={onPress} />, { wrapper: createWrapper() });
    await fireEvent.press(screen.getByRole("button", { name: "Remover Uber" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it("reads a removable chip with the label it is given", async () => {
    await render(<Chip variant="removable" label="Dia 23" accessibilityLabel="Tirar filtro" onPress={jest.fn()} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByRole("button", { name: "Tirar filtro" })).toBeOnTheScreen();
    expect(screen.getByText("Dia 23")).toBeOnTheScreen();
  });

  it("shows a link chip with a trailing chevron in brand", async () => {
    await render(<Chip variant="link" label="Ver todas" onPress={jest.fn()} />, { wrapper: createWrapper() });
    expect(screen.getByText("Ver todas ›")).toHaveStyle({ color: palette.brand });
  });

  it("shows a suggestion chip as a plain button", async () => {
    await render(<Chip variant="suggestion" label="Almoço" onPress={jest.fn()} />, { wrapper: createWrapper() });
    expect(screen.getByRole("button", { name: "Almoço" })).toBeOnTheScreen();
  });
});
