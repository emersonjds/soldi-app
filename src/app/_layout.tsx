import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { AppProviders } from "@/widgets/app-shell/app-providers";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

import "@/global.css";

export default function RootLayout() {
  return (
    <>
      <AppProviders>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="lancar" options={{ presentation: "containedTransparentModal" }} />
        </Stack>
      </AppProviders>
      <PrivacyCover />
    </>
  );
}
