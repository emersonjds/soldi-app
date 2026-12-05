import { ScanFace } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";

import { useLockStore } from "@/entities/session/lock";
import { useSignOut } from "@/entities/session/model";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { LogoMark } from "@/shared/ui/logo-mark";
import { SafeAreaView } from "@/shared/ui/safe-area-view";
import { Text } from "@/shared/ui/text";

import { type UnlockOutcome, unlockWithBiometrics } from "./model";

const attemptUnlock = async (): Promise<UnlockOutcome> => {
  const outcome = await unlockWithBiometrics().catch((): UnlockOutcome => "refused");
  if (outcome === "unlocked") useLockStore.getState().unlock();
  return outcome;
};

export const BiometricLockScreen = () => {
  const [prompting, setPrompting] = useState(true);
  const interrupted = useRef(false);
  const signOut = useSignOut();

  const prompt = useCallback(() => {
    void attemptUnlock().then((outcome) => {
      interrupted.current = outcome === "interrupted";
      setPrompting(false);
    });
  }, []);

  const retry = () => {
    setPrompting(true);
    prompt();
  };

  useEffect(prompt, [prompt]);

  // Only a prompt the system cancelled (app switch) comes back on its own; a person's Cancelar waits for a tap.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (status !== "active" || !interrupted.current) return;
      interrupted.current = false;
      setPrompting(true);
      prompt();
    });
    return () => subscription.remove();
  }, [prompt]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-1 justify-center px-5">
        <View className="mb-12 items-center gap-3">
          <LogoMark size={48} />
          <Text className="text-headline-lg font-bold">Soldi</Text>
        </View>
        <View className="mb-6 size-20 items-center justify-center self-center rounded-full bg-brand-highlight">
          <Icon as={ScanFace} size={32} className="text-brand-strong" />
        </View>
        <Text className="mb-10 text-center text-headline-md font-semibold">O Soldi está bloqueado</Text>
        <View className="gap-3">
          <Button
            size="lg"
            accessibilityLabel="Desbloquear"
            accessibilityState={{ disabled: prompting }}
            onPress={retry}
            disabled={prompting}
          >
            <Text>Desbloquear</Text>
          </Button>
          <Button
            size="lg"
            variant="outline"
            accessibilityLabel="Entrar com senha"
            accessibilityState={{ disabled: signOut.isPending }}
            onPress={() => signOut.mutate()}
            disabled={signOut.isPending}
          >
            <Text className="text-brand-strong">Entrar com senha</Text>
          </Button>
        </View>
      </View>
    </SafeAreaView>
  );
};
