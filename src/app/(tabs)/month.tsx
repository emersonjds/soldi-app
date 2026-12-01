import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useMonth } from "@/entities/month/model";
import { useSignOut } from "@/entities/session/model";
import { formatBRL } from "@/shared/lib/format-brl";
import { monthLong, todayISO } from "@/shared/lib/date";

export default function MonthScreen() {
  const month = todayISO().slice(0, 7);
  const { data, isLoading, isError } = useMonth(month);
  const signOut = useSignOut();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-1 px-6 pt-4 gap-6">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-semibold text-foreground">{monthLong(month)}</Text>
          <Text className="text-sm text-muted-foreground" onPress={() => signOut.mutate()}>
            Sair
          </Text>
        </View>

        {isLoading ? <ActivityIndicator color="#357a6d" /> : null}
        {isError ? <Text className="text-expense">Não foi possível carregar o mês.</Text> : null}

        {data ? (
          <View className="rounded-card bg-tier-green-soft p-6 gap-1">
            <Text className="text-sm text-tier-green-foreground">Saldo hoje</Text>
            <Text className="text-3xl font-semibold text-tier-green-foreground">{formatBRL(data.balance_today)}</Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
