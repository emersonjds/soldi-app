import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";

import { ResetPasswordForm } from "@/features/reset-password/ui";
import { AuthScreen } from "@/shared/ui/auth-screen";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";

export default function ResetPasswordScreen() {
  return (
    <AuthScreen
      top={
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel="Voltar"
          className="ml-2 h-11 w-11"
          onPress={() => router.dismissTo("/sign-in")}
        >
          <Icon as={ChevronLeft} size={24} className="text-foreground" />
        </Button>
      }
    >
      <ResetPasswordForm />
    </AuthScreen>
  );
}
