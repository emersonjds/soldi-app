import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useMonth } from "@/entities/month/model";
import { useSignOut } from "@/entities/session/model";
import palette from "@/shared/config/palette.json";
import { addMonths, monthLong, todayISO } from "@/shared/lib/date";
import { formatBRL } from "@/shared/lib/format-brl";
import { AddTransactionFab } from "@/widgets/app-shell/add-transaction-fab";

export default function MonthScreen() {
  const [month, setMonth] = useState(() => todayISO().slice(0, 7));
  const { data, isLoading, isError, refetch } = useMonth(month);
  const signOut = useSignOut();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-1 px-6 pt-4 gap-6">
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => setMonth((current) => addMonths(current, -1))}
            accessibilityLabel="Mês anterior"
            hitSlop={8}
          >
            <Text className="text-xl text-brand">‹</Text>
          </Pressable>

          <Text className="text-xl font-semibold text-foreground">{monthLong(month)}</Text>

          <Pressable
            onPress={() => setMonth((current) => addMonths(current, 1))}
            accessibilityLabel="Próximo mês"
            hitSlop={8}
          >
            <Text className="text-xl text-brand">›</Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={palette.brand} />
          </View>
        ) : null}

        {isError ? (
          <View className="flex-1 items-center justify-center gap-3">
            <Text className="text-center text-expense">Não foi possível carregar o mês.</Text>
            <Pressable onPress={() => refetch()}>
              <Text className="text-brand">Tentar de novo</Text>
            </Pressable>
          </View>
        ) : null}

        {data && data.days.length === 0 ? (
          <View className="flex-1 items-center justify-center">
            <Text className="text-center text-muted-foreground">Nenhum lançamento neste mês ainda.</Text>
          </View>
        ) : null}

        {data && data.days.length > 0 ? (
          <View className="rounded-card bg-tier-green-soft p-6 gap-1">
            <Text className="text-sm text-tier-green-foreground">Saldo hoje</Text>
            <Text className="text-3xl font-semibold text-tier-green-foreground">{formatBRL(data.balance_today)}</Text>
          </View>
        ) : null}

        <Text className="text-sm text-muted-foreground self-end" onPress={() => signOut.mutate()}>
          Sair
        </Text>
      </View>

      <AddTransactionFab />
    </SafeAreaView>
  );
}
