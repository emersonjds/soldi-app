const whole = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

/** An API percentage (`"26.0"`) as `26%`; display only, ported from web/src/shared/lib/percent.ts. */
export const formatPct = (pct: string) => `${whole.format(Number(pct))}%`;

/** An API percentage digit for digit with a pt-BR comma, no rounding: `"53.1"` → `53,1`, `"18.0"` → `18`. */
export const formatSentPct = (pct: string) => pct.replace(/\.0+$/, "").replace(".", ",");

/** Whole percent of `base`, half to even, in integer cents. */
export const wholeShare = (part: number, base: number) => {
  const floor = Math.floor((part * 100) / base);
  const twice = 2 * (part * 100 - floor * base);
  return floor + (twice > base || (twice === base && floor % 2 === 1) ? 1 : 0);
};
