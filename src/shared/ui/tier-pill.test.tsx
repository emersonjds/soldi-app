import { render, screen } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { TierPill } from "./tier-pill";

describe("TierPill", () => {
  it("shows the tier word in the tier color and reads it as a faixa", async () => {
    await render(<TierPill tier="light_green" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("faixa Confortável")).toBeOnTheScreen();
    expect(screen.getByText("Confortável")).toHaveStyle({ color: palette["tier-light-green-foreground"] });
    expect(screen.getByTestId("tier-dot", { includeHiddenElements: true })).toHaveStyle({
      backgroundColor: palette["tier-light-green"],
    });
  });

  it("keeps the word in the compact size", async () => {
    await render(<TierPill tier="red" size="compact" />, { wrapper: createWrapper() });
    expect(screen.getByText("Crítico")).toHaveStyle({ fontSize: 11 });
  });
});
