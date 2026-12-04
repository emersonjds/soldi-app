import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useMonth } from "@/entities/month/model";
import { useSelectedMonth } from "@/entities/month/selected-month";
import palette from "@/shared/config/palette.json";
import { formatBRL } from "@/shared/lib/format-brl";
import { MonthSwitcher } from "@/shared/ui/month-switcher";

export default function MonthScreen() {
  const { month, setMonth } = useSelectedMonth();
  const { data, isLoading, isError, refetch } = useMonth(month);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-1 px-6 pt-4 gap-6">
        <MonthSwitcher month={month} onChange={setMonth} />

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
      </View>
    </SafeAreaView>
  );
}
