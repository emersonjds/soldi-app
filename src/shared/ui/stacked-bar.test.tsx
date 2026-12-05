import { render, screen, within } from "@testing-library/react-native";

import palette from "@/shared/config/palette.json";
import { createWrapper } from "@/shared/testing/providers";

import { StackedBar } from "./stacked-bar";

describe("StackedBar", () => {
  it("legends each segment with its amount and whole share of the total, from cents", async () => {
    await render(
      <StackedBar
        segments={[
          { label: "Gastos", amount: "2259.56", tone: "bills" },
          { label: "Guardado", amount: "1000.00", tone: "saved" },
          { label: "Livre", amount: "3196.33", tone: "free" },
        ]}
      />,
      { wrapper: createWrapper() },
    );
    expect(within(screen.getByTestId("legend-Gastos")).getByText("R$ 2.259,56")).toBeOnTheScreen();
    expect(within(screen.getByTestId("legend-Gastos")).getByText("· 35%")).toBeOnTheScreen();
    expect(within(screen.getByTestId("legend-Guardado")).getByText("R$ 1.000,00")).toBeOnTheScreen();
    expect(within(screen.getByTestId("legend-Guardado")).getByText("· 15%")).toBeOnTheScreen();
    expect(within(screen.getByTestId("legend-Livre")).getByText("R$ 3.196,33")).toBeOnTheScreen();
    expect(within(screen.getByTestId("legend-Livre")).getByText("· 50%")).toBeOnTheScreen();
    expect(screen.getByLabelText("2.259 reais e 56 centavos")).toBeOnTheScreen();
    expect(screen.getByTestId("segment-Gastos", { includeHiddenElements: true })).toHaveStyle({
      flexGrow: 225956,
      backgroundColor: palette.primary,
    });
    expect(screen.getByTestId("segment-Guardado", { includeHiddenElements: true })).toHaveStyle({
      backgroundColor: palette["cat-11"],
    });
  });

  it("drops zero and negative segments", async () => {
    await render(
      <StackedBar
        segments={[
          { label: "Gastos", amount: "100.00", tone: "bills" },
          { label: "Guardado", amount: "0.00", tone: "saved" },
          { label: "Livre", amount: "-50.00", tone: "free" },
        ]}
      />,
      { wrapper: createWrapper() },
    );
    expect(within(screen.getByTestId("legend-Gastos")).getByText("R$ 100,00")).toBeOnTheScreen();
    expect(within(screen.getByTestId("legend-Gastos")).getByText("· 100%")).toBeOnTheScreen();
    expect(screen.queryByText("Guardado")).toBeNull();
    expect(screen.queryByText("Livre")).toBeNull();
    expect(screen.queryByTestId("segment-Livre", { includeHiddenElements: true })).toBeNull();
  });
});
