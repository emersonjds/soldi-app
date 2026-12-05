import { render, screen } from "@testing-library/react-native";

import { DeltaChip, deltaDirection } from "./delta-chip";

describe("DeltaChip", () => {
  it.each([
    ["18.0", "100.00", "▲ 18%"],
    ["17.5", "100.00", "▲ 17,5%"],
    ["-6.0", "100.00", "▼ 6%"],
    ["0.0", "100.00", "= 0%"],
    [null, "0.00", "novo"],
    [undefined, "0.00", "novo"],
  ])("shows %s against a previous %s as %s", async (deltaPct, previousAmount, label) => {
    await render(<DeltaChip deltaPct={deltaPct} previousAmount={previousAmount} />);
    expect(screen.getByText(label)).toBeOnTheScreen();
  });

  it("shows nothing without a delta when last month had spending", async () => {
    const { toJSON } = await render(<DeltaChip deltaPct={null} previousAmount="10.00" />);
    expect(toJSON()).toBeNull();
  });

  it.each([
    ["18.0", "100.00", "up"],
    ["-6.0", "100.00", "down"],
    ["-0.0", "100.00", "flat"],
    [null, "0.00", "new"],
    [null, "10.00", undefined],
  ])("reads %s against %s as %s", (deltaPct, previousAmount, direction) => {
    expect(deltaDirection(deltaPct, previousAmount)).toBe(direction);
  });
});
