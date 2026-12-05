import { router } from "expo-router";
import { View } from "react-native";

import { SignInForm } from "@/features/sign-in/ui";
import { AuthScreen } from "@/shared/ui/auth-screen";
import { TextLink } from "@/shared/ui/text-link";

export default function SignInScreen() {
  return (
    <AuthScreen contentClassName="justify-center">
      <View className="gap-6">
        <SignInForm />
        <View className="flex-row justify-between px-4">
          <TextLink onPress={() => router.push("/sign-up")}>Criar conta</TextLink>
          <TextLink onPress={() => router.push("/reset-password")}>Esqueci minha senha</TextLink>
        </View>
      </View>
    </AuthScreen>
  );
}
