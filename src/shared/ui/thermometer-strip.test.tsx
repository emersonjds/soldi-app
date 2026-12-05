import { render, screen, within } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { ThermometerStrip } from "./thermometer-strip";

describe("ThermometerStrip", () => {
  it("shows all 5 tier words and reads the current tier as a faixa", async () => {
    await render(<ThermometerStrip tier="light_green" />, { wrapper: createWrapper() });
    expect(screen.getByLabelText("Termômetro: faixa Confortável")).toBeOnTheScreen();
    for (const word of ["Crítico", "Atenção", "Apertado", "Confortável", "Folga"]) {
      expect(screen.getByText(word)).toBeOnTheScreen();
    }
  });

  it("marks Hoje over the current tier, taller and in its color", async () => {
    await render(<ThermometerStrip tier="light_green" />, { wrapper: createWrapper() });
    const current = screen.getByTestId("thermometer-light_green");
    expect(within(current).getByText("Hoje")).toBeOnTheScreen();
    expect(within(screen.getByTestId("thermometer-green")).queryByText("Hoje")).toBeNull();
    expect(screen.getByTestId("thermometer-bar-light_green")).toHaveStyle({
      height: 12,
      backgroundColor: palette["tier-light-green"],
    });
    expect(screen.getByTestId("thermometer-bar-red")).toHaveStyle({ height: 8, backgroundColor: palette["tier-red"] });
  });
});
