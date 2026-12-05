import { View } from "react-native";

import { TIER_LABEL, TIER_ORDER, type Tier } from "@/shared/lib/tier";
import { cn } from "@/shared/lib/utils";

import { Text } from "./text";
import { TIER_CLASS } from "./tier-pill";

/** The 5 tiers low to high with each word under its segment; the current one is taller and marked "Hoje". */
export const ThermometerStrip = ({ tier }: { tier: Tier }) => (
  <View accessible accessibilityLabel={`Termômetro: faixa ${TIER_LABEL[tier]}`} className="flex-row items-end gap-1">
    {TIER_ORDER.map((segment) => {
      const current = segment === tier;
      return (
        <View key={segment} testID={`thermometer-${segment}`} className="flex-1 items-center gap-1">
          {current ? <Text className="text-[11px] leading-3.5 font-bold text-foreground">Hoje</Text> : null}
          <View
            testID={`thermometer-bar-${segment}`}
            className={cn("self-stretch rounded-full", current ? "h-3" : "h-2", TIER_CLASS[segment].dot)}
          />
          <Text
            className={cn(
              "text-[11px] leading-3.5",
              current ? "font-bold text-foreground" : "font-normal text-muted-foreground",
            )}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {TIER_LABEL[segment]}
          </Text>
        </View>
      );
    })}
  </View>
);
