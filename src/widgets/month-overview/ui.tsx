import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";

import { useSelectedMonth } from "@/entities/month/selected-month";
import { useSession } from "@/entities/session/model";
import { useSettings } from "@/entities/settings/model";
import { MonthSwitcher } from "@/shared/ui/month-switcher";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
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
  const openingDate = useSettings().data?.opening_date;
  const firstName = useSession().data?.name.trim().split(/\s+/)[0];
  const queryClient = useQueryClient();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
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
      <ScreenHeader title={firstName ? `Olá, ${firstName}` : "Olá"} onAvatarPress={() => router.push("/account")} />
      <ScrollView
        ref={scrollRef}
        testID="month-scroll"
        contentContainerClassName="gap-3 px-4 pt-4 pb-6"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColorClassName="accent-brand" />
        }
      >
        <MonthSwitcher month={month} onChange={setMonth} openingDate={openingDate} />
        <HeroCard month={month} />
        <BillsCard month={month} />
        <ThermometerCard month={month} />
        <TransactionsCard month={month} />
        <MonthsAheadCard onPickMonth={pickMonth} onCanIAfford={() => router.push("/can-i-afford")} />
        <SpendingCard month={month} />
        <SavingsCard month={month} />
      </ScrollView>
    </SafeAreaView>
  );
};
