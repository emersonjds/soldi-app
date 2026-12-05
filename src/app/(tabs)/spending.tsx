import { ChartPie } from "lucide-react-native";
import { View } from "react-native";

import { useSelectedMonth } from "@/entities/month/selected-month";
import { EmptyState } from "@/shared/ui/empty-state";
import { MonthSwitcher } from "@/shared/ui/month-switcher";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { ScreenHeader } from "@/shared/ui/screen-header";

// ponytail: placeholder until SOLM-35 builds the category breakdown.
export default function SpendingScreen() {
  const { month, setMonth } = useSelectedMonth();
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Para onde vai" />
      <View className="px-4">
        <MonthSwitcher month={month} onChange={setMonth} />
      </View>
      <EmptyState icon={ChartPie} title="Em breve" body="Aqui você vai ver para onde foi o dinheiro do mês." />
    </SafeAreaView>
  );
}
