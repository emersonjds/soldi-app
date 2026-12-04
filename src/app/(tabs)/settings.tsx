import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "tamagui";

import { useSignOut } from "@/entities/session/model";

export default function SettingsScreen() {
  const signOut = useSignOut();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-1 px-6 pt-4 gap-4">
        <Text className="text-xl font-semibold text-foreground">Ajustes</Text>
        <Button h={48} justify="space-between" iconAfter={ChevronRight} onPress={() => router.push("/bills")}>
          Contas fixas
        </Button>
        <Button h={48} justify="flex-start" bg="transparent" onPress={() => signOut.mutate()}>
          <Button.Text color="destructive">Sair</Button.Text>
        </Button>
      </View>
    </SafeAreaView>
  );
}
