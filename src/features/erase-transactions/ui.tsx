import * as Haptics from "expo-haptics";
import { useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { useEraseTransactions, useTransactionCount } from "@/entities/transaction/model";
import { problemMessage } from "@/shared/api/problem-message";
import { monthLong, todayISO } from "@/shared/lib/date";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { ErrorState } from "@/shared/ui/error-state";
import { Input } from "@/shared/ui/input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Text } from "@/shared/ui/text";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";
import { useToastStore } from "@/shared/ui/undo-toast";

type Scope = "month" | "year" | "all";

const SCOPES: { value: Scope; label: string }[] = [
  { value: "month", label: "Este mês" },
  { value: "year", label: "Este ano" },
  { value: "all", label: "Tudo" },
];

const CONFIRM_WORD = "APAGAR";

/** soldi-api's period for the scope, on the São Paulo calendar. */
const periodOf = (scope: Scope, today: string) => {
  if (scope === "month") return today.slice(0, 7);
  return scope === "year" ? today.slice(0, 4) : "all";
};

const summaryOf = (count: number, scope: Scope, period: string) => {
  if (count === 0) return "Nenhum lançamento para apagar.";
  const entries = count === 1 ? "1 lançamento" : `${count} lançamentos`;
  const when = scope === "all" ? "" : ` de ${scope === "month" ? monthLong(period) : period}`;
  return `Apaga ${entries}${when}. Não dá para desfazer.`;
};

/** Apagar lançamentos: bulk and irreversible, so the exact word APAGAR unlocks the button. */
export const EraseTransactionsSheet = ({ onClose }: { onClose: () => void }) => {
  const [scope, setScope] = useState<Scope>("month");
  const [typed, setTyped] = useState("");
  const period = periodOf(scope, todayISO());
  const count = useTransactionCount(period);
  const erase = useEraseTransactions();

  const changeScope = (next: string | undefined) => {
    if (next !== "month" && next !== "year" && next !== "all") return;
    void Haptics.selectionAsync().catch(() => undefined);
    setScope(next);
  };

  const submit = () =>
    erase.mutate(period, {
      onSuccess: () => {
        useToastStore.getState().show({ message: "Lançamentos apagados" });
        onClose();
      },
    });

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-5 p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title="Apagar lançamentos" onClose={onClose} />
      <ToggleGroup
        type="single"
        value={scope}
        onValueChange={changeScope}
        className="flex-row gap-1 rounded-xl bg-muted p-1"
      >
        {SCOPES.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className={cn("h-11 flex-1 rounded-lg", scope === option.value ? "bg-brand" : "bg-transparent")}
          >
            <Text
              className={cn(
                "text-sm leading-5 font-semibold",
                scope === option.value ? "text-brand-foreground" : "text-foreground",
              )}
            >
              {option.label}
            </Text>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {count.isPending ? <Skeleton className="h-12" /> : null}
      {count.isError ? <ErrorState variant="card-inline" error={count.error} onRetry={() => count.refetch()} /> : null}
      {count.isSuccess ? (
        <Text className="text-body-lg text-foreground">{summaryOf(count.data, scope, period)}</Text>
      ) : null}
      <View className="gap-2">
        <Text className="text-label-md font-semibold text-foreground">Digite APAGAR para confirmar</Text>
        <Input
          accessibilityLabel="Digite APAGAR para confirmar"
          autoCapitalize="characters"
          autoCorrect={false}
          value={typed}
          onChangeText={setTyped}
          className="h-12 rounded-xl"
        />
        {erase.isError ? (
          <Text className="text-body-md text-destructive">
            {problemMessage(erase.error, "Não foi possível apagar. Tente de novo.")}
          </Text>
        ) : null}
      </View>
      <Button
        variant="destructive"
        className="h-13 rounded-[14px]"
        disabled={typed !== CONFIRM_WORD || !count.data || erase.isPending}
        onPress={submit}
      >
        {erase.isPending ? <ActivityIndicator colorClassName="accent-primary-foreground" /> : null}
        <Text className="text-base leading-6 font-semibold">Apagar</Text>
      </Button>
    </ScrollView>
  );
};
