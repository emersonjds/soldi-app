import type { Schemas } from "@/shared/api/client";

export type Tier = Schemas["Tier"];

export const TIER_ORDER: readonly Tier[] = ["red", "light_red", "yellow", "light_green", "green"];

export const TIER_LABEL: Record<Tier, string> = {
  red: "Crítico",
  light_red: "Atenção",
  yellow: "Apertado",
  light_green: "Confortável",
  green: "Folga",
};

export type TierBounds = Pick<Schemas["Settings"], "tier_red" | "tier_zero" | "tier_yellow" | "tier_green">;

/** An API decimal in whole cents: integer math, exact up to 2^53 cents. */
export const cents = (amount: string) => {
  const [whole, fraction = ""] = amount.split(".");
  const sign = whole.startsWith("-") ? -1 : 1;
  return Number(whole) * 100 + sign * Number(fraction.padEnd(2, "0"));
};

/** Whole cents back to an API decimal: `-67500` → `-675.00`. */
export const fromCents = (value: number) => {
  const digits = String(Math.abs(value)).padStart(3, "0");
  return `${value < 0 ? "-" : ""}${digits.slice(0, -2)}.${digits.slice(-2)}`;
};

/** The server's rule: each bound is the lowest balance of the next tier up. */
export const tierOf = (balance: string, bounds: TierBounds): Tier => {
  const value = cents(balance);
  if (value < cents(bounds.tier_red)) return "red";
  if (value < cents(bounds.tier_zero)) return "light_red";
  if (value < cents(bounds.tier_yellow)) return "yellow";
  if (value < cents(bounds.tier_green)) return "light_green";
  return "green";
};
