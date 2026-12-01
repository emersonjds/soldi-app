import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SettingsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-1 px-6 pt-4 gap-4">
        <Text className="text-xl font-semibold text-foreground">Ajustes</Text>
        <Text className="text-base text-muted-foreground">Em breve.</Text>
      </View>
    </SafeAreaView>
  );
}
