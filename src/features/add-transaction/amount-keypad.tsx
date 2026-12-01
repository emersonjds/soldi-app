import { Delete } from "@tamagui/lucide-icons";
import { Button, Text, XStack, YStack } from "tamagui";

import { formatBRL } from "@/shared/lib/format-brl";
import { fromCents } from "@/shared/lib/tier";

const MAX_DIGITS = 10;

const DIGIT_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
];

const typeKey = (amountCents: number, key: string) => {
  const digits = `${amountCents || ""}${key}`;
  return digits.length > MAX_DIGITS ? amountCents : Number(digits);
};

const eraseLastDigit = (amountCents: number) => Number(String(amountCents).slice(0, -1));

type AmountKeypadProps = {
  amountCents: number;
  onChange: (amountCents: number) => void;
};

const KeyButton = ({ digitKey, amountCents, onChange }: AmountKeypadProps & { digitKey: string }) => (
  <Button flex={1} h={56} size="xl" variant="quiet" onPress={() => onChange(typeKey(amountCents, digitKey))}>
    {digitKey}
  </Button>
);

export const AmountKeypad = ({ amountCents, onChange }: AmountKeypadProps) => {
  const keyProps = { amountCents, onChange };
  return (
    <YStack gap="2">
      <Text fontSize={40} fontWeight="700" text="center" color="foreground">
        {formatBRL(fromCents(amountCents))}
      </Text>
      {DIGIT_ROWS.map((row) => (
        <XStack key={row.join()} gap="2">
          {row.map((digitKey) => (
            <KeyButton key={digitKey} digitKey={digitKey} {...keyProps} />
          ))}
        </XStack>
      ))}
      <XStack gap="2">
        <KeyButton digitKey="00" {...keyProps} />
        <KeyButton digitKey="0" {...keyProps} />
        <Button
          flex={1}
          h={56}
          size="xl"
          variant="quiet"
          icon={Delete}
          accessibilityLabel="Apagar"
          onPress={() => onChange(eraseLastDigit(amountCents))}
        />
      </XStack>
    </YStack>
  );
};
