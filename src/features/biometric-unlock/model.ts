import * as LocalAuthentication from "expo-local-authentication";

/**
 * Gates local app access with Face ID/Touch ID (or device PIN fallback).
 * The session cookie is the real credential with the backend; biometrics
 * only protect the already-signed-in app from someone picking up the phone.
 */
export const unlockWithBiometrics = async (): Promise<boolean> => {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  if (!hasHardware || !isEnrolled) return true;

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Desbloquear o Soldi",
    cancelLabel: "Cancelar",
    fallbackLabel: "Usar senha do aparelho",
    disableDeviceFallback: false,
  });

  return result.success;
};
