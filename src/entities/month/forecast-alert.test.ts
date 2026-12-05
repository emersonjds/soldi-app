import type { Schemas } from "@/shared/api/client";

import { monthViewFixture } from "./fixtures";
import { forecastAlert } from "./forecast-alert";

const day = (
  date: string,
  projected: string,
  tier: Schemas["Tier"],
  when: "past" | "today" | "future" = "future",
): Schemas["Day"] => ({
  date,
  income: "0.00",
  withdrawn: "0.00",
  bills: "0.00",
  daily: "0.00",
  previsto: "0.00",
  balance: projected,
  tier,
  projected_balance: projected,
  projected_tier: tier,
  is_today: when === "today",
  is_future: when === "future",
});

describe("forecastAlert", () => {
  it("finds the owner's November: red on the 23rd, worst on the 24th", () => {
    expect(forecastAlert(monthViewFixture.days)).toEqual({
      firstRed: { date: "2026-11-23", balance: "-675.00", today: false },
      lowest: { date: "2026-11-24", balance: "-705.00" },
    });
  });

  it("keeps the earliest of two equal lowest days and ignores a redder past", () => {
    const days = [
      day("2026-11-09", "-9000.00", "red", "past"),
      day("2026-11-10", "100.00", "yellow", "today"),
      day("2026-11-28", "-2916.00", "red"),
      day("2026-11-29", "-2916.00", "red"),
    ];

    expect(forecastAlert(days)?.lowest).toEqual({ date: "2026-11-28", balance: "-2916.00" });
  });

  it("reads today as the first red day", () => {
    const days = [day("2026-11-10", "-675.00", "red", "today"), day("2026-11-11", "0.00", "yellow")];

    expect(forecastAlert(days)).toEqual({
      firstRed: { date: "2026-11-10", balance: "-675.00", today: true },
      lowest: { date: "2026-11-10", balance: "-675.00" },
    });
  });

  it("says nothing when only light red lies ahead, or the month is past", () => {
    expect(
      forecastAlert([day("2026-11-09", "-9000.00", "red", "past"), day("2026-11-10", "-100.00", "light_red", "today")]),
    ).toBeNull();
    expect(forecastAlert([day("2026-10-31", "-9000.00", "red", "past")])).toBeNull();
  });
});
