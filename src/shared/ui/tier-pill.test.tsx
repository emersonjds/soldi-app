import { render, screen } from "@testing-library/react-native";

import { createWrapper } from "@/shared/testing/providers";

import { TIER_CLASS, TierPill } from "./tier-pill";

describe("TierPill", () => {
  it("shows the tier word with its dot and reads it as a faixa", async () => {
    await render(<TierPill tier="light_green" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("faixa Confortável")).toBeOnTheScreen();
    expect(screen.getByText("Confortável")).toBeOnTheScreen();
    expect(screen.getByTestId("tier-dot", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it.each([
    ["red", "Crítico"],
    ["light_red", "Atenção"],
    ["yellow", "Apertado"],
    ["light_green", "Confortável"],
    ["green", "Folga"],
  ] as const)("tints the %s word and dot with its tier color", async (tier, label) => {
    await render(<TierPill tier={tier} />, { wrapper: createWrapper() });
    expect(screen.getByText(label)).toHaveProp("className", expect.stringContaining(TIER_CLASS[tier].text));
    expect(screen.getByTestId("tier-dot", { includeHiddenElements: true })).toHaveProp(
      "className",
      expect.stringContaining(TIER_CLASS[tier].dot),
    );
  });

  it("keeps the word in the compact size", async () => {
    await render(<TierPill tier="red" size="compact" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("faixa Crítico")).toHaveTextContent("Crítico");
  });
});
