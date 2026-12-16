import { router } from "expo-router";

import { RemindersPrompt } from "@/features/bill-reminders/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function RemindersPromptScreen() {
  return (
    <>
      <RemindersPrompt onClose={() => (router.canGoBack() ? router.back() : router.replace("/bills"))} />
      <PrivacyCover />
    </>
  );
}
