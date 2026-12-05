import type { Schemas } from "@/shared/api/client";

type Day = Schemas["Day"];

export type ForecastAlert = { firstRed: { date: string; balance: string } };

/** D16 from today on: the first red day. */
export const forecastAlert = (days: Day[]): ForecastAlert | null => {
  const firstRed = days.find((day) => (day.is_today || day.is_future) && day.projected_tier === "red");
  return firstRed ? { firstRed: { date: firstRed.date, balance: firstRed.projected_balance } } : null;
};
