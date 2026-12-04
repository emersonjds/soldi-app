import { ChartPie } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { View } from "tamagui";

import { useSelectedMonth } from "@/entities/month/selected-month";
import { EmptyState } from "@/shared/ui/empty-state";
import { MonthSwitcher } from "@/shared/ui/month-switcher";
import { ScreenHeader } from "@/shared/ui/screen-header";

// ponytail: placeholder until SOLM-35 builds the category breakdown.
export default function SpendingScreen() {
  const { month, setMonth } = useSelectedMonth();
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Para onde vai" />
      <View px={16}>
        <MonthSwitcher month={month} onChange={setMonth} />
      </View>
      <EmptyState icon={ChartPie} title="Em breve" body="Aqui você vai ver para onde foi o dinheiro do mês." />
    </SafeAreaView>
  );
}
