import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { cofrinhoName, useCofrinhos } from "@/entities/cofrinho/model";
import type { Schemas } from "@/shared/api/client";
import { formatPct } from "@/shared/lib/percent";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Money } from "@/shared/ui/money";
import { Progress } from "@/shared/ui/progress";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

const CofrinhoLine = ({ cofrinho }: { cofrinho: Schemas["Cofrinho"] }) => (
  <View className="gap-1">
    <Text className="text-label-md font-semibold text-foreground">{cofrinhoName(cofrinho)}</Text>
    {cofrinho.progress_pct ? (
      <Progress
        value={Math.min(Number(cofrinho.progress_pct), 100)}
        className="h-1.5 bg-muted"
        indicatorClassName="rounded-full bg-brand"
      />
    ) : null}
    {cofrinho.target ? (
      <Text className="text-caption text-muted-foreground">
        <Money amount={cofrinho.balance} /> de <Money amount={cofrinho.target} />
        {cofrinho.progress_pct ? ` · ${formatPct(cofrinho.progress_pct)}` : ""}
      </Text>
    ) : (
      <Money amount={cofrinho.balance} />
    )}
  </View>
);

/** Guardado and the first 2 cofrinhos in API order; the whole card opens Economia. */
export const SavingsCard = ({ month }: { month: string }) => {
  const cofrinhosQuery = useCofrinhos(month);

  if (cofrinhosQuery.isError)
    return (
      <Card>
        <SectionHeader title="Economia" />
        <ErrorState variant="card-inline" error={cofrinhosQuery.error} onRetry={() => void cofrinhosQuery.refetch()} />
      </Card>
    );
  if (!cofrinhosQuery.data) return <Skeleton className="h-45" />;

  return (
    <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/savings")}>
      <Card>
        <SectionHeader title="Economia" />
        <View className="flex-row items-center justify-between">
          <Text className="text-caption text-muted-foreground">Guardado</Text>
          <Money amount={cofrinhosQuery.data.total_saved} />
        </View>
        {cofrinhosQuery.data.items.slice(0, 2).map((cofrinho) => (
          <CofrinhoLine key={cofrinho.category_id} cofrinho={cofrinho} />
        ))}
      </Card>
    </Pressable>
  );
};
