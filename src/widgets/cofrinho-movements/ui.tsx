import { FlashList } from "@shopify/flash-list";
import { router, Stack } from "expo-router";
import { PiggyBank } from "lucide-react-native";
import { View } from "react-native";

import { useCofrinhos } from "@/entities/cofrinho/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import { useMovements } from "@/entities/transaction/model";
import { toneOf } from "@/entities/transaction/ui";
import { ApiError, type Schemas } from "@/shared/api/client";
import { nearDay, todayISO } from "@/shared/lib/date";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { ListRow } from "@/shared/ui/list-row";
import { Money } from "@/shared/ui/money";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";

const titleOf = (movement: Schemas["Transaction"], future: boolean) => {
  if (future) return "Previsto";
  return movement.cofrinho_id ? "Tirado" : "Guardado";
};

const MovementRow = ({ movement, today }: { movement: Schemas["Transaction"]; today: string }) => {
  const future = movement.date > today;
  return (
    <ListRow
      icon={movement.category.icon}
      color={movement.category.color}
      title={titleOf(movement, future)}
      caption={[nearDay(movement.date, today), movement.note].filter(Boolean).join(" · ")}
      muted={future}
      trailing={<Money amount={movement.amount} tone={toneOf(movement, future)} />}
    />
  );
};

const isUnknownCofrinho = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.type === "urn:soldi:error:not-a-cofrinho");

/** A cofrinho's history, read-only: what went in, what came back and what is scheduled; title is its name. */
export const CofrinhoMovements = ({ cofrinhoId }: { cofrinhoId: string }) => {
  const month = useSelectedMonth((state) => state.month);
  const cofrinhos = useCofrinhos(month);
  const movements = useMovements(cofrinhoId);
  // Economia's id answers with every cofrinho's movements, so its own name would mislead.
  const cofrinho = cofrinhos.data?.items.find((item) => item.category_id === cofrinhoId && !item.parent);
  const today = todayISO();

  const body = () => {
    if (isUnknownCofrinho(movements.error))
      return (
        <EmptyState
          icon={PiggyBank}
          title="Cofrinho não encontrado"
          body="Ele pode ter sido arquivado."
          action={{ label: "Voltar", onPress: () => router.back() }}
        />
      );
    if (movements.isError) return <ErrorState error={movements.error} onRetry={() => void movements.refetch()} />;
    if (!movements.data)
      return (
        <View className="gap-2 p-4">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </View>
      );
    return (
      <FlashList
        data={movements.data}
        keyExtractor={(movement) => movement.id}
        ListEmptyComponent={
          <Text className="text-center text-body-md text-muted-foreground">Nada guardado aqui ainda</Text>
        }
        renderItem={({ item }) => <MovementRow movement={item} today={today} />}
        contentContainerStyle={{ paddingVertical: 16 }}
      />
    );
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: cofrinho?.name ?? "Movimentos" }} />
      {body()}
    </View>
  );
};
