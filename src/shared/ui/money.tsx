import { View } from "react-native";

import { formatBRL } from "@/shared/lib/format-brl";
import { cents } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";

import { Text } from "./text";

type Size = "hero" | "card" | "row";
type Tone = "neutral" | "income" | "expense" | "muted";

const SIZE_CLASS: Record<Exclude<Size, "hero">, string> = {
  card: "text-headline-md",
  row: "text-label-md",
};

const COLOR = {
  neutral: "text-foreground",
  income: "text-income-text",
  expense: "text-expense-text",
  muted: "text-muted-foreground",
} as const satisfies Record<Tone, string>;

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

type MoneyProps = { amount: string; size?: Size; tone?: Tone; struck?: boolean };

/** A money amount from the API (Decimal string), formatted pt-BR with tabular figures. */
export const Money = ({ amount, size = "row", tone = "neutral", struck = false }: MoneyProps) => {
  const sign = tone === "income" && cents(amount) > 0 ? "+" : "";
  const formatted = `${sign}${formatBRL(amount)}`;
  const label = `${sign ? "mais " : ""}${spoken(amount)}`;
  const text = cn("font-bold tabular-nums", COLOR[tone], struck && "line-through");

  if (size !== "hero")
    return (
      <Text className={cn(text, SIZE_CLASS[size])} accessibilityLabel={label} numberOfLines={1}>
        {formatted}
      </Text>
    );

  const digitsStart = formatted.search(/\d/);
  const decimalComma = formatted.lastIndexOf(",");
  return (
    <View accessible accessibilityLabel={label} className="flex-row items-baseline gap-0.5">
      <Text className={cn(text, "text-label-md font-medium text-muted-foreground")}>
        {formatted.slice(0, digitsStart).trim()}
      </Text>
      <Text className={cn(text, "text-display-currency-mobile")}>{formatted.slice(digitsStart, decimalComma)}</Text>
      <Text className={cn(text, "text-display-cents font-semibold")}>{formatted.slice(decimalComma)}</Text>
    </View>
  );
};
