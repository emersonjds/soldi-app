import { Tabs } from "expo-router";
import { CalendarDays, ChartPie, type LucideIcon, PiggyBank, Settings } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCSSVariable } from "uniwind";

import { useReplanOnForeground } from "@/entities/bill/reminder-service";
import { useCurrentDay } from "@/entities/month/current-day";
import { useLockStore } from "@/entities/session/lock";
import { useRelockOnResume } from "@/features/biometric-unlock/model";
import { BiometricLockScreen } from "@/features/biometric-unlock/ui";
import { Icon } from "@/shared/ui/icon";
import { TabAddButton } from "@/widgets/app-shell/tab-add-button";

const tabIcon =
  (glyph: LucideIcon) =>
  ({ focused }: { focused: boolean }) => (
    <Icon as={glyph} size={22} className={focused ? "text-brand" : "text-muted-foreground"} />
  );

export default function TabsLayout() {
  const locked = useLockStore((state) => state.locked);
  const [brand, mutedForeground, border, card] = useCSSVariable([
    "--color-brand",
    "--color-muted-foreground",
    "--color-border",
    "--color-card",
  ]);
  const insets = useSafeAreaInsets();
  useRelockOnResume();
  useReplanOnForeground();
  const day = useCurrentDay();
  if (locked) return <BiometricLockScreen />;
  return (
    <Tabs
      key={day}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: String(brand),
        tabBarInactiveTintColor: String(mutedForeground),
        tabBarStyle: {
          height: 64 + insets.bottom,
          paddingTop: 6,
          backgroundColor: String(card),
          borderTopColor: String(border),
          borderTopWidth: 1,
        },
        tabBarLabelStyle: { fontFamily: "Inter_600SemiBold", fontSize: 10, lineHeight: 14 },
        tabBarItemStyle: { paddingHorizontal: 0 },
      }}
    >
      <Tabs.Screen name="month" options={{ title: "Mês", tabBarIcon: tabIcon(CalendarDays) }} />
      <Tabs.Screen
        name="spending"
        options={{ title: "Para onde vai", tabBarIcon: tabIcon(ChartPie), tabBarButtonTestID: "tab-spending" }}
      />
      <Tabs.Screen name="add" options={{ title: "Lançar", tabBarButton: () => <TabAddButton /> }} />
      <Tabs.Screen
        name="savings"
        options={{ title: "Economia", tabBarIcon: tabIcon(PiggyBank), tabBarButtonTestID: "tab-savings" }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: "Ajustes", tabBarIcon: tabIcon(Settings), tabBarButtonTestID: "tab-settings" }}
      />
    </Tabs>
  );
}
