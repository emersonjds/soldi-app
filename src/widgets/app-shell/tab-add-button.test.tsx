import { render, screen, userEvent } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";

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

  it("keeps a 48 px touch target", async () => {
    await render(<TabAddButton />, { wrapper: createWrapper() });

    expect(screen.getByRole("button", { name: "Lançar" })).toHaveProp("className", expect.stringContaining("size-12"));
  });
});
