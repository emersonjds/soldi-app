import { FORECAST, FORECAST_LATE_OPENING, forecastFixture, forecastMockFixture } from "./fixtures";
import { monthsAhead } from "./months-ahead";

describe("monthsAhead", () => {
  it("gives the owner's next six months by their lowest tier and red days", () => {
    expect(monthsAhead(FORECAST, 6)).toEqual([
      { month: "2026-11", lowest: "red", low: "-2916.00", redDays: 7 },
      { month: "2026-12", lowest: "red", low: "-7577.00", redDays: 9 },
      { month: "2027-01", lowest: "red", low: "-7577.00", redDays: 31 },
      { month: "2027-02", lowest: "red", low: "-7577.00", redDays: 28 },
      { month: "2027-03", lowest: "red", low: "-7577.00", redDays: 31 },
      { month: "2027-04", lowest: "red", low: "-7577.00", redDays: 30 },
    ]);
    expect(monthsAhead(FORECAST, 12).at(-1)?.month).toBe("2027-10");
  });

  it("takes the tier of the lowest day, not the last", () => {
    const rising = forecastFixture("2026-11-10", "2026-11-10", "2027-10-31", [
      ["2026-11-10", "1842.10"],
      ["2026-12-05", "2500.00"],
    ]);
    expect(monthsAhead(rising, 3)).toEqual([
      { month: "2026-11", lowest: "light_green", low: "1842.10", redDays: 0 },
      { month: "2026-12", lowest: "light_green", low: "1842.10", redDays: 0 },
      { month: "2027-01", lowest: "green", low: "2500.00", redDays: 0 },
    ]);
  });

  it("finds the low on the month's last day, and in a month with one forecast day", () => {
    const dip = forecastFixture("2026-11-10", "2026-11-10", "2026-12-01", [
      ["2026-11-10", "100.00"],
      ["2026-11-30", "-0.40"],
      ["2026-12-01", "50.00"],
    ]);
    expect(monthsAhead(dip, 2).map(({ month, low }) => [month, low])).toEqual([
      ["2026-11", "-0.40"],
      ["2026-12", "50.00"],
    ]);
  });

  it("leaves the months before the opening date without a tier", () => {
    expect(monthsAhead(FORECAST_LATE_OPENING, 3).map(({ lowest, low }) => [lowest, low])).toEqual([
      [null, null],
      [null, null],
      ["light_green", "1000.00"],
    ]);
  });

  it("gives the Mês mock's 12 tiles from the current month, março 2027 the first red one", () => {
    const tiles = monthsAhead(forecastMockFixture, 12);

    expect(tiles.map((tile) => tile.month)).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
      "2027-03",
      "2027-04",
      "2027-05",
      "2027-06",
      "2027-07",
      "2027-08",
      "2027-09",
      "2027-10",
    ]);
    expect(tiles.find((tile) => tile.lowest === "red")).toEqual({
      month: "2027-03",
      lowest: "red",
      low: "-420.00",
      redDays: 5,
    });
    expect(tiles[0]).toMatchObject({ lowest: "light_red", low: "-312.40" });
  });
});
