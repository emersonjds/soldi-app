import { router } from "expo-router";
import { ArrowDown, ArrowUp, TrendingDown, TrendingUp, TriangleAlert } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

import { forecastAlert } from "@/entities/month/forecast-alert";
import { useMonth } from "@/entities/month/model";
import { splitOf } from "@/entities/month/split";
import { todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { cents } from "@/shared/lib/tier";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Icon } from "@/shared/ui/icon";
import { Money } from "@/shared/ui/money";
import { Skeleton } from "@/shared/ui/skeleton";
import { StackedBar } from "@/shared/ui/stacked-bar";
import { Text } from "@/shared/ui/text";
import { TextLink } from "@/shared/ui/text-link";
import { TierPill } from "@/shared/ui/tier-pill";

const Figure = ({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) => (
  <View className="flex-1 gap-1">
    <View className="flex-row items-center gap-1">
      {icon}
      <Text className="text-caption text-muted-foreground">{label}</Text>
    </View>
    {children}
  </View>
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
      <View className="gap-3">
        <Skeleton className="h-35" />
        <Skeleton className="h-42" />
      </View>
    );

  const view = monthQuery.data;
  const alert = forecastAlert(view.days);
  const split = splitOf(view.totals);
  const Trend = cents(view.projected_balance) < cents(view.balance_today) ? TrendingDown : TrendingUp;

  return (
    <View className="gap-3">
      <Card>
        <View className="flex-row items-start justify-between gap-2">
          <Text className="text-label-md font-semibold text-muted-foreground">
            {month < todayISO().slice(0, 7) ? "Fechou o mês com" : "Saldo hoje"}
          </Text>
          <TierPill tier={view.balance_today_tier} />
        </View>
        <Money amount={view.balance_today} size="hero" />
      </Card>
      <Card>
        <View className="flex-row gap-2">
          <Figure icon={<Icon as={ArrowUp} size={16} className="text-income-text" />} label="Entradas">
            <Money amount={view.totals.income} tone="income" />
          </Figure>
          <Figure icon={<Icon as={ArrowDown} size={16} className="text-expense-text" />} label="Saídas">
            <Money amount={view.totals.spent} />
          </Figure>
          <Figure icon={<Icon as={Trend} size={16} className="text-muted-foreground" />} label="Projetado">
            <Money amount={view.projected_balance} />
            <TierPill tier={view.projected_tier} size="compact" />
            <Text className="text-caption text-muted-foreground">no fim do mês</Text>
          </Figure>
        </View>
        {alert ? (
          <Alert
            testID="alert-banner"
            icon={TriangleAlert}
            iconClassName="text-expense-text"
            className="flex-row flex-wrap items-center gap-2 rounded-xl border-expense bg-expense-soft"
          >
            <AlertDescription className="flex-1 pb-0 text-label-md text-expense-text">
              {`Dia ${Number(alert.firstRed.date.slice(8, 10))} fica no vermelho: ${formatBRL(alert.firstRed.balance)}`}
            </AlertDescription>
            <TextLink
              accessibilityLabel="Ver o dia"
              className="text-expense-text"
              onPress={() => router.push({ pathname: "/transactions", params: { day: alert.firstRed.date } })}
            >
              Ver o dia ›
            </TextLink>
          </Alert>
        ) : null}
        {split ? (
          <View className="gap-2">
            <Text className="text-label-sm font-semibold text-muted-foreground">Para onde foi a entrada</Text>
            <StackedBar segments={split.segments} />
          </View>
        ) : null}
      </Card>
    </View>
  );
};
