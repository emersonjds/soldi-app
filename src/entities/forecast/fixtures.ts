import type { Schemas } from "@/shared/api/client";
import { type TierBounds, tierOf } from "@/shared/lib/tier";

/** web's test SETTINGS bounds. */
export const WEB_BOUNDS: TierBounds = {
  tier_red: "-500.00",
  tier_zero: "0.00",
  tier_yellow: "1000.00",
  tier_green: "2000.00",
};

/** §2.1a bounds: -R$ 312,40 stays Atenção and -R$ 420,00 is Crítico. */
const MOCK_BOUNDS: TierBounds = { ...WEB_BOUNDS, tier_red: "-400.00" };

const datesBetween = (from: string, to: string) => {
  const dates: string[] = [];
  for (let at = Date.parse(from); at <= Date.parse(to); at += 86_400_000)
    dates.push(new Date(at).toISOString().slice(0, 10));
  return dates;
};

/** Test-only. Days `from` to `to`; each `[date, balance]` step holds until the next one. */
export const forecastFixture = (
  today: string,
  from: string,
  to: string,
  steps: [string, string][],
  bounds = WEB_BOUNDS,
): Schemas["Forecast"] => ({
  today,
  days: datesBetween(from, to).map((date) => {
    const balance = steps.filter(([on]) => on <= date).pop()?.[1] ?? steps[0][1];
    return { date, projected_balance: balance, projected_tier: tierOf(balance, bounds) };
  }),
});

/** web's owner forecast from 10/11 (SOL-49 data); -R$ 7.577,00 holds from Dec 30 on. */
export const FORECAST = forecastFixture("2026-11-10", "2026-11-10", "2027-10-31", [
  ["2026-11-10", "6150.00"],
  ["2026-11-23", "-675.00"],
  ["2026-11-25", "-916.00"],
  ["2026-11-28", "-2916.00"],
  ["2026-11-30", "491.00"],
  ["2026-12-23", "-4409.00"],
  ["2026-12-28", "-6409.00"],
  ["2026-12-30", "-7577.00"],
]);

/** Opening on 15/01/2027: November and December have no day. */
export const FORECAST_LATE_OPENING = forecastFixture("2026-11-10", "2027-01-15", "2027-10-31", [
  ["2027-01-15", "1000.00"],
  ["2027-02-10", "2500.00"],
]);

/** Test-only: the Mês mock of §2.1a, nov 2026 → out 2027, março 2027 the first red month at -R$ 420,00. */
export const forecastMockFixture = forecastFixture(
  "2026-11-10",
  "2026-11-10",
  "2027-10-31",
  [
    ["2026-11-10", "1842.10"],
    ["2026-11-30", "-312.40"],
    ["2026-12-05", "2100.00"],
    ["2027-03-20", "-420.00"],
    ["2027-03-25", "1500.00"],
  ],
  MOCK_BOUNDS,
);
