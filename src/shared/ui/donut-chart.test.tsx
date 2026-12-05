import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { DonutChart } from "./donut-chart";

const slices = [
  { key: "rent", color: "cat-1", weight: 300 },
  { key: "market", color: "cat-2", weight: 100 },
  { key: "outras", color: "muted", weight: 0 },
];

describe("DonutChart", () => {
  it("draws one arc per slice with weight and the center content", async () => {
    await render(
      <DonutChart slices={slices}>
        <Text>Total de saídas</Text>
      </DonutChart>,
    );
    expect(screen.getByText("Total de saídas")).toBeOnTheScreen();
    expect(screen.getByTestId("slice-rent", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId("slice-market", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId("slice-outras", { includeHiddenElements: true })).toBeNull();
  });

  it("sizes each arc by its weight and starts it where the previous one ended", async () => {
    await render(<DonutChart slices={slices}>{null}</DonutChart>);
    const circumference = 2 * Math.PI * 78;
    const rent = screen.getByTestId("slice-rent", { includeHiddenElements: true });
    const market = screen.getByTestId("slice-market", { includeHiddenElements: true });
    expect(JSON.stringify(rent.props)).toContain(String((circumference * 3) / 4 - 2));
    expect(JSON.stringify(market.props)).toContain(String((-circumference * 3) / 4));
  });

  it("closes the ring without a gap when only one slice has weight", async () => {
    await render(<DonutChart slices={[slices[0], slices[2]]}>{null}</DonutChart>);
    const circumference = 2 * Math.PI * 78;
    expect(JSON.stringify(screen.getByTestId("slice-rent", { includeHiddenElements: true }).props)).toContain(
      `"strokeDasharray":["${circumference}","${circumference}"]`,
    );
  });

  it("calls the slice's onPress and dims the others when one is selected", async () => {
    const onPress = jest.fn();
    await render(
      <DonutChart slices={[{ ...slices[0], onPress }, slices[1]]} selectedKey="rent">
        {null}
      </DonutChart>,
    );
    await fireEvent.press(screen.getByTestId("slice-rent", { includeHiddenElements: true }));
    expect(onPress).toHaveBeenCalled();
    expect(JSON.stringify(screen.getByTestId("slice-market", { includeHiddenElements: true }).props)).toContain("0.35");
  });
});
