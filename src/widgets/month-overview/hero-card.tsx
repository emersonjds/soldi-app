import { router } from "expo-router";
import { ArrowDown, ArrowUp, TrendingDown, TrendingUp } from "lucide-react-native";
import type { ReactNode } from "react";
import { getTokens, Text, XStack, YStack } from "tamagui";

import { forecastAlert } from "@/entities/month/forecast-alert";
import { useMonth } from "@/entities/month/model";
import { splitOf } from "@/entities/month/split";
import { todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents } from "@/shared/lib/tier";
import { AlertBanner } from "@/shared/ui/alert-banner";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Money } from "@/shared/ui/money";
import { Skeleton } from "@/shared/ui/skeleton";
import { StackedBar } from "@/shared/ui/stacked-bar";
import { TierPill } from "@/shared/ui/tier-pill";

const Figure = ({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) => (
  <YStack flex={1} gap={4}>
    <XStack items="center" gap={4}>
      {icon}
      <Text fontSize={12} lineHeight="16px" color="mutedForeground">
        {label}
      </Text>
    </XStack>
    {children}
  </YStack>
);

/** Saldo hoje, then Entradas / Saídas / Projetado with the red-day alert and the split of the entrada. */
export const HeroCard = ({ month }: { month: string }) => {
  const monthQuery = useMonth(month);

  if (monthQuery.isError)
    return (
      <Card>
        <ErrorState variant="card-inline" error={monthQuery.error} onRetry={() => void monthQuery.refetch()} />
      </Card>
    );
  if (!monthQuery.data)
    return (
      <YStack gap={12}>
        <Skeleton height={140} />
        <Skeleton height={168} />
      </YStack>
    );

  const view = monthQuery.data;
  const alert = forecastAlert(view.days);
  const split = splitOf(view.totals);
  const color = getTokens().color;
  const Trend = cents(view.projected_balance) < cents(view.balance_today) ? TrendingDown : TrendingUp;

  return (
    <YStack gap={12}>
      <Card>
        <Text fontSize={14} lineHeight="20px" color="mutedForeground">
          {month < todayISO().slice(0, 7) ? "Fechou o mês com" : "Saldo hoje"}
        </Text>
        <Money amount={view.balance_today} size="hero" />
        <TierPill tier={view.balance_today_tier} />
      </Card>
      <Card>
        <XStack gap={8}>
          <Figure icon={<ArrowUp size={16} color={color.incomeText.val} />} label="Entradas">
            <Money amount={view.totals.income} tone="income" />
          </Figure>
          <Figure icon={<ArrowDown size={16} color={color.expenseText.val} />} label="Saídas">
            <Money amount={view.totals.spent} />
          </Figure>
          <Figure icon={<Trend size={16} color={color.mutedForeground.val} />} label="Projetado">
            <Money amount={view.projected_balance} />
            <TierPill tier={view.projected_tier} size="compact" />
            <Text fontSize={11} lineHeight="14px" color="mutedForeground">
              no fim do mês
            </Text>
          </Figure>
        </XStack>
        {alert ? (
          <AlertBanner
            text={`Dia ${Number(alert.firstRed.date.slice(8, 10))} fica no vermelho: ${formatBRL(alert.firstRed.balance)}`}
            linkLabel="Ver o dia ›"
            onLinkPress={() => router.push({ pathname: "/transactions", params: { day: alert.firstRed.date } })}
          />
        ) : null}
        {split ? (
          <YStack gap={8}>
            <Text fontSize={14} lineHeight="20px" fontWeight="600" color="foreground">
              Para onde foi a entrada
            </Text>
            <StackedBar segments={split.segments} />
          </YStack>
        ) : null}
      </Card>
    </YStack>
  );
};
