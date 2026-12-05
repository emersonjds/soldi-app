import { router } from "expo-router";
import { Text, XStack, YStack } from "tamagui";

import { useCategoryReport } from "@/entities/report/model";
import { formatPct } from "@/shared/lib/percent";
import { cents } from "@/shared/lib/tier";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { ListRow } from "@/shared/ui/list-row";
import { Money } from "@/shared/ui/money";
import { ProgressBar } from "@/shared/ui/progress-bar";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";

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
  if (!reportQuery.data) return <Skeleton height={280} />;
  if (reportQuery.data.spending.length === 0) return null;

  const top = [...reportQuery.data.spending]
    .sort((left, right) => cents(right.amount) - cents(left.amount))
    .slice(0, TOP);

  return (
    <Card>
      <SectionHeader
        title="Para onde vai"
        trailing={
          <Text
            accessibilityRole="link"
            hitSlop={12}
            fontSize={14}
            lineHeight="20px"
            fontWeight="600"
            color="brand"
            onPress={() => router.push("/(tabs)/spending")}
          >
            Ver tudo ›
          </Text>
        }
      />
      {top.map((share) => (
        <YStack key={share.category_id} testID="spending-row" gap={4}>
          <ListRow
            icon={share.icon}
            color={share.color}
            title={share.name}
            trailing={
              <XStack items="center" gap={8}>
                <Money amount={share.amount} />
                <Text fontSize={12} lineHeight="16px" color="mutedForeground">
                  {formatPct(share.pct)}
                </Text>
              </XStack>
            }
          />
          <ProgressBar value={share.pct} />
        </YStack>
      ))}
    </Card>
  );
};
