import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { View } from "react-native";

import { useSignOut } from "@/entities/session/model";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { Text } from "@/shared/ui/text";

export default function SettingsScreen() {
  const signOut = useSignOut();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-1 gap-4 px-6 pt-4">
        <Text className="text-xl font-semibold text-foreground">Ajustes</Text>
        <Button variant="outline" className="h-12 justify-between" onPress={() => router.push("/bills")}>
          <Text>Contas fixas</Text>
          <Icon as={ChevronRight} className="text-muted-foreground" />
        </Button>
        <Button variant="ghost" className="h-12 justify-start" onPress={() => signOut.mutate()}>
          <Text className="text-destructive">Sair</Text>
        </Button>
      </View>
    </SafeAreaView>
  );
}
