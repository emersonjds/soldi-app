import { View } from "react-native";

import { SignInForm } from "@/features/sign-in/ui";
import { LogoMark } from "@/shared/ui/logo-mark";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { Text } from "@/shared/ui/text";

export default function SignInScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-1 justify-center gap-8 px-5">
        <View className="items-center gap-2">
          <LogoMark size={48} />
          <Text className="text-headline-lg font-bold">Soldi</Text>
          <Text className="text-body-md text-muted-foreground">Entre para ver seu termômetro do mês</Text>
        </View>
        <SignInForm />
      </View>
    </SafeAreaView>
  );
}
