import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useLockStore } from "@/entities/session/lock";
import { useSignOut } from "@/entities/session/model";
import { LogoMark } from "@/shared/ui/logo-mark";

import { unlockWithBiometrics } from "./model";

const attemptUnlock = async () => {
  const unlocked = await unlockWithBiometrics().catch(() => false);
  if (unlocked) useLockStore.getState().unlock();
};

export const BiometricLockScreen = () => {
  const [prompting, setPrompting] = useState(true);
  const signOut = useSignOut();

  useEffect(() => {
    void attemptUnlock().then(() => setPrompting(false));
  }, []);

  const retry = () => {
    setPrompting(true);
    void attemptUnlock().then(() => setPrompting(false));
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-1 justify-center px-6 gap-10">
        <View className="items-center gap-3">
          <LogoMark size={64} />
          <Text className="text-2xl font-semibold text-foreground">O Soldi está bloqueado</Text>
        </View>
        <View className="gap-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Desbloquear"
            accessibilityState={{ disabled: prompting }}
            onPress={retry}
            disabled={prompting}
            className="h-12 items-center justify-center rounded-xl bg-brand active:bg-brand-hover"
          >
            <Text className="text-base font-semibold text-brand-foreground">Desbloquear</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Entrar com senha"
            accessibilityState={{ disabled: signOut.isPending }}
            onPress={() => signOut.mutate()}
            disabled={signOut.isPending}
            className="h-12 items-center justify-center rounded-xl"
          >
            <Text className="text-base font-semibold text-brand">Entrar com senha</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
};
