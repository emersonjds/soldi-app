import * as Haptics from "expo-haptics";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { getTokens, Text, XStack } from "tamagui";

import { addMonths, monthLong, todayISO } from "@/shared/lib/date";

const Arrow = ({ label, onPress, Icon }: { label: string; onPress: () => void; Icon: typeof ChevronLeft }) => (
  <XStack
    accessible
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    w={44}
    h={44}
    rounded="full"
    items="center"
    justify="center"
  >
    <Icon size={18} color={getTokens().color.brand.val} />
  </XStack>
);

/** `‹ novembro de 2026 ›`; tapping the label goes back to the current São Paulo month. */
export const MonthSwitcher = ({ month, onChange }: { month: string; onChange: (month: string) => void }) => {
  const change = (next: string) => {
    if (next === month) return;
    void Haptics.selectionAsync().catch(() => undefined);
    onChange(next);
  };
  return (
    <XStack items="center" justify="space-between">
      <Arrow label="Mês anterior" Icon={ChevronLeft} onPress={() => change(addMonths(month, -1))} />
      <XStack
        accessible
        accessibilityRole="button"
        accessibilityLabel={monthLong(month)}
        accessibilityHint="Voltar para o mês atual"
        onPress={() => change(todayISO().slice(0, 7))}
        minH={44}
        items="center"
      >
        <Text fontSize={20} lineHeight="28px" fontWeight="600" color="foreground">
          {monthLong(month)}
        </Text>
      </XStack>
      <Arrow label="Próximo mês" Icon={ChevronRight} onPress={() => change(addMonths(month, 1))} />
    </XStack>
  );
};
