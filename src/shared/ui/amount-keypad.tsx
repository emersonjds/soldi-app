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

const KEY_CLASS = "h-12 flex-1 rounded-xl bg-muted active:bg-accent";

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
    <Text className="text-2xl leading-8 font-semibold text-foreground">{digitKey}</Text>
  </Button>
);

export const AmountKeypad = ({ amountCents, onChange }: AmountKeypadProps) => {
  const keyProps = { amountCents, onChange };
  return (
    <View className="gap-2">
      <Text
        className="py-3 text-center text-[40px] leading-[48px] font-bold text-foreground"
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatBRL(fromCents(amountCents))}
      </Text>
      {DIGIT_ROWS.map((row) => (
        <View key={row.join()} className="flex-row gap-2">
          {row.map((digitKey) => (
            <KeyButton key={digitKey} digitKey={digitKey} {...keyProps} />
          ))}
        </View>
      ))}
      <View className="flex-row gap-2">
        <KeyButton digitKey="00" {...keyProps} />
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
