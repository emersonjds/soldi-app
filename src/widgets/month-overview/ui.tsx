import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getTokens, ScrollView, type ScrollViewRef, YStack } from "tamagui";

import { useSelectedMonth } from "@/entities/month/selected-month";
import { useSession } from "@/entities/session/model";
import { MonthSwitcher } from "@/shared/ui/month-switcher";
import { ScreenHeader } from "@/shared/ui/screen-header";

import { BillsCard } from "./bills-card";
import { HeroCard } from "./hero-card";
import { MonthsAheadCard } from "./months-ahead-card";
import { SavingsCard } from "./savings-card";
import { SpendingCard } from "./spending-card";
import { ThermometerCard } from "./thermometer-card";
import { TransactionsCard } from "./transactions-card";

/** Mês home: greeting, shared month and the month's cards in the §2.1a order; pull to refresh every card. */
export const MonthOverview = () => {
  const { month, setMonth } = useSelectedMonth();
  const firstName = useSession().data?.name.trim().split(/\s+/)[0];
  const queryClient = useQueryClient();
  const scrollRef = useRef<ScrollViewRef>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ type: "active" });
    setRefreshing(false);
  };
  const pickMonth = (picked: string) => {
    setMonth(picked);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title={firstName ? `Olá, ${firstName}` : "Olá"} />
      <ScrollView
        ref={scrollRef}
        testID="month-scroll"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={getTokens().color.brand.val} />
        }
      >
        <YStack px={16} pb={24} gap={12}>
          <MonthSwitcher month={month} onChange={setMonth} />
          <HeroCard month={month} />
          <BillsCard month={month} />
          <ThermometerCard month={month} />
          <TransactionsCard month={month} />
          <MonthsAheadCard onPickMonth={pickMonth} />
          <SpendingCard month={month} />
          <SavingsCard month={month} />
        </YStack>
      </ScrollView>
    </SafeAreaView>
  );
};
