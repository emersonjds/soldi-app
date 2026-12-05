import { Redirect, router } from "expo-router";

import { useLockStore } from "@/entities/session/lock";
import { DeleteAccountSheet } from "@/features/delete-account/ui";
import { PrivacyCover } from "@/widgets/app-shell/privacy-cover";

export default function DeleteAccountScreen() {
  const locked = useLockStore((state) => state.locked);
  if (locked) return <Redirect href="/(tabs)/month" />;
  return (
    <>
      <DeleteAccountSheet onClose={() => (router.canGoBack() ? router.back() : router.replace("/account"))} />
      <PrivacyCover />
    </>
  );
}
