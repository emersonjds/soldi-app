import * as Haptics from "expo-haptics";
import { TriangleAlert } from "lucide-react-native";
import { getTokens, ScrollView, Text, XStack, YStack } from "tamagui";

import { useForecast } from "@/entities/forecast/model";
import { type MonthAhead, monthsAhead } from "@/entities/forecast/months-ahead";
import { monthShort } from "@/shared/lib/date";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Money } from "@/shared/ui/money";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { TierPill } from "@/shared/ui/tier-pill";

const Tile = ({ tile, critical, onPress }: { tile: MonthAhead; critical: boolean; onPress: () => void }) => (
  <YStack
    accessible
    accessibilityRole="button"
    onPress={onPress}
    w={128}
    minH={44}
    p={12}
    gap={6}
    rounded={12}
    bg="card"
    borderWidth={critical ? 2 : 1}
    borderColor={critical ? "tierRed" : "border"}
  >
    <XStack items="center" justify="space-between">
      <Text fontSize={13} lineHeight="18px" fontWeight="600" color="foreground">
        {monthShort(tile.month)}
      </Text>
      {critical ? <TriangleAlert testID="critical-icon" size={14} color={getTokens().color.tierRed.val} /> : null}
    </XStack>
    {tile.lowest ? (
      <>
        <Money amount={tile.low} />
        <TierPill tier={tile.lowest} size="compact" />
      </>
    ) : null}
  </YStack>
);

/** 12 months from today's, each with its lowest projected day; the first red month is marked Crítico. */
export const MonthsAheadCard = ({ onPickMonth }: { onPickMonth: (month: string) => void }) => {
  const forecastQuery = useForecast();

  if (forecastQuery.isError)
    return (
      <Card>
        <SectionHeader title="Próximos meses" />
        <ErrorState variant="card-inline" error={forecastQuery.error} onRetry={() => void forecastQuery.refetch()} />
      </Card>
    );
  if (!forecastQuery.data) return <Skeleton height={168} />;

  const tiles = monthsAhead(forecastQuery.data, 12);
  const firstRed = tiles.find((tile) => tile.lowest === "red")?.month;
  const pick = (month: string) => {
    void Haptics.selectionAsync().catch(() => undefined);
    onPickMonth(month);
  };

  return (
    <Card>
      <SectionHeader title="Próximos meses" />
      {/* ponytail: 12 fixed tiles, a plain ScrollView; FlashList only pays off on unbounded lists. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <XStack gap={8}>
          {tiles.map((tile) => (
            <Tile key={tile.month} tile={tile} critical={tile.month === firstRed} onPress={() => pick(tile.month)} />
          ))}
        </XStack>
      </ScrollView>
    </Card>
  );
};
