import * as LocalAuthentication from "expo-local-authentication";
import { useEffect } from "react";
import { AppState } from "react-native";

import { shouldLockOnResume, useLockStore } from "@/entities/session/lock";

/**
 * Gates local app access with Face ID/Touch ID (or device PIN fallback).
 * The session cookie is the real credential with the backend; biometrics
 * only protect the already-signed-in app from someone picking up the phone.
 */
export type UnlockOutcome = "unlocked" | "refused" | "interrupted";

const INTERRUPTIONS = new Set(["system_cancel", "app_cancel"]);

export const unlockWithBiometrics = async (): Promise<UnlockOutcome> => {
  // Biometrics also read as missing when the person denies Face ID to the app; only NONE means no screen lock.
  const enrolledLevel = await LocalAuthentication.getEnrolledLevelAsync();
  if (enrolledLevel === LocalAuthentication.SecurityLevel.NONE) return "unlocked";

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Desbloquear o Soldi",
    cancelLabel: "Cancelar",
    fallbackLabel: "Usar senha do aparelho",
    disableDeviceFallback: false,
  });

  if (result.success) return "unlocked";
  return INTERRUPTIONS.has(result.error) ? "interrupted" : "refused";
};

export const useRelockOnResume = () => {
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "background") {
        // Android's biometric prompt can background the app while locked; recording it would relock after success.
        if (!useLockStore.getState().locked) useLockStore.setState({ backgroundedAt: Date.now() });
        return;
      }
      if (status !== "active") return;
      const { backgroundedAt, lock } = useLockStore.getState();
      if (shouldLockOnResume(backgroundedAt, Date.now())) lock();
      useLockStore.setState({ backgroundedAt: null });
    });
    return () => subscription.remove();
  }, []);
};
