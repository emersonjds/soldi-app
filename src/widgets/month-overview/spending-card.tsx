import { router } from "expo-router";
import { View } from "react-native";

import { useCategoryReport } from "@/entities/report/model";
import { formatPct } from "@/shared/lib/percent";
import { cents } from "@/shared/lib/tier";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { ListRow } from "@/shared/ui/list-row";
import { Money } from "@/shared/ui/money";
import { Progress } from "@/shared/ui/progress";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";

const TOP = 4;

/** The month's top 4 spending categories with the server's share; nothing when the month has no spending. */
export const SpendingCard = ({ month }: { month: string }) => {
  const reportQuery = useCategoryReport(month);

  if (reportQuery.isError)
    return (
      <Card>
        <SectionHeader title="Para onde vai" />
        <ErrorState variant="card-inline" error={reportQuery.error} onRetry={() => void reportQuery.refetch()} />
      </Card>
    );
  if (!reportQuery.data) return <Skeleton className="h-70" />;
  if (reportQuery.data.spending.length === 0) return null;

  const top = [...reportQuery.data.spending]
    .sort((left, right) => cents(right.amount) - cents(left.amount))
    .slice(0, TOP);

  return (
    <Card>
      <SectionHeader
        title="Para onde vai"
        trailing={<TextLink onPress={() => router.push("/(tabs)/spending")}>Ver tudo ›</TextLink>}
      />
      {top.map((share) => (
        <View key={share.category_id} testID="spending-row" className="gap-1">
          <ListRow
            icon={share.icon}
            color={share.color}
            title={share.name}
            trailing={
              <View className="flex-row items-center gap-2">
                <Money amount={share.amount} />
                <Text className="text-xs leading-4 text-muted-foreground">{formatPct(share.pct)}</Text>
              </View>
            }
          />
          <Progress
            value={Math.min(Number(share.pct), 100)}
            className="h-1.5 bg-muted"
            indicatorClassName="rounded-full bg-brand"
          />
        </View>
      ))}
    </Card>
  );
};
