import * as Haptics from "expo-haptics";
import { TriangleAlert } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";

import { useForecast } from "@/entities/forecast/model";
import { type MonthAhead, monthsAhead } from "@/entities/forecast/months-ahead";
import { monthShort } from "@/shared/lib/date";
import { cn } from "@/shared/lib/utils";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Money } from "@/shared/ui/money";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { TierPill } from "@/shared/ui/tier-pill";

const Tile = ({ tile, critical, onPress }: { tile: MonthAhead; critical: boolean; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    onPress={onPress}
    className={cn(
      "min-h-11 w-32 gap-1.5 rounded-xl bg-card p-3",
      critical ? "border-2 border-tier-red" : "border border-border",
    )}
  >
    <View className="flex-row items-center justify-between">
      <Text className="text-label-md font-semibold text-foreground">{monthShort(tile.month)}</Text>
      {critical ? <Icon as={TriangleAlert} testID="critical-icon" size={14} className="text-tier-red" /> : null}
    </View>
    {tile.lowest ? (
      <>
        <Money amount={tile.low} />
        <TierPill tier={tile.lowest} size="compact" />
      </>
    ) : null}
  </Pressable>
);

/** 12 months from today's, each with its lowest projected day; the first red month is marked Crítico. */
type MonthsAheadCardProps = { onPickMonth: (month: string) => void; onCanIAfford: () => void };

export const MonthsAheadCard = ({ onPickMonth, onCanIAfford }: MonthsAheadCardProps) => {
  const forecastQuery = useForecast();

  if (forecastQuery.isError)
    return (
      <Card>
        <SectionHeader title="Próximos meses" />
        <ErrorState variant="card-inline" error={forecastQuery.error} onRetry={() => void forecastQuery.refetch()} />
      </Card>
    );
  if (!forecastQuery.data) return <Skeleton className="h-42" />;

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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {tiles.map((tile) => (
          <Tile key={tile.month} tile={tile} critical={tile.month === firstRed} onPress={() => pick(tile.month)} />
        ))}
      </ScrollView>
      <Chip variant="link" label="Posso comprar isso?" onPress={onCanIAfford} />
    </Card>
  );
};
