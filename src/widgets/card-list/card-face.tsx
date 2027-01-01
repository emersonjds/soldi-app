import { CreditCard } from "lucide-react-native";
import { Pressable, useWindowDimensions, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { withUniwind } from "uniwind";

import { bankOf } from "@/entities/bill/bank";
import { networkLabel } from "@/entities/bill/card-network";
import { formatBRL } from "@/shared/lib/format-brl";
import { cn } from "@/shared/lib/utils";
import { Icon } from "@/shared/ui/icon";
import { Text } from "@/shared/ui/text";

import type { CardRow } from "./card-row";

const ChipLines = withUniwind(Svg, { color: { fromClassName: "className", styleProperty: "color" } });

const Chip = ({ disc, discInk }: { disc: string; discInk: string }) => (
  <View aria-hidden className={cn("h-7 w-9 rounded-[6px] opacity-85", disc)}>
    <ChipLines
      width={36}
      height={28}
      viewBox="0 0 36 28"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      className={discInk}
    >
      <Path d="M0 9.5h11.5M0 18.5h11.5M24.5 9.5H36M24.5 18.5H36M18 0v7M18 21v7" />
      <Rect x={11.5} y={7} width={13} height={14} rx={3.5} />
    </ChipLines>
  </View>
);

/** System font scale from which the due date and the network no longer fit on one line. */
const LARGE_TEXT = 1.3;

/** SOL-311 §1: the ratio is a minimum, the face grows with its text. */
export const CardFace = ({
  row: { card, amount, when, label },
  hint,
  onPress,
}: {
  row: CardRow;
  hint: string;
  onPress: () => void;
}) => {
  const { initial, face, ink, disc, discInk, depth } = bankOf(card.name);
  const network = networkLabel(card.network);
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      className={cn(
        "w-full max-w-90 flex-row rounded-card border border-foreground/20 bg-linear-to-br from-25% active:opacity-70",
        face,
        depth,
      )}
    >
      {/* Yoga fixes the height of a view that has an aspect ratio: this empty one holds the ratio under the content. */}
      <View className="-mr-[100%] aspect-[1.586] w-full" />
      <View className="w-full justify-between gap-3 p-4">
        <View className="flex-row items-start gap-2.5">
          <View aria-hidden className={cn("size-8 items-center justify-center rounded-full", disc)}>
            {initial ? (
              <Text allowFontScaling={false} className={cn("text-body-lg font-bold", discInk)}>
                {initial}
              </Text>
            ) : (
              <Icon as={CreditCard} size={18} className={discInk} />
            )}
          </View>
          <Text className={cn("flex-1 pt-1 text-body-lg font-semibold", ink)}>{card.name}</Text>
        </View>
        <Chip disc={disc} discInk={discInk} />
        <View className="gap-1">
          <Text
            accessibilityLabel={amount === undefined ? "valor indisponível" : undefined}
            className={cn("text-2xl leading-8 font-semibold tabular-nums", ink)}
          >
            {amount === undefined ? "—" : formatBRL(amount)}
          </Text>
          <View
            className={cn(
              "gap-x-3 gap-y-1",
              fontScale > LARGE_TEXT ? "items-start" : "flex-row items-end justify-between",
            )}
          >
            <Text className={cn("shrink text-body-md", ink)}>{when}</Text>
            {network ? <Text className={cn("max-w-full text-body-md font-bold", ink)}>{network}</Text> : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
};
