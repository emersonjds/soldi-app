import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { cn } from "@/shared/lib/utils";

import { LogoMark } from "./logo-mark";
import { SafeAreaView } from "./safe-area-view";
import { Text } from "./text";

type AuthScreenProps = { children: ReactNode; top?: ReactNode; contentClassName?: string };

/** Entrar, Criar conta and Redefinir senha: the brand mark over "Soldi" and the tagline over a form the keyboard never covers. */
export const AuthScreen = ({ children, top, contentClassName }: AuthScreenProps) => (
  <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : "height"}>
      {top}
      <ScrollView
        className="flex-1"
        contentContainerClassName={cn("grow gap-8 px-5 py-6", contentClassName)}
        keyboardShouldPersistTaps="handled"
      >
        <View className="items-center gap-2">
          <LogoMark size={64} />
          <Text className="text-headline-lg font-bold text-foreground">Soldi</Text>
          <Text className="text-body-lg text-muted-foreground">Seu mês no verde.</Text>
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>
);
