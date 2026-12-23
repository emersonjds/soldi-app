import { Redirect, router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { RemindersPrompt } from "@/features/bill-reminders/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function RemindersPromptScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <RemindersPrompt onClose={() => (router.canGoBack() ? router.back() : router.replace("/bills"))} />
      <PrivacyCover />
    </>
  );
}
