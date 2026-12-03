import { Tabs } from "expo-router";
import { Text } from "react-native";

import { useLockStore } from "@/entities/session/lock";
import { useRelockOnResume } from "@/features/biometric-unlock/model";
import { BiometricLockScreen } from "@/features/biometric-unlock/ui";

const TAB_ICON: Record<string, string> = {
  month: "📅",
  settings: "⚙️",
};

export default function TabsLayout() {
  const locked = useLockStore((state) => state.locked);
  useRelockOnResume();
  if (locked) return <BiometricLockScreen />;
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: "#357a6d",
        tabBarIcon: () => <Text style={{ fontSize: 20 }}>{TAB_ICON[route.name] ?? "•"}</Text>,
      })}
    >
      <Tabs.Screen name="month" options={{ title: "Mês" }} />
      <Tabs.Screen name="settings" options={{ title: "Ajustes" }} />
    </Tabs>
  );
}
