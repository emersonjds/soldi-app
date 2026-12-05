import { router } from "expo-router";
import { Text, XStack, YStack } from "tamagui";

import { useCofrinhos } from "@/entities/cofrinho/model";
import type { Schemas } from "@/shared/api/client";
import { formatPct } from "@/shared/lib/percent";
import { Card } from "@/shared/ui/card";
import { ErrorState } from "@/shared/ui/error-state";
import { Money } from "@/shared/ui/money";
import { ProgressBar } from "@/shared/ui/progress-bar";
import { SectionHeader } from "@/shared/ui/section-header";
import { Skeleton } from "@/shared/ui/skeleton";

const CofrinhoLine = ({ cofrinho }: { cofrinho: Schemas["Cofrinho"] }) => (
  <YStack gap={4}>
    <Text fontSize={14} lineHeight="20px" fontWeight="600" color="foreground">
      {cofrinho.name}
    </Text>
    {cofrinho.progress_pct ? <ProgressBar value={cofrinho.progress_pct} /> : null}
    {cofrinho.target ? (
      <Text fontSize={13} lineHeight="18px" color="mutedForeground">
        <Money amount={cofrinho.balance} /> de <Money amount={cofrinho.target} />
        {cofrinho.progress_pct ? ` · ${formatPct(cofrinho.progress_pct)}` : ""}
      </Text>
    ) : (
      <Money amount={cofrinho.balance} />
    )}
  </YStack>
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
  if (!cofrinhosQuery.data) return <Skeleton height={180} />;

  return (
    <Card onPress={() => router.push("/(tabs)/savings")}>
      <SectionHeader title="Economia" />
      <XStack items="center" justify="space-between">
        <Text fontSize={14} lineHeight="20px" color="mutedForeground">
          Guardado
        </Text>
        <Money amount={cofrinhosQuery.data.total_saved} />
      </XStack>
      {cofrinhosQuery.data.items.slice(0, 2).map((cofrinho) => (
        <CofrinhoLine key={cofrinho.category_id} cofrinho={cofrinho} />
      ))}
    </Card>
  );
};
