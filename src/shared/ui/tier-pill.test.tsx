import { render, screen } from "@testing-library/react-native";

import { createWrapper } from "@/shared/testing/providers";

import { TierPill } from "./tier-pill";

describe("TierPill", () => {
  it("shows the tier word with its dot and reads it as a faixa", async () => {
    await render(<TierPill tier="light_green" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("faixa Confortável")).toBeOnTheScreen();
    expect(screen.getByText("Confortável")).toBeOnTheScreen();
    expect(screen.getByTestId("tier-dot", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("keeps the word in the compact size", async () => {
    await render(<TierPill tier="red" size="compact" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("faixa Crítico")).toHaveTextContent("Crítico");
  });
});
