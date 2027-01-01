import { NavigationBar } from "expo-navigation-bar";
import { DefaultTheme, Redirect, Stack, ThemeProvider, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCSSVariable, useUniwind } from "uniwind";

import { applyStoredAppearance } from "@/entities/appearance/model";
import { homeFor, useSession } from "@/entities/session/model";
import { showRemindersInForeground, useOpenTappedReminder } from "@/features/bill-reminders/model";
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

showRemindersInForeground();
applyStoredAppearance();

/** An account that never onboarded reaches nothing but onboarding, whatever link opened the app. */
const OnboardingGate = () => {
  const { data: session } = useSession();
  const [segment] = useSegments();
  if (!session || session.onboarded || segment === "onboarding" || segment === "(auth)") return null;
  return <Redirect href={homeFor(session)} />;
};

export default function RootLayout() {
  const { theme } = useUniwind();
  const systemBarContent = theme === "dark" ? "light" : "dark";
  const [primary, background, card, text, border, notification] = useCSSVariable([
    "--color-primary",
    "--color-background",
    "--color-card",
    "--color-foreground",
    "--color-border",
    "--color-destructive",
  ]);
  useOpenTappedReminder();
  const nativeHeader = {
    headerShown: true,
    headerTransparent: false,
    headerBackButtonDisplayMode: "minimal" as const,
    headerTitleStyle: { fontFamily: "Inter_600SemiBold", fontSize: 18 },
  };
  const navigationTheme = {
    dark: theme === "dark",
    fonts: DefaultTheme.fonts,
    colors: {
      primary: String(primary),
      background: String(background),
      card: String(card),
      text: String(text),
      border: String(border),
      notification: String(notification),
    },
  };
  return (
    <>
      <AppProviders>
        <StatusBar style="auto" />
        <NavigationBar style={systemBarContent} />
        <ThemeProvider value={navigationTheme}>
          <OnboardingGate />
          <Stack screenOptions={{ headerShown: false, statusBarStyle: systemBarContent }}>
            <Stack.Screen name="account" options={{ ...nativeHeader, title: "Minha conta" }} />
            <Stack.Screen name="account/change-password" options={FORM_SHEET} />
            <Stack.Screen name="account/delete" options={FORM_SHEET} />
            <Stack.Screen name="add-transaction" options={FORM_SHEET} />
            <Stack.Screen name="bills" options={{ ...nativeHeader, title: "Contas fixas" }} />
            <Stack.Screen name="cards" options={{ ...nativeHeader, title: "Cartões" }} />
            <Stack.Screen name="categories" options={{ ...nativeHeader, title: "Categorias" }} />
            <Stack.Screen name="categories/new" options={FORM_SHEET} />
            <Stack.Screen name="categories/[id]/edit" options={FORM_SHEET} />
            <Stack.Screen name="cards/[id]/index" options={{ ...nativeHeader, title: "Fatura" }} />
            <Stack.Screen name="cards/new" options={FORM_SHEET} />
            <Stack.Screen name="cards/[id]/edit" options={FORM_SHEET} />
            <Stack.Screen name="can-i-afford" options={{ ...nativeHeader, title: "Posso comprar isso?" }} />
            <Stack.Screen name="bills/new" options={FORM_SHEET} />
            <Stack.Screen name="bills/[id]/edit" options={FORM_SHEET} />
            <Stack.Screen name="bills/[id]/pay" options={FORM_SHEET} />
            <Stack.Screen name="bills/[id]/month" options={FORM_SHEET} />
            <Stack.Screen name="cofrinhos/new" options={FORM_SHEET} />
            <Stack.Screen name="cofrinhos/[id]/movements" options={{ ...nativeHeader, title: "Movimentos" }} />
            <Stack.Screen name="cofrinhos/[id]/save" options={FORM_SHEET} />
            <Stack.Screen name="cofrinhos/[id]/withdraw" options={FORM_SHEET} />
            <Stack.Screen name="reminders-prompt" options={{ ...FORM_SHEET, sheetAllowedDetents: [0.45] }} />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="transactions" options={{ ...nativeHeader, title: "Lançamentos" }} />
            <Stack.Screen name="settings/appearance" options={{ ...nativeHeader, title: "Aparência" }} />
            <Stack.Screen name="settings/erase-transactions" options={FORM_SHEET} />
            <Stack.Screen name="settings/menus" options={{ ...nativeHeader, title: "Menus em teste" }} />
            <Stack.Screen name="thermometer" options={{ ...nativeHeader, title: "Termômetro" }} />
            <Stack.Screen name="transaction/[id]" options={FORM_SHEET} />
          </Stack>
        </ThemeProvider>
      </AppProviders>
      <PrivacyCover />
    </>
  );
}
