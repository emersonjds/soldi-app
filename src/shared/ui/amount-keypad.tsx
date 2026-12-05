import { Delete } from "lucide-react-native";
import { View } from "react-native";

import { formatBRL } from "@/shared/lib/format-brl";
import { fromCents } from "@/shared/lib/tier";

import { Button } from "./button";
import { Icon } from "./icon";
import { Text } from "./text";

const MAX_DIGITS = 10;

const DIGIT_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
];

const KEY_CLASS = "h-11 flex-1 rounded-xl bg-muted active:bg-accent";

const typeKey = (amountCents: number, key: string) => {
  return Number(`${amountCents || ""}${key}`.slice(0, MAX_DIGITS));
};

const eraseLastDigit = (amountCents: number) => Number(String(amountCents).slice(0, -1));

type AmountKeypadProps = {
  amountCents: number;
  onChange: (amountCents: number) => void;
};

const KeyButton = ({ digitKey, amountCents, onChange }: AmountKeypadProps & { digitKey: string }) => (
  <Button variant="ghost" className={KEY_CLASS} onPress={() => onChange(typeKey(amountCents, digitKey))}>
    <Text className="text-headline-md font-semibold text-foreground">{digitKey}</Text>
  </Button>
);

/** Hero amount of the frames: muted `R$`, bold reais, smaller cents; read once as the whole amount. */
export const AmountDisplay = ({ amountCents }: { amountCents: number }) => {
  const formatted = formatBRL(fromCents(amountCents));
  const digitsStart = formatted.search(/\d/);
  const decimalComma = formatted.lastIndexOf(",");
  return (
    <View accessible accessibilityLabel={formatted} className="flex-row items-baseline justify-center gap-1">
      <Text aria-hidden className="text-headline-md font-medium text-muted-foreground">
        {formatted.slice(0, digitsStart).trim()}
      </Text>
      <Text
        aria-hidden
        numberOfLines={1}
        adjustsFontSizeToFit
        className="text-display-currency-mobile font-bold text-foreground tabular-nums"
      >
        {formatted.slice(digitsStart, decimalComma)}
      </Text>
      <Text aria-hidden className="text-display-cents font-semibold text-foreground tabular-nums">
        {formatted.slice(decimalComma)}
      </Text>
    </View>
  );
};

/** `onToggleSign` swaps the `00` key for `−/+`, for an amount that may be negative. */
export const AmountKeypad = ({
  amountCents,
  onChange,
  onToggleSign,
}: AmountKeypadProps & { onToggleSign?: () => void }) => {
  const keyProps = { amountCents, onChange };
  return (
    <View className="gap-1.5">
      {DIGIT_ROWS.map((row) => (
        <View key={row.join()} className="flex-row gap-1.5">
          {row.map((digitKey) => (
            <KeyButton key={digitKey} digitKey={digitKey} {...keyProps} />
          ))}
        </View>
      ))}
      <View className="flex-row gap-1.5">
        {onToggleSign ? (
          <Button variant="ghost" className={KEY_CLASS} accessibilityLabel="Inverter sinal" onPress={onToggleSign}>
            <Text className="text-headline-md font-semibold text-foreground">−/+</Text>
          </Button>
        ) : (
          <KeyButton digitKey="00" {...keyProps} />
        )}
        <KeyButton digitKey="0" {...keyProps} />
        <Button
          variant="ghost"
          className={KEY_CLASS}
          accessibilityLabel="Apagar"
          onPress={() => onChange(eraseLastDigit(amountCents))}
        >
          <Icon as={Delete} size={22} className="text-foreground" />
        </Button>
      </View>
    </View>
  );
};
