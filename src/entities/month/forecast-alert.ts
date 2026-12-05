import type { Schemas } from "@/shared/api/client";
import { cents } from "@/shared/lib/tier";

type Day = Schemas["Day"];

export type ForecastAlert = {
  firstRed: { date: string; balance: string; today: boolean };
  lowest: { date: string; balance: string };
};

/** D16 from today on: the first red day and the lowest point (earliest on ties). */
export const forecastAlert = (days: Day[]): ForecastAlert | null => {
  const ahead = days.filter((day) => day.is_today || day.is_future);
  const firstRed = ahead.find((day) => day.projected_tier === "red");
  if (!firstRed) return null;
  const lowest = ahead.reduce((low, day) => (cents(day.projected_balance) < cents(low.projected_balance) ? day : low));
  return {
    firstRed: { date: firstRed.date, balance: firstRed.projected_balance, today: firstRed.is_today },
    lowest: { date: lowest.date, balance: lowest.projected_balance },
  };
};
