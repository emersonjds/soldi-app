import { render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";

import { createWrapper } from "@/shared/testing/providers";

import { AddTransactionFab } from "./add-transaction-fab";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

describe("AddTransactionFab", () => {
  it("opens the Lançar sheet", async () => {
    await render(<AddTransactionFab />, { wrapper: createWrapper() });

    await userEvent.setup().press(screen.getByLabelText("Lançar"));

    expect(router.push).toHaveBeenCalledWith("/add-transaction");
  });
});
