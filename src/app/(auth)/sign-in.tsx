import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SignInForm } from "@/features/sign-in/ui";
import { LogoMark } from "@/shared/ui/logo-mark";

export default function SignInScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-1 justify-center px-6 gap-10">
        <View className="items-center gap-3">
          <LogoMark size={64} />
          <Text className="text-2xl font-semibold text-foreground">Soldi</Text>
          <Text className="text-base text-muted-foreground">Entre para ver seu termômetro do mês</Text>
        </View>
        <SignInForm />
      </View>
    </SafeAreaView>
  );
}
