import { type ColorTokens, Text, XStack } from "tamagui";

import { formatBRL } from "@/shared/lib/format-brl";
import { cents } from "@/shared/lib/tier";

type Size = "hero" | "card" | "row";
type Tone = "neutral" | "income" | "expense" | "muted";

const FONT_SIZE: Record<Size, number> = { hero: 44, card: 28, row: 15 };

const COLOR: Record<Tone, ColorTokens> = {
  neutral: "foreground" as ColorTokens,
  income: "incomeText" as ColorTokens,
  expense: "expenseText" as ColorTokens,
  muted: "mutedForeground" as ColorTokens,
};

const wholeNumber = new Intl.NumberFormat("pt-BR");

/** "1842.10" → "1.842 reais e 10 centavos", integer cents so no float rounding. */
const spoken = (amount: string) => {
  const total = cents(amount);
  const reais = Math.trunc(Math.abs(total) / 100);
  const centavos = Math.abs(total) % 100;
  const parts = [
    reais > 0 || centavos === 0 ? `${wholeNumber.format(reais)} ${reais === 1 ? "real" : "reais"}` : "",
    centavos > 0 ? `${centavos} ${centavos === 1 ? "centavo" : "centavos"}` : "",
  ].filter(Boolean);
  return `${total < 0 ? "menos " : ""}${parts.join(" e ")}`;
};

/** A money amount from the API (Decimal string), formatted pt-BR with tabular figures. */
export const Money = ({ amount, size = "row", tone = "neutral" }: { amount: string; size?: Size; tone?: Tone }) => {
  const sign = tone === "income" && cents(amount) > 0 ? "+" : "";
  const formatted = `${sign}${formatBRL(amount)}`;
  const label = `${sign ? "mais " : ""}${spoken(amount)}`;
  const text = { color: COLOR[tone], fontWeight: "700", fontVariant: ["tabular-nums"] } as const;

  if (size !== "hero")
    return (
      <Text {...text} fontSize={FONT_SIZE[size]} accessibilityLabel={label} numberOfLines={1}>
        {formatted}
      </Text>
    );

  const decimalComma = formatted.lastIndexOf(",");
  return (
    <XStack accessible accessibilityLabel={label} items="flex-start">
      <Text {...text} fontSize={44} lineHeight={52} letterSpacing={-0.88}>
        {formatted.slice(0, decimalComma)}
      </Text>
      <Text {...text} fontSize={24} lineHeight={32}>
        {formatted.slice(decimalComma)}
      </Text>
    </XStack>
  );
};
