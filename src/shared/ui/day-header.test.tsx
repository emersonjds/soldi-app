import { render, screen } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { DayHeader } from "./day-header";

describe("DayHeader", () => {
  it("shows the day as a header on an opaque background with the day's tier", async () => {
    await render(<DayHeader label="Hoje, 10 nov" tier="light_green" />, { wrapper: createWrapper() });
    expect(screen.getByRole("header", { name: "Hoje, 10 nov" })).toBeOnTheScreen();
    expect(screen.getByLabelText("faixa Confortável")).toBeOnTheScreen();
    expect(screen.getByTestId("day-header")).toHaveStyle({ backgroundColor: palette.background });
  });

  it("paints the surface it sits on when given one", async () => {
    await render(<DayHeader label="sáb, 7 nov" bg="muted" />, { wrapper: createWrapper() });
    expect(screen.getByTestId("day-header")).toHaveStyle({ backgroundColor: palette.muted });
  });

  it("shows no pill without a tier", async () => {
    await render(<DayHeader label="sáb, 7 nov" />, { wrapper: createWrapper() });
    expect(screen.getByRole("header", { name: "sáb, 7 nov" })).toBeOnTheScreen();
    expect(screen.queryByTestId("tier-dot")).toBeNull();
  });
});
