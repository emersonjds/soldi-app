import { CreditCard } from "lucide-react-native";
import { View } from "react-native";

import { cn } from "@/shared/lib/utils";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

import { bankOf } from "./bank";
import { useCards } from "./model";

const SIZES = {
  row: { slot: "size-10", card: "h-7 w-10 rounded-[6px]", initial: "text-body-lg", icon: 20 },
  chip: { slot: "h-4 w-6", card: "h-4 w-6 rounded-[3px]", initial: "text-[10px] leading-3", icon: 12 },
};

/** SOL-311 §3: a card in its bank's color. Decoration: it always sits beside the card's name. */
export const BankMark = ({ name, size = "row" }: { name: string; size?: keyof typeof SIZES }) => {
  const { initial, face, ink } = bankOf(name);
  const { slot, card, initial: initialText, icon } = SIZES[size];
  return (
    <View aria-hidden className={cn("shrink-0 items-center justify-center", slot)}>
      <View
        testID="bank-mark-card"
        className={cn("items-center justify-center border border-foreground/20", card, face)}
      >
        {initial ? (
          <Text allowFontScaling={false} className={cn("font-bold", initialText, ink)}>
            {initial}
          </Text>
        ) : (
          <Icon as={CreditCard} testID="bank-mark-icon" size={icon} className={ink} />
        )}
      </View>
    </View>
  );
};

/** The mark of an entry that pays a card's fatura, by its `recurring_bill_id`; none for any other entry. */
export const useFaturaMark = () => {
  const cards = useCards().data;
  return (billId?: string | null) => {
    const card = cards?.find(({ id }) => id === billId);
    return card ? <BankMark name={card.name} /> : undefined;
  };
};
