import { View } from "react-native";

import { SignUpForm } from "@/features/sign-up/ui";
import { AuthScreen } from "@/shared/ui/auth-screen";
import { Text } from "@/shared/ui/text";

export default function SignUpScreen() {
  return (
    <AuthScreen>
      <View className="flex-1 gap-6">
        <Text role="heading" className="text-headline-lg font-bold text-foreground">
          Criar conta
        </Text>
        <SignUpForm />
      </View>
    </AuthScreen>
  );
}
