import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { cn } from "@/shared/lib/utils";

import { SafeAreaView } from "./safe-area-view";
import { Text } from "./text";

const DOT_CLASSES = ["bg-logo-1", "bg-logo-2", "bg-logo-3", "bg-logo-4", "bg-logo-5"] as const;

type AuthScreenProps = { children: ReactNode; top?: ReactNode; contentClassName?: string };

/** Entrar, Criar conta and Redefinir senha: logo dots, "Soldi" and the tagline over a form the keyboard never covers. */
export const AuthScreen = ({ children, top, contentClassName }: AuthScreenProps) => (
  <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {top}
      <ScrollView
        className="flex-1"
        contentContainerClassName={cn("grow gap-8 px-5 py-6", contentClassName)}
        keyboardShouldPersistTaps="handled"
      >
        <View className="items-center gap-2">
          <View className="flex-row gap-1.5" accessibilityElementsHidden>
            {DOT_CLASSES.map((dotClass) => (
              <View key={dotClass} className={`size-2 rounded-full ${dotClass}`} />
            ))}
          </View>
          <Text className="text-headline-lg font-bold text-foreground">Soldi</Text>
          <Text className="text-body-lg text-muted-foreground">Seu mês no verde.</Text>
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>
);
