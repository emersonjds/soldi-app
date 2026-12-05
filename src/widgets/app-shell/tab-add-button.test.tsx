import { render, screen, userEvent } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { TabAddButton } from "./tab-add-button";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(() => Promise.reject(new Error("haptics unavailable"))),
  ImpactFeedbackStyle: { Light: "light" },
}));

describe("TabAddButton", () => {
  it("opens the Lançar sheet with a light tap feedback", async () => {
    await render(<TabAddButton />, { wrapper: createWrapper() });

    await userEvent.setup().press(screen.getByRole("button", { name: "Lançar" }));

    expect(router.push).toHaveBeenCalledWith("/add-transaction");
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it("sits fully inside the tab bar so Android never drops a touch on it", async () => {
    await render(<TabAddButton />, { wrapper: createWrapper() });

    const button = screen.getByRole("button", { name: "Lançar" });
    expect(button).toHaveStyle({ width: 48, height: 48 });
    expect(button).not.toHaveStyle({ marginTop: -20 });
  });

  it("draws a full 48 pt brand circle", async () => {
    await render(<TabAddButton />, { wrapper: createWrapper() });

    expect(screen.getByRole("button", { name: "Lançar" })).toHaveStyle({
      backgroundColor: palette.brand,
      maxWidth: 48,
      maxHeight: 48,
    });
  });
});
