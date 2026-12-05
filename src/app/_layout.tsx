import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { AppProviders } from "@/widgets/app-shell/app-providers";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

import "@/global.css";

/** Native iOS form sheet: opaque surface from each screen's `bg-background`; it presents above the root, so each sheet route mounts its own `PrivacyCover`. */
const FORM_SHEET = {
  presentation: "formSheet" as const,
  sheetAllowedDetents: [0.92],
  sheetGrabberVisible: true,
  sheetCornerRadius: 24,
};

export default function RootLayout() {
  return (
    <>
      <AppProviders>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="add-transaction" options={FORM_SHEET} />
          <Stack.Screen name="bills" options={{ headerShown: true, title: "Contas fixas" }} />
          <Stack.Screen name="bills/new" options={FORM_SHEET} />
          <Stack.Screen name="bills/[id]/edit" options={FORM_SHEET} />
          <Stack.Screen name="bills/[id]/pay" options={FORM_SHEET} />
          <Stack.Screen name="transactions" options={{ headerShown: true, title: "Lançamentos" }} />
        </Stack>
      </AppProviders>
      <PrivacyCover />
    </>
  );
}
