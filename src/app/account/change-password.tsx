import { Redirect, router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { ChangePasswordSheet } from "@/features/change-password/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function ChangePasswordScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <ChangePasswordSheet onClose={() => (router.canGoBack() ? router.back() : router.replace("/account"))} />
      <PrivacyCover />
    </>
  );
}
