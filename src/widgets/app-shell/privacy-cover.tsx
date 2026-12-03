import { useEffect, useState } from "react";
import { AppState, View } from "react-native";

import { LogoMark } from "@/shared/ui/logo-mark";

// iOS takes the app-switcher snapshot right after "inactive"; Android takes the recents thumbnail on "background".
export const PrivacyCover = () => {
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => setCovered(status !== "active"));
    return () => subscription.remove();
  }, []);

  if (!covered) return null;
  return (
    <View testID="privacy-cover" className="absolute inset-0 items-center justify-center bg-background">
      <LogoMark size={64} />
    </View>
  );
};
