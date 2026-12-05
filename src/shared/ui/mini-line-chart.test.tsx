import { render, screen } from "@testing-library/react-native";

import { MiniLineChart } from "./mini-line-chart";

const hidden = { includeHiddenElements: true };
const pathOf = (testID: string) => String(screen.getByTestId(testID, hidden).props.d);

describe("MiniLineChart", () => {
  it("draws both series with the legend and one label per point", async () => {
    await render(
      <MiniLineChart
        labels={["dez", "jan", "fev"]}
        muted={{ label: "Sem a compra", values: [300, 200, 100] }}
        brand={{ label: "Com a compra", values: [200, 100, 0] }}
      />,
    );

    for (const text of ["Sem a compra", "Com a compra", "dez", "jan", "fev"])
      expect(screen.getByText(text)).toBeOnTheScreen();
    expect(pathOf("line-muted")).toMatch(/^M[\d.]+ [\d.]+ L[\d.]+ [\d.]+ L[\d.]+ [\d.]+$/);
    expect(pathOf("line-brand").split("L")).toHaveLength(3);
    expect(screen.queryByTestId("chart-mark", hidden)).not.toBeOnTheScreen();
  });

  it("puts the highest value on top and the lowest at the bottom", async () => {
    await render(
      <MiniLineChart
        labels={["a", "b"]}
        muted={{ label: "x", values: [100, 0] }}
        brand={{ label: "y", values: [0, 0] }}
      />,
    );
    const [first, second] = pathOf("line-muted")
      .slice(1)
      .split(" L")
      .map((point) => Number(point.split(" ")[1]));
    expect(first).toBeLessThan(second);
  });

  it("skips the points without a value", async () => {
    await render(
      <MiniLineChart
        labels={["a", "b", "c"]}
        muted={{ label: "x", values: [null, 5, 6] }}
        brand={{ label: "y", values: [null, 4, 5] }}
      />,
    );
    expect(pathOf("line-muted").split("L")).toHaveLength(2);
  });

  it("stays finite for a flat series and for very large amounts", async () => {
    const { rerender } = await render(
      <MiniLineChart
        labels={["a", "b"]}
        muted={{ label: "x", values: [7, 7] }}
        brand={{ label: "y", values: [7, 7] }}
      />,
    );
    expect(pathOf("line-brand")).not.toMatch(/NaN|Infinity/);

    await rerender(
      <MiniLineChart
        labels={["a", "b"]}
        muted={{ label: "x", values: [300_000, 300_000] }}
        brand={{ label: "y", values: [-9_999_999_999, -9_999_999_999] }}
      />,
    );
    expect(pathOf("line-brand")).not.toMatch(/NaN|Infinity/);
    expect(pathOf("line-muted")).not.toMatch(/NaN|Infinity/);
  });

  it("marks one point, with the alert icon on a red month", async () => {
    const { rerender } = await render(
      <MiniLineChart
        labels={["a", "b"]}
        muted={{ label: "x", values: [2, 1] }}
        brand={{ label: "y", values: [1, 0] }}
        marked={{ index: 1, alert: false }}
      />,
    );
    expect(screen.getByTestId("chart-mark", hidden)).toBeTruthy();
    expect(screen.queryByTestId("chart-alert-icon", hidden)).not.toBeOnTheScreen();

    await rerender(
      <MiniLineChart
        labels={["a", "b"]}
        muted={{ label: "x", values: [2, 1] }}
        brand={{ label: "y", values: [1, 0] }}
        marked={{ index: 1, alert: true }}
      />,
    );
    expect(screen.getByTestId("chart-alert-icon", hidden)).toBeTruthy();
  });
});
