import { Tabs } from "expo-router";
import { CalendarDays, ChartPie, type LucideIcon, PiggyBank, Settings } from "lucide-react-native";

import { useLockStore } from "@/entities/session/lock";
import { useRelockOnResume } from "@/features/biometric-unlock/model";
import { BiometricLockScreen } from "@/features/biometric-unlock/ui";
import palette from "@/shared/config/palette.json";
import { TabAddButton } from "@/widgets/app-shell/tab-add-button";

const tabIcon =
  (Icon: LucideIcon) =>
  ({ focused, size }: { focused: boolean; size: number }) => (
    <Icon color={focused ? palette.brand : palette["muted-foreground"]} size={size} />
  );

export default function TabsLayout() {
  const locked = useLockStore((state) => state.locked);
  useRelockOnResume();
  if (locked) return <BiometricLockScreen />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.brand,
        tabBarInactiveTintColor: palette["muted-foreground"],
      }}
    >
      <Tabs.Screen name="month" options={{ title: "Mês", tabBarIcon: tabIcon(CalendarDays) }} />
      <Tabs.Screen name="spending" options={{ title: "Para onde vai", tabBarIcon: tabIcon(ChartPie) }} />
      <Tabs.Screen name="add" options={{ title: "Lançar", tabBarButton: () => <TabAddButton /> }} />
      <Tabs.Screen name="savings" options={{ title: "Economia", tabBarIcon: tabIcon(PiggyBank) }} />
      <Tabs.Screen name="settings" options={{ title: "Ajustes", tabBarIcon: tabIcon(Settings) }} />
    </Tabs>
  );
}
