import { Tabs } from "expo-router";
import { CalendarDays, ChartPie, type LucideIcon, PiggyBank, Settings } from "lucide-react-native";
import { useCSSVariable } from "uniwind";

import { useLockStore } from "@/entities/session/lock";
import { useRelockOnResume } from "@/features/biometric-unlock/model";
import { BiometricLockScreen } from "@/features/biometric-unlock/ui";
import { Icon } from "@/shared/ui/icon";
import { TabAddButton } from "@/widgets/app-shell/tab-add-button";

const tabIcon =
  (glyph: LucideIcon) =>
  ({ focused, size }: { focused: boolean; size: number }) => (
    <Icon as={glyph} size={size} className={focused ? "text-brand" : "text-muted-foreground"} />
  );

export default function TabsLayout() {
  const locked = useLockStore((state) => state.locked);
  const [brand, mutedForeground] = useCSSVariable(["--color-brand", "--color-muted-foreground"]);
  useRelockOnResume();
  if (locked) return <BiometricLockScreen />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: String(brand),
        tabBarInactiveTintColor: String(mutedForeground),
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
