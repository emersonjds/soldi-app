import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { Segmented } from "./segmented";

jest.mock("expo-haptics", () => ({ selectionAsync: jest.fn(() => Promise.reject(new Error("haptics unavailable"))) }));

const OPTIONS = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Entrada" },
] as const;

describe("Segmented", () => {
  it("fills the selected option in brand and picks another with a selection haptic", async () => {
    const onChange = jest.fn();
    await render(<Segmented options={OPTIONS} value="expense" onChange={onChange} />, { wrapper: createWrapper() });
    expect(screen.getByText("Gasto")).toHaveStyle({ color: palette["brand-foreground"] });
    expect(screen.getByText("Entrada")).toHaveStyle({ color: palette.foreground });
    await fireEvent.press(screen.getByText("Entrada"));
    expect(onChange).toHaveBeenCalledWith("income");
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });
});
