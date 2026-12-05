import { useMonth } from "@/entities/month/model";
import { useSettings } from "@/entities/settings/model";
import { todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { nextTierDown, TIER_LABEL } from "@/shared/lib/tier";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { ThermometerStrip } from "@/shared/ui/thermometer-strip";

const TITLE = "Termômetro do mês";

/** Today's tier on the 5-tier strip and the balance that drops it a tier; a month error belongs to the hero. */
export const ThermometerCard = ({ month }: { month: string }) => {
  const monthQuery = useMonth(month);
  const settingsQuery = useSettings();

  if (month < todayISO().slice(0, 7) || monthQuery.isError) return null;
  if (settingsQuery.isError)
    return (
      <Card>
        <SectionHeader title={TITLE} />
        <ErrorState variant="card-inline" error={settingsQuery.error} onRetry={() => void settingsQuery.refetch()} />
      </Card>
    );
  if (!monthQuery.data || !settingsQuery.data) return <Skeleton className="h-33" />;

  const tier = monthQuery.data.balance_today_tier;
  const next = nextTierDown(tier, settingsQuery.data);

  return (
    <Card>
      <SectionHeader title={TITLE} />
      <ThermometerStrip tier={tier} />
      <Text className="text-sm leading-5 text-foreground">
        {`Hoje você está em ${TIER_LABEL[tier]}.${next ? ` Abaixo de ${formatBRL(next.below)} vira ${TIER_LABEL[next.tier]}.` : ""}`}
      </Text>
    </Card>
  );
};
