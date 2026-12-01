import { Tabs } from "expo-router";
import { Text } from "react-native";

const TAB_ICON: Record<string, string> = {
  month: "📅",
  settings: "⚙️",
};

export default function TabsLayout() {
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
